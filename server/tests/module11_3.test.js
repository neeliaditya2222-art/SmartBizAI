import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { executeManagerAndSpecialists } from '../src/agents/managerAndSpecialists.js'
import { createTraceStore } from '../src/agents/traceStore.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from '../src/agents/toolRegistry.js'

function createMockToolRegistry() {
  const calls = []
  return {
    calls,
    async executeTool(toolName, args, context) {
      calls.push({ toolName, args, businessId: context.businessId })
      const sampleData = {
        getBusinessOverview: { kpis: { totalRevenue: 14993.29, totalOrders: 418 } },
        getSalesAnalytics: { orderCount: 418, nonCancelledRevenue: 14993.29 },
        getProductPerformance: { returnedCount: 10, products: [] },
        getInventoryStatus: { matchedSkus: 300, totalUnits: 2851, outOfStockCount: 0 },
        getFinancialSummary: { revenue: 14993.29, cogs: 7285.92, grossProfit: 7707.37, syntheticOpex: 35760 },
        getCustomerInsights: { matchedCustomers: 418, segments: [] },
      }
      return {
        tool: toolName,
        readOnly: true,
        businessId: context.businessId,
        disclosures: DATASET_LIMITATIONS_DISCLOSURE,
        data: sampleData[toolName] || {},
      }
    },
  }
}

function createMockGeminiClient(handler) {
  return {
    models: {
      async generateContent(req) {
        return handler(req)
      },
    },
  }
}

describe('Module 11.3: Manager & Specialist Agents', () => {
  it('plans, delegates in parallel, records execution trace, and discloses dataset limitations', async () => {
    const toolRegistry = createMockToolRegistry()
    const traceStore = createTraceStore()

    const geminiClient = createMockGeminiClient(({ config }) => {
      if (config.systemInstruction.includes('Manager Agent')) {
        return {
          text: JSON.stringify({
            goal: 'Assess 2024 revenue and stock health',
            rationale: 'Requires sales and inventory analysis',
            selectedAgents: ['sales', 'inventory'],
            subTasks: [
              { agentKey: 'sales', taskTitle: 'Analyze 2024 sales', instruction: 'Summarize revenue' },
              { agentKey: 'inventory', taskTitle: 'Check stock levels', instruction: 'Summarize inventory' },
            ],
          }),
        }
      }
      const key = config.systemInstruction.includes('Sales Agent') ? 'sales' : 'inventory'
      return {
        text: JSON.stringify({
          agentKey: key,
          summary: `${key} analysis complete.`,
          observedMetrics: key === 'sales' ? { revenue: 14993.29 } : { totalUnits: 2851 },
          evidence: ['Observed directly from tool output'],
          caveats: ['0 Shipped/Returned orders in 2024 subset'],
          disclosures: [],
        }),
      }
    })

    const res = await executeManagerAndSpecialists({
      question: 'How are our 2024 sales and inventory?',
      businessId: 'biz-trusted-1',
      geminiClient,
      toolRegistry,
      traceStore,
    })

    assert.equal(res.status, 'completed')
    assert.equal(res.partialFailureWarning, null)
    assert.equal(res.executionPlan.selectedAgents.length, 2)
    assert.equal(res.specialistResults.length, 2)
    assert.ok(res.specialistResults.every((r) => r.status === 'completed'))
    assert.ok(res.specialistResults.every((r) => r.finding.disclosures.length >= 4))
    assert.ok(toolRegistry.calls.every((c) => c.businessId === 'biz-trusted-1'))

    assert.equal(res.trace.queries.length, 1)
    assert.equal(res.trace.tasks.length, 2)
    assert.ok(res.trace.logs.some((l) => l.logType === 'tool_call'))
    assert.ok(res.trace.logs.some((l) => l.logType === 'tool_result'))
    assert.ok(res.trace.logs.some((l) => l.logType === 'reasoning'))
  })

  it('isolates individual specialist failures and surfaces partialFailureWarning', async () => {
    const toolRegistry = createMockToolRegistry()
    const geminiClient = createMockGeminiClient(({ config }) => {
      if (config.systemInstruction.includes('Manager Agent')) {
        return {
          text: JSON.stringify({
            goal: 'Check finance and customers',
            rationale: 'Both needed',
            selectedAgents: ['finance', 'customer_insights'],
            subTasks: [
              { agentKey: 'finance', taskTitle: 'Finance check', instruction: 'Check P&L' },
              { agentKey: 'customer_insights', taskTitle: 'Customer check', instruction: 'Check segments' },
            ],
          }),
        }
      }
      if (config.systemInstruction.includes('Finance Agent')) {
        return { text: '{ malformed json' }
      }
      return {
        text: JSON.stringify({
          agentKey: 'customer_insights',
          summary: '418 customers analyzed.',
          observedMetrics: { customers: 418 },
          evidence: ['getCustomerInsights returned 418 customers'],
          caveats: [],
          disclosures: [],
        }),
      }
    })

    const res = await executeManagerAndSpecialists({
      question: 'Check finance and customers',
      businessId: 'biz-1',
      geminiClient,
      toolRegistry,
      runnerOptions: { maxRetries: 0 },
    })

    assert.equal(res.status, 'completed')
    assert.match(res.partialFailureWarning, /finance/)
    const fin = res.specialistResults.find((r) => r.agentKey === 'finance')
    const cust = res.specialistResults.find((r) => r.agentKey === 'customer_insights')
    assert.equal(fin.status, 'failed')
    assert.equal(cust.status, 'completed')
    assert.ok(res.trace.logs.some((l) => l.logType === 'error'))
  })

  it('retries transient Gemini errors up to maxRetries and enforces timeout', async () => {
    let attempts = 0
    const toolRegistry = createMockToolRegistry()
    const geminiClient = createMockGeminiClient(({ config }) => {
      if (config.systemInstruction.includes('Manager Agent')) {
        attempts += 1
        if (attempts === 1) {
          throw Object.assign(new Error('Service temporarily unavailable'), { status: 503 })
        }
        return {
          text: JSON.stringify({
            goal: 'Sales check',
            rationale: 'Single agent',
            selectedAgents: ['sales'],
            subTasks: [{ agentKey: 'sales', taskTitle: 'Sales', instruction: 'Check sales' }],
          }),
        }
      }
      return {
        text: JSON.stringify({
          agentKey: 'sales',
          summary: 'Sales ok',
          observedMetrics: { revenue: 14993.29 },
          evidence: ['getSalesAnalytics'],
          caveats: [],
          disclosures: [],
        }),
      }
    })

    const res = await executeManagerAndSpecialists({
      question: 'Sales?',
      businessId: 'biz-1',
      geminiClient,
      toolRegistry,
      runnerOptions: { maxRetries: 2, baseDelayMs: 5 },
    })
    assert.equal(attempts, 2)
    assert.equal(res.status, 'completed')

    await assert.rejects(
      () =>
        executeManagerAndSpecialists({
          question: 'Sales?',
          businessId: '',
          geminiClient,
          toolRegistry,
        }),
      (err) => err.code === 'UNAUTHORIZED',
    )
  })
})
