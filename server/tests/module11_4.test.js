import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ObjectId } from 'mongodb'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from '../src/agents/toolRegistry.js'
import { AppError } from '../src/utils/AppError.js'

function createMockRepo() {
  const recommendations = []
  const approvals = []
  const businessMutations = []

  return {
    recommendations,
    approvals,
    businessMutations,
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
      if (!target) {
        throw new AppError('Approval request not found.', 404, 'APPROVAL_NOT_FOUND')
      }
      if (target.status !== 'pending') {
        throw new AppError(`Approval request is already ${target.status}.`, 409, 'APPROVAL_ALREADY_REVIEWED')
      }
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
        data: { totalRevenue: 14993.29, totalUnits: 2851, orderCount: 418 },
      }
    },
  }
}

function createMockGemini({ failSales = false, invalidStrategy = false, recCode = 'REC-2024-01' } = {}) {
  return {
    models: {
      async generateContent({ config }) {
        if (config.systemInstruction.includes('Manager Agent')) {
          return {
            text: JSON.stringify({
              goal: 'Evaluate 2024 sales and inventory',
              rationale: 'Need sales and inventory',
              selectedAgents: ['sales', 'inventory'],
              subTasks: [
                { agentKey: 'sales', taskTitle: 'Sales', instruction: 'Analyze sales' },
                { agentKey: 'inventory', taskTitle: 'Inventory', instruction: 'Analyze inventory' },
              ],
            }),
          }
        }
        if (config.systemInstruction.includes('Sales Agent')) {
          if (failSales) return { text: '{ bad json' }
          return {
            text: JSON.stringify({
              agentKey: 'sales',
              summary: 'Revenue is $14,993.29 across 418 orders.',
              observedMetrics: { revenue: 14993.29 },
              evidence: ['getSalesAnalytics: 418 orders'],
              caveats: ['0 Shipped/Returned orders'],
              disclosures: [],
            }),
          }
        }
        if (config.systemInstruction.includes('Inventory Agent')) {
          return {
            text: JSON.stringify({
              agentKey: 'inventory',
              summary: '2,851 units across 300 SKUs as of 2024-12-31.',
              observedMetrics: { totalUnits: 2851 },
              evidence: ['getInventoryStatus: 2,851 units'],
              caveats: [],
              disclosures: [],
            }),
          }
        }
        if (invalidStrategy) {
          return { text: JSON.stringify({ executiveSummary: 'Missing recommendations array' }) }
        }
        return {
          text: JSON.stringify({
            executiveSummary: 'Focus on top-performing SKUs while noting 2024 dataset scope.',
            recommendations: [
              {
                recommendationCode: recCode,
                title: 'Rebalance top-SKU stock',
                category: 'Inventory',
                priority: 'High',
                problemIdentified: 'Uneven stock across 10 warehouses',
                supportingData: ['2,851 units across 300 SKUs', '$14,993.29 revenue'],
                suggestedAction: 'Prepare reorder plan for low-stock SKUs',
                expectedImpact: 'Prevent stockouts on high-velocity SKUs',
                confidenceScore: 84,
                uncertaintyNote: '0 Shipped/Returned orders in 2024 subset',
                requiresApproval: true,
                actionType: 'inventory_reorder_plan',
                proposedPayload: { skuCount: 10 },
              },
            ],
            missingDataAndUncertainty: ['No 2025 live orders'],
            disclosures: [],
          }),
        }
      },
    },
  }
}

describe('Module 11.4: Strategy Agent, Recommendations & Human Approval Workflow', () => {
  it('runs Strategy Agent, persists recommendations & approvals with tenant isolation, and records trace', async () => {
    const repo = createMockRepo()
    const service = createAgentOrchestrationService(() => repo)

    const result = await service.runAgentQuery({
      question: 'What should we prioritize?',
      businessId: 'biz-A',
      geminiClient: createMockGemini(),
      toolRegistry: createMockToolRegistry(),
    })

    assert.equal(result.status, 'completed')
    assert.equal(result.recommendations.length, 1)
    assert.equal(result.recommendations[0].businessId, 'biz-A')
    assert.ok(result.recommendations[0].supportingData.length >= 1)
    assert.equal(result.approvalRequests.length, 1)
    assert.equal(result.approvalRequests[0].status, 'pending')
    assert.equal(repo.businessMutations.length, 0)

    assert.ok(result.trace.tasks.some((t) => t.agentKey === 'strategy' && t.status === 'completed'))
    assert.ok(result.trace.logs.some((l) => l.agentKey === 'strategy' && l.message.includes('Persisted recommendation')))

    // Query trace tenant isolation
    const fetched = await service.getQueryTrace({ queryId: result.queryId, businessId: 'biz-A' })
    assert.equal(fetched.queryId, result.queryId)
    await assert.rejects(
      () => service.getQueryTrace({ queryId: result.queryId, businessId: 'biz-B' }),
      (err) => err.code === 'QUERY_TRACE_NOT_FOUND',
    )
  })

  it('handles duplicate recommendations, invalid Strategy output, and specialist failures safely', async () => {
    const repo = createMockRepo()
    const service = createAgentOrchestrationService(() => repo)

    await service.runAgentQuery({
      question: 'Run 1',
      businessId: 'biz-A',
      geminiClient: createMockGemini({ recCode: 'REC-DUP-1' }),
      toolRegistry: createMockToolRegistry(),
    })

    // Second run with same recommendationCode -> duplicate skipped, no crash
    const run2 = await service.runAgentQuery({
      question: 'Run 2',
      businessId: 'biz-A',
      geminiClient: createMockGemini({ recCode: 'REC-DUP-1', failSales: true }),
      toolRegistry: createMockToolRegistry(),
      runnerOptions: { maxRetries: 0 },
    })
    assert.deepEqual(run2.duplicateRecommendations, ['REC-DUP-1'])
    assert.match(run2.partialFailureWarning, /sales/)

    // Invalid Strategy output rejected
    await assert.rejects(
      () =>
        service.runAgentQuery({
          question: 'Bad strategy',
          businessId: 'biz-A',
          geminiClient: createMockGemini({ invalidStrategy: true }),
          toolRegistry: createMockToolRegistry(),
          runnerOptions: { maxRetries: 0 },
        }),
      (err) => err.code === 'INVALID_AGENT_OUTPUT',
    )
  })

  it('enforces approval RBAC, tenant isolation, single-decision immutability, and rejection', async () => {
    const repo = createMockRepo()
    const service = createAgentOrchestrationService(() => repo)

    const res1 = await service.runAgentQuery({
      question: 'Need approval',
      businessId: 'biz-A',
      geminiClient: createMockGemini({ recCode: 'REC-APP-1' }),
      toolRegistry: createMockToolRegistry(),
    })
    const approvalId = res1.approvalRequests[0]._id

    // Unauthorized role rejected
    await assert.rejects(
      () =>
        service.reviewApproval({
          businessId: 'biz-A',
          approvalId,
          decision: 'approved',
          reviewedByUserId: 'user-viewer',
          reviewerRole: 'viewer',
        }),
      (err) => err.statusCode === 403,
    )

    // Cross-tenant rejected
    await assert.rejects(
      () =>
        service.reviewApproval({
          businessId: 'biz-B',
          approvalId,
          decision: 'approved',
          reviewedByUserId: 'owner-B',
          reviewerRole: 'owner',
        }),
      (err) => err.code === 'APPROVAL_NOT_FOUND',
    )

    // Owner approves -> recorded, no business mutation
    const approved = await service.reviewApproval({
      businessId: 'biz-A',
      approvalId,
      decision: 'approved',
      reviewedByUserId: 'owner-A',
      reviewerRole: 'owner',
    })
    assert.equal(approved.status, 'approved')
    assert.equal(approved.reviewedByUserId, 'owner-A')
    assert.ok(approved.reviewedAt instanceof Date)
    assert.equal(repo.businessMutations.length, 0)

    // Already-decided cannot be decided again
    await assert.rejects(
      () =>
        service.reviewApproval({
          businessId: 'biz-A',
          approvalId,
          decision: 'rejected',
          reviewedByUserId: 'owner-A',
          reviewerRole: 'owner',
        }),
      (err) => err.code === 'APPROVAL_ALREADY_REVIEWED',
    )

    // Rejection workflow
    const res2 = await service.runAgentQuery({
      question: 'Need rejection',
      businessId: 'biz-A',
      geminiClient: createMockGemini({ recCode: 'REC-REJ-1' }),
      toolRegistry: createMockToolRegistry(),
    })
    const rejected = await service.reviewApproval({
      businessId: 'biz-A',
      approvalId: res2.approvalRequests[0]._id,
      decision: 'rejected',
      reviewedByUserId: 'mgr-A',
      reviewerRole: 'manager',
    })
    assert.equal(rejected.status, 'rejected')
  })
})
