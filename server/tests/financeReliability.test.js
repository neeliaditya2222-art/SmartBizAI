import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { generateStructuredJson } from '../src/agents/geminiRunner.js'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from '../src/agents/toolRegistry.js'

describe('Finance Agent Reliability & Targeted Retry', () => {
  it('retries Gemini 503 and 429 with onRetry logging and respects maxRetries=2', async () => {
    let attempts503 = 0
    const retryLogs = []
    const client503 = {
      models: {
        async generateContent() {
          attempts503 += 1
          if (attempts503 < 3) {
            throw Object.assign(new Error('High demand'), { status: 503 })
          }
          return { text: JSON.stringify({ ok: true }) }
        },
      },
    }

    const res = await generateStructuredJson({
      geminiClient: client503,
      systemInstruction: 'test',
      prompt: 'test',
      schema: z.object({ ok: z.boolean() }),
      baseDelayMs: 5,
      onRetry: (info) => retryLogs.push(info),
    })
    assert.equal(res.ok, true)
    assert.equal(attempts503, 3)
    assert.equal(retryLogs.length, 2)
    assert.equal(retryLogs[0].attempt, 1)
    assert.equal(retryLogs[0].status, 503)

    // 429 exhausted after maxRetries=2 -> 503 GEMINI_RATE_LIMITED
    let attempts429 = 0
    const client429 = {
      models: {
        async generateContent() {
          attempts429 += 1
          throw Object.assign(new Error('Quota exceeded. Please retry in 0.01s.'), { status: 429 })
        },
      },
    }
    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiClient: client429,
          systemInstruction: 'test',
          prompt: 'test',
          schema: z.object({ ok: z.boolean() }),
          maxRetries: 2,
          baseDelayMs: 5,
        }),
      (err) => err.statusCode === 503 && err.code === 'GEMINI_RATE_LIMITED',
    )
    assert.equal(attempts429, 3)
  })

  it('preserves successful specialists on Finance 503, retries ONLY Finance, re-runs Strategy, and enforces tenant/concurrency safety', async () => {
    let financeFail = true
    let managerCalls = 0
    let salesCalls = 0
    let financeCalls = 0
    let strategyCalls = 0

    const mockRepo = {
      async getRecommendations() {
        return []
      },
      async createRecommendation(businessId, input) {
        return { _id: new ObjectId(), businessId, ...input }
      },
    }
    const mockTools = {
      async executeTool(toolName, _args, ctx) {
        return {
          tool: toolName,
          readOnly: true,
          businessId: ctx.businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: { revenue: 14993.29 },
        }
      },
    }
    const mockGemini = {
      models: {
        async generateContent({ config }) {
          if (config.systemInstruction.includes('Manager Agent')) {
            managerCalls += 1
            return {
              text: JSON.stringify({
                goal: 'Check sales and finance',
                rationale: 'Both needed',
                selectedAgents: ['sales', 'finance'],
                subTasks: [
                  { agentKey: 'sales', taskTitle: 'Sales', instruction: 'Analyze sales' },
                  { agentKey: 'finance', taskTitle: 'Finance', instruction: 'Analyze finance' },
                ],
              }),
            }
          }
          if (config.systemInstruction.includes('Sales Agent')) {
            salesCalls += 1
            return {
              text: JSON.stringify({
                agentKey: 'sales',
                summary: 'Sales $14,993.29',
                observedMetrics: { revenue: 14993.29 },
                evidence: ['getSalesAnalytics'],
                caveats: [],
                disclosures: [],
              }),
            }
          }
          if (config.systemInstruction.includes('Finance Agent')) {
            financeCalls += 1
            if (financeFail) {
              throw Object.assign(new Error('High demand'), { status: 503 })
            }
            return {
              text: JSON.stringify({
                agentKey: 'finance',
                summary: 'Gross profit $7,707.37',
                observedMetrics: { grossProfit: 7707.37 },
                evidence: ['getFinancialSummary'],
                caveats: [],
                disclosures: [],
              }),
            }
          }
          strategyCalls += 1
          return {
            text: JSON.stringify({
              executiveSummary: financeFail ? 'Partial synthesis (Finance unavailable).' : 'Complete synthesis with Finance.',
              recommendations: [
                {
                  recommendationCode: `REC-FIN-${strategyCalls}`,
                  title: 'Improve margin',
                  category: 'Finance',
                  priority: 'High',
                  problemIdentified: 'OpEx vs Gross Profit',
                  supportingData: ['$14,993.29 revenue'],
                  suggestedAction: 'Review OpEx',
                  expectedImpact: 'Higher net margin',
                  confidenceScore: 82,
                  uncertaintyNote: null,
                  requiresApproval: false,
                },
              ],
              missingDataAndUncertainty: [],
              disclosures: [],
            }),
          }
        },
      },
    }

    const service = createAgentOrchestrationService(() => mockRepo, async () => null)
    const initial = await service.runAgentQuery({
      question: 'How is profitability?',
      businessId: 'biz-fin-1',
      geminiClient: mockGemini,
      toolRegistry: mockTools,
      runnerOptions: { maxRetries: 0, baseDelayMs: 5 },
    })

    assert.equal(initial.status, 'completed')
    assert.match(initial.partialFailureWarning, /finance/)
    assert.equal(initial.specialistResults.find((r) => r.agentKey === 'sales').status, 'completed')
    assert.equal(initial.specialistResults.find((r) => r.agentKey === 'finance').status, 'failed')

    // Cross-tenant retry rejected
    await assert.rejects(
      () => service.retryFailedSpecialists({ queryId: initial.queryId, businessId: 'other-biz', geminiClient: mockGemini, toolRegistry: mockTools }),
      (err) => err.code === 'QUERY_TRACE_NOT_FOUND',
    )

    // Recover Finance -> retry ONLY Finance, do NOT rerun Manager or Sales
    financeFail = false
    const retried = await service.retryFailedSpecialists({
      queryId: initial.queryId,
      businessId: 'biz-fin-1',
      geminiClient: mockGemini,
      toolRegistry: mockTools,
      runnerOptions: { maxRetries: 0, baseDelayMs: 5 },
    })

    assert.equal(managerCalls, 1)
    assert.equal(salesCalls, 1)
    assert.equal(financeCalls, 2)
    assert.equal(strategyCalls, 2)
    assert.equal(retried.partialFailureWarning, null)
    assert.deepEqual(retried.retriedAgents, ['finance'])
    assert.equal(retried.specialistResults.find((r) => r.agentKey === 'finance').status, 'completed')
    assert.match(retried.strategy.executiveSummary, /Complete synthesis/)

    // Second retry when 0 failed -> makes 0 Gemini calls
    const noOp = await service.retryFailedSpecialists({
      queryId: initial.queryId,
      businessId: 'biz-fin-1',
      geminiClient: mockGemini,
      toolRegistry: mockTools,
    })
    assert.deepEqual(noOp.retriedAgents, [])
    assert.equal(financeCalls, 2)
    assert.equal(strategyCalls, 2)
  })
})
