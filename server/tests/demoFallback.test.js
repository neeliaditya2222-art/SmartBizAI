import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { env } from '../src/config/env.js'
import { DEMO_BUSINESS_ID, getAgentApprovals } from '../src/controllers/agentsController.js'
import { createAgentToolRegistry } from '../src/agents/toolRegistry.js'
import { businessDataRepository } from '../src/repositories/businessDataRepository.js'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'

describe('Demo-Business Fallback & MongoDB Mode Isolation', () => {
  it('returns empty approvals in temporary_demo mode without req.auth', async () => {
    const originalMode = env.DATA_SOURCE_MODE
    env.DATA_SOURCE_MODE = 'temporary_demo'
    try {
      let statusCode = 200
      let payload = null
      const res = {
        status(code) {
          statusCode = code
          return this
        },
        json(body) {
          payload = body
          return this
        },
      }
      await getAgentApprovals({ query: {} }, res, (err) => {
        throw err
      })
      assert.equal(statusCode, 200)
      assert.equal(payload.success, true)
      assert.deepEqual(payload.data, [])
    } finally {
      env.DATA_SOURCE_MODE = originalMode
    }
  })

  it('works with DEMO_BUSINESS_ID across all 6 agent tools in temporary_demo', async () => {
    const registry = createAgentToolRegistry(() => businessDataRepository)
    const ctx = { businessId: DEMO_BUSINESS_ID }
    for (const tool of ['getBusinessOverview', 'getSalesAnalytics', 'getProductPerformance', 'getInventoryStatus', 'getFinancialSummary', 'getCustomerInsights']) {
      const result = await registry.executeTool(tool, {}, ctx)
      assert.equal(result.businessId, DEMO_BUSINESS_ID)
      assert.equal(result.readOnly, true)
    }
  })

  it('rejects unauthenticated requests in mongodb mode (never uses demo fallback)', async () => {
    const originalMode = env.DATA_SOURCE_MODE
    env.DATA_SOURCE_MODE = 'mongodb'
    try {
      let capturedErr = null
      await getAgentApprovals({ query: {} }, {}, (err) => {
        capturedErr = err
      })
      assert.equal(capturedErr.statusCode, 401)
      assert.equal(capturedErr.code, 'UNAUTHORIZED')

      // Authenticated businessId succeeds with tenant scope
      const service = createAgentOrchestrationService(() => ({
        async listApprovalRequests(bizId) {
          return [{ _id: 'a1', businessId: bizId, status: 'pending' }]
        },
      }))
      const list = await service.listApprovals({ businessId: 'auth-biz-1' })
      assert.equal(list.length, 1)
      assert.equal(list[0].businessId, 'auth-biz-1')
    } finally {
      env.DATA_SOURCE_MODE = originalMode
    }
  })
})
