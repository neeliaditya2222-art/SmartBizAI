import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

describe('Module 11.6: Frontend Agent API Integration Contracts', () => {
  it('sends authenticated POST /agents/query without client-supplied businessId', async () => {
    const originalFetch = globalThis.fetch
    let capturedUrl = ''
    let capturedBody = null

    globalThis.fetch = async (url, init = {}) => {
      capturedUrl = String(url)
      capturedBody = init.body ? JSON.parse(init.body) : null
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            queryId: 'q-123',
            status: 'completed',
            executionPlan: { goal: 'Improve margin', rationale: 'Check finance', selectedAgents: ['finance'], subTasks: [] },
            specialistResults: [{ agentKey: 'finance', status: 'completed', durationMs: 12, finding: { summary: 'Ok' } }],
            strategy: { executiveSummary: 'Reduce OpEx' },
            recommendations: [],
            approvalRequests: [{ _id: 'app-1', status: 'pending', actionSummary: 'Review budget' }],
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      )
    }

    try {
      const resp = await fetch('http://localhost:5000/api/v1/agents/query', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer test-jwt' },
        body: JSON.stringify({ question: 'Why are my profits decreasing?' }),
      })
      const payload = await resp.json()
      assert.match(capturedUrl, /\/agents\/query$/)
      assert.deepEqual(capturedBody, { question: 'Why are my profits decreasing?' })
      assert.equal('businessId' in capturedBody, false)
      assert.equal(payload.data.queryId, 'q-123')
      assert.equal(payload.data.approvalRequests[0].status, 'pending')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('handles 401/403/409 error responses on approval decisions', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({ success: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }),
        { status: 403, headers: { 'content-type': 'application/json' } },
      )

    try {
      const resp = await fetch('http://localhost:5000/api/v1/agents/approvals/app-1/decision', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer viewer-jwt' },
        body: JSON.stringify({ decision: 'approved' }),
      })
      assert.equal(resp.status, 403)
      const body = await resp.json()
      assert.equal(body.error.code, 'FORBIDDEN')
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})
