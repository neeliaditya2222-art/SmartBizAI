import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ObjectId } from 'mongodb'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from '../src/agents/toolRegistry.js'

describe('Manager & Strategy Stage-Aware Recovery', () => {
  it('handles Manager 503 exhaustion and succeeds on Retry Question', async () => {
    let managerFail = true
    const mockRepo = {
      async getRecommendations() { return [] },
      async createRecommendation(businessId, input) { return { _id: new ObjectId(), businessId, ...input } },
    }
    const mockTools = {
      async executeTool(toolName, _args, ctx) {
        return { tool: toolName, readOnly: true, businessId: ctx.businessId, disclosures: DATASET_LIMITATIONS_DISCLOSURE, data: { ok: true } }
      },
    }
    const mockGemini = {
      models: {
        async generateContent({ config }) {
          if (config.systemInstruction.includes('Manager Agent')) {
            if (managerFail) throw Object.assign(new Error('High demand'), { status: 503 })
            return {
              text: JSON.stringify({
                goal: 'Analyze sales',
                rationale: 'Sales needed',
                selectedAgents: ['sales'],
                subTasks: [{ agentKey: 'sales', taskTitle: 'Sales', instruction: 'Analyze sales' }],
              }),
            }
          }
          if (config.systemInstruction.includes('Sales Agent')) {
            return {
              text: JSON.stringify({
                agentKey: 'sales',
                summary: 'Sales OK',
                observedMetrics: { revenue: 14993.29 },
                evidence: ['getSalesAnalytics'],
                caveats: [],
                disclosures: [],
              }),
            }
          }
          return {
            text: JSON.stringify({
              executiveSummary: 'Strategy OK',
              recommendations: [{
                recommendationCode: 'REC-MGR-1',
                title: 'Grow sales',
                category: 'Sales',
                priority: 'High',
                problemIdentified: 'Concentration',
                supportingData: ['$14,993.29'],
                suggestedAction: 'Bundle SKUs',
                expectedImpact: 'Higher AOV',
                confidenceScore: 80,
                uncertaintyNote: null,
                requiresApproval: false,
              }],
              missingDataAndUncertainty: [],
              disclosures: [],
            }),
          }
        },
      },
    }

    const service = createAgentOrchestrationService(() => mockRepo, async () => null)
    await assert.rejects(
      () => service.runAgentQuery({
        question: 'How are sales?',
        businessId: 'demo-business',
        geminiClient: mockGemini,
        toolRegistry: mockTools,
        runnerOptions: { maxRetries: 0 },
      }),
      (err) => err.statusCode === 503 && err.code === 'GEMINI_UNAVAILABLE',
    )

    managerFail = false
    const recovered = await service.runAgentQuery({
      question: 'How are sales?',
      businessId: 'demo-business',
      geminiClient: mockGemini,
      toolRegistry: mockTools,
      runnerOptions: { maxRetries: 0 },
    })
    assert.equal(recovered.status, 'completed')
    assert.equal(recovered.strategy.executiveSummary, 'Strategy OK')
  })

  it('preserves specialist results on Strategy 503 and recovers via retryStrategy without rerunning specialists', async () => {
    let strategyFail = true
    let managerCalls = 0
    let salesCalls = 0
    let strategyCalls = 0

    const mockRepo = {
      async getRecommendations() { return [] },
      async createRecommendation(businessId, input) { return { _id: new ObjectId(), businessId, ...input } },
    }
    const mockTools = {
      async executeTool(toolName, _args, ctx) {
        return { tool: toolName, readOnly: true, businessId: ctx.businessId, disclosures: DATASET_LIMITATIONS_DISCLOSURE, data: { ok: true } }
      },
    }
    const mockGemini = {
      models: {
        async generateContent({ config }) {
          if (config.systemInstruction.includes('Manager Agent')) {
            managerCalls += 1
            return {
              text: JSON.stringify({
                goal: 'Analyze sales',
                rationale: 'Sales needed',
                selectedAgents: ['sales'],
                subTasks: [{ agentKey: 'sales', taskTitle: 'Sales', instruction: 'Analyze sales' }],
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
          strategyCalls += 1
          if (strategyFail) throw Object.assign(new Error('High demand'), { status: 503 })
          return {
            text: JSON.stringify({
              executiveSummary: 'Recovered Strategy synthesis.',
              recommendations: [{
                recommendationCode: 'REC-STRAT-1',
                title: 'Expand top SKUs',
                category: 'Sales',
                priority: 'High',
                problemIdentified: 'Narrow SKU mix',
                supportingData: ['$14,993.29'],
                suggestedAction: 'Promote top 10 SKUs',
                expectedImpact: '+12% revenue',
                confidenceScore: 85,
                uncertaintyNote: null,
                requiresApproval: false,
              }],
              missingDataAndUncertainty: [],
              disclosures: [],
            }),
          }
        },
      },
    }

    const service = createAgentOrchestrationService(() => mockRepo, async () => null)
    const initial = await service.runAgentQuery({
      question: 'How are sales?',
      businessId: 'biz-strat-1',
      geminiClient: mockGemini,
      toolRegistry: mockTools,
      runnerOptions: { maxRetries: 0 },
    })

    assert.equal(initial.status, 'failed')
    assert.equal(initial.failedStage, 'strategy')
    assert.equal(initial.specialistResults.length, 1)
    assert.equal(initial.specialistResults[0].status, 'completed')
    assert.equal(initial.strategy, null)

    // Cross-tenant retryStrategy rejected
    await assert.rejects(
      () => service.retryStrategy({ queryId: initial.queryId, businessId: 'other-biz', geminiClient: mockGemini }),
      (err) => err.code === 'QUERY_TRACE_NOT_FOUND',
    )

    // Recover Strategy -> does NOT rerun Manager or Sales
    strategyFail = false
    const recovered = await service.retryStrategy({
      queryId: initial.queryId,
      businessId: 'biz-strat-1',
      geminiClient: mockGemini,
      runnerOptions: { maxRetries: 0 },
    })

    assert.equal(managerCalls, 1)
    assert.equal(salesCalls, 1)
    assert.equal(strategyCalls, 2)
    assert.equal(recovered.status, 'completed')
    assert.equal(recovered.failedStage, null)
    assert.equal(recovered.strategy.executiveSummary, 'Recovered Strategy synthesis.')
  })
})
