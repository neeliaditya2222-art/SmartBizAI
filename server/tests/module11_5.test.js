import assert from 'node:assert/strict'
import http from 'node:http'
import { describe, it } from 'node:test'
import express from 'express'
import { ObjectId } from 'mongodb'
import apiRouter from '../src/routes/index.js'
import { errorHandler } from '../src/middleware/errorHandler.js'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'
import { createGeminiClient } from '../src/config/geminiClient.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from '../src/agents/toolRegistry.js'
import { AppError } from '../src/utils/AppError.js'

function createMockRepo() {
  const recommendations = []
  const approvals = []
  return {
    recommendations,
    approvals,
    async getAgents() {
      return []
    },
    async getAgentWorkflow() {
      return []
    },
    async getRecommendations(businessId) {
      return recommendations.filter((r) => r.businessId === businessId)
    },
    async createRecommendation(businessId, input) {
      if (recommendations.some((r) => r.businessId === businessId && r.recommendationCode === input.recommendationCode)) {
        throw new AppError(`Duplicate recommendation code "${input.recommendationCode}"`, 409, 'DUPLICATE_RECOMMENDATION')
      }
      const doc = { _id: new ObjectId(), businessId, ...input, createdAt: new Date(), updatedAt: new Date() }
      recommendations.push(doc)
      return doc
    },
    async createApprovalRequest(businessId, input) {
      const doc = {
        _id: new ObjectId(),
        businessId,
        ...input,
        status: 'pending',
        reviewedByUserId: null,
        reviewedAt: null,
        createdAt: new Date(),
      }
      approvals.push(doc)
      return doc
    },
    async reviewApprovalRequest(businessId, { approvalId, decision, reviewedByUserId, reviewerRole }) {
      if (!['owner', 'admin', 'manager'].includes(reviewerRole)) {
        throw new AppError('Only owner or manager can review approval requests.', 403, 'FORBIDDEN')
      }
      const target = approvals.find((a) => String(a._id) === String(approvalId) && a.businessId === businessId)
      if (!target) throw new AppError('Approval request not found.', 404, 'APPROVAL_NOT_FOUND')
      if (target.status !== 'pending') throw new AppError('Already decided', 409, 'APPROVAL_ALREADY_REVIEWED')
      target.status = decision
      target.reviewedByUserId = reviewedByUserId
      target.reviewedAt = new Date()
      return target
    },
  }
}

function createMockToolRegistry() {
  return {
    async executeTool(toolName, _args, context) {
      return {
        tool: toolName,
        readOnly: true,
        businessId: context.businessId,
        disclosures: DATASET_LIMITATIONS_DISCLOSURE,
        data: { totalRevenue: 14993.29, cogs: 7285.92, syntheticOpex: 35760, totalUnits: 2851, orderCount: 418 },
      }
    },
  }
}

function createSixAgentGemini({ failInventory = false, recCode = 'REC-E2E-01' } = {}) {
  return {
    models: {
      async generateContent({ config }) {
        if (config.systemInstruction.includes('Manager Agent')) {
          return {
            text: JSON.stringify({
              goal: 'Full 6-agent business health check',
              rationale: 'All 4 specialists required',
              selectedAgents: ['sales', 'inventory', 'finance', 'customer_insights'],
              subTasks: [
                { agentKey: 'sales', taskTitle: 'Sales', instruction: 'Analyze sales' },
                { agentKey: 'inventory', taskTitle: 'Inventory', instruction: 'Analyze inventory' },
                { agentKey: 'finance', taskTitle: 'Finance', instruction: 'Analyze finance' },
                { agentKey: 'customer_insights', taskTitle: 'Customers', instruction: 'Analyze customers' },
              ],
            }),
          }
        }
        for (const key of ['sales', 'inventory', 'finance', 'customer_insights']) {
          const label =
            key === 'customer_insights'
              ? 'Customer Insights Agent'
              : `${key[0].toUpperCase()}${key.slice(1)} Agent`
          if (config.systemInstruction.includes(label)) {
            if (key === 'inventory' && failInventory) return { text: '{ invalid' }
            return {
              text: JSON.stringify({
                agentKey: key,
                summary: `${key} analysis complete.`,
                observedMetrics: { ok: true },
                evidence: [`${key} tool output`],
                caveats: ['2024 theLook dataset'],
                disclosures: [],
              }),
            }
          }
        }
        return {
          text: JSON.stringify({
            executiveSummary: 'Synthesized 6-agent recommendation.',
            recommendations: [
              {
                recommendationCode: recCode,
                title: 'Optimize top-SKU inventory',
                category: 'Inventory',
                priority: 'High',
                problemIdentified: 'Stock concentration across 10 warehouses',
                supportingData: ['2,851 units', '$14,993.29 revenue'],
                suggestedAction: 'Review reorder levels',
                expectedImpact: 'Reduce stockout risk',
                confidenceScore: 86,
                uncertaintyNote: 'Synthetic OpEx ($35,760) kept separate from COGS',
                requiresApproval: true,
                actionType: 'reorder_review',
              },
            ],
            missingDataAndUncertainty: [],
            disclosures: [],
          }),
        }
      },
    },
  }
}

async function startTestServer(authOverride = { businessId: 'biz-e2e', userId: 'user-1', role: 'owner' }) {
  const app = express()
  app.use(express.json())
  app.use((req, _res, next) => {
    if (req.headers['x-test-unauth'] === 'true') {
      req.auth = null
    } else {
      req.auth = authOverride
    }
    next()
  })
  app.use('/api/v1', apiRouter)
  app.use(errorHandler)

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return { server, baseUrl: `http://127.0.0.1:${port}/api/v1` }
}

describe('Module 11.5: Agent API Integration & End-to-End Tests', () => {
  it('validates HTTP request schemas and temporary_demo endpoints cleanly', async () => {
    const { server, baseUrl } = await startTestServer()
    try {
      const badQuery = await fetch(`${baseUrl}/agents/query`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: '   ' }),
      })
      assert.equal(badQuery.status, 400)

      const badDecision = await fetch(`${baseUrl}/agents/approvals/abc/decision`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: 'auto_execute' }),
      })
      assert.equal(badDecision.status, 400)

      const recs = await fetch(`${baseUrl}/agents/recommendations`)
      assert.equal(recs.status, 200)
    } finally {
      server.close()
    }
  })

  it('executes full 6-agent workflow, parallel specialists, failure isolation, trace, recommendations, and approvals', async () => {
    const repo = createMockRepo()
    const service = createAgentOrchestrationService(() => repo)
    const toolRegistry = createMockToolRegistry()

    // 1. Full 6-agent run
    const res1 = await service.runAgentQuery({
      question: 'Give me a full business health review',
      businessId: 'biz-e2e',
      geminiClient: createSixAgentGemini({ recCode: 'REC-E2E-01' }),
      toolRegistry,
    })
    assert.equal(res1.status, 'completed')
    assert.equal(res1.specialistResults.length, 4)
    assert.ok(res1.specialistResults.every((r) => r.status === 'completed'))
    assert.equal(res1.recommendations.length, 1)
    assert.equal(res1.approvalRequests.length, 1)

    // 2. Specialist failure isolation + duplicate recommendation handling
    const res2 = await service.runAgentQuery({
      question: 'Re-run with inventory failure',
      businessId: 'biz-e2e',
      geminiClient: createSixAgentGemini({ failInventory: true, recCode: 'REC-E2E-01' }),
      toolRegistry,
      runnerOptions: { maxRetries: 0 },
    })
    assert.match(res2.partialFailureWarning, /inventory/)
    assert.deepEqual(res2.duplicateRecommendations, ['REC-E2E-01'])

    // 3. Query trace retrieval & cross-tenant rejection
    const trace = await service.getQueryTrace({ queryId: res1.queryId, businessId: 'biz-e2e' })
    assert.equal(trace.queryId, res1.queryId)
    await assert.rejects(
      () => service.getQueryTrace({ queryId: res1.queryId, businessId: 'other-biz' }),
      (err) => err.code === 'QUERY_TRACE_NOT_FOUND',
    )

    // 4. Approval decision & repeated decision rejection
    const approvalId = res1.approvalRequests[0]._id
    const approved = await service.reviewApproval({
      businessId: 'biz-e2e',
      approvalId,
      decision: 'approved',
      reviewedByUserId: 'user-owner',
      reviewerRole: 'owner',
    })
    assert.equal(approved.status, 'approved')
    await assert.rejects(
      () =>
        service.reviewApproval({
          businessId: 'biz-e2e',
          approvalId,
          decision: 'rejected',
          reviewedByUserId: 'user-owner',
          reviewerRole: 'owner',
        }),
      (err) => err.code === 'APPROVAL_ALREADY_REVIEWED',
    )

    // 5. Missing Gemini config handling
    assert.throws(
      () => createGeminiClient({}),
      (err) => err.code === 'GEMINI_NOT_CONFIGURED' && err.statusCode === 503,
    )
  })
})
