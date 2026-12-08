import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'
import { AppError } from '../src/utils/AppError.js'

function createMockApprovalRepo() {
  const items = [
    { _id: 'app-1', businessId: 'biz-A', status: 'pending', actionType: 'reorder', actionSummary: 'Reorder SKU-1', createdAt: new Date() },
    { _id: 'app-2', businessId: 'biz-A', status: 'approved', actionType: 'promo', actionSummary: 'VIP discount', createdAt: new Date() },
    { _id: 'app-3', businessId: 'biz-B', status: 'pending', actionType: 'reorder', actionSummary: 'Other tenant', createdAt: new Date() },
  ]
  return {
    async listApprovalRequests(businessId, { status } = {}) {
      return items.filter((i) => i.businessId === businessId && (!status || i.status === status))
    },
    async reviewApprovalRequest(businessId, { approvalId, decision, reviewedByUserId, reviewerRole }) {
      if (!['owner', 'admin', 'manager'].includes(reviewerRole)) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN')
      }
      const target = items.find((i) => i._id === approvalId && i.businessId === businessId)
      if (!target) throw new AppError('Not found', 404, 'APPROVAL_NOT_FOUND')
      if (target.status !== 'pending') throw new AppError('Already reviewed', 409, 'APPROVAL_ALREADY_REVIEWED')
      target.status = decision
      target.reviewedByUserId = reviewedByUserId
      target.reviewedAt = new Date()
      return target
    },
  }
}

describe('Module 11.6.1: Persistent Approval Management', () => {
  it('lists approvals scoped by businessId and optional status filter', async () => {
    const service = createAgentOrchestrationService(() => createMockApprovalRepo())

    const allA = await service.listApprovals({ businessId: 'biz-A' })
    assert.equal(allA.length, 2)
    assert.ok(allA.every((i) => i.businessId === 'biz-A'))

    const pendingA = await service.listApprovals({ businessId: 'biz-A', status: 'pending' })
    assert.equal(pendingA.length, 1)
    assert.equal(pendingA[0]._id, 'app-1')

    const empty = await service.listApprovals({ businessId: 'biz-C' })
    assert.deepEqual(empty, [])

    await assert.rejects(
      () => service.listApprovals({ businessId: '' }),
      (err) => err.code === 'UNAUTHORIZED' && err.statusCode === 401,
    )
  })

  it('approves, rejects, and blocks repeated or unauthorized decisions', async () => {
    const repo = createMockApprovalRepo()
    const service = createAgentOrchestrationService(() => repo)

    await assert.rejects(
      () => service.reviewApproval({ businessId: 'biz-A', approvalId: 'app-1', decision: 'approved', reviewedByUserId: 'u1', reviewerRole: 'viewer' }),
      (err) => err.statusCode === 403,
    )

    const approved = await service.reviewApproval({
      businessId: 'biz-A',
      approvalId: 'app-1',
      decision: 'approved',
      reviewedByUserId: 'u-owner',
      reviewerRole: 'owner',
    })
    assert.equal(approved.status, 'approved')

    await assert.rejects(
      () => service.reviewApproval({ businessId: 'biz-A', approvalId: 'app-1', decision: 'rejected', reviewedByUserId: 'u-owner', reviewerRole: 'owner' }),
      (err) => err.code === 'APPROVAL_ALREADY_REVIEWED' && err.statusCode === 409,
    )
  })
})
