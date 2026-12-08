import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  AGENT_DEFINITIONS,
  buildAgentSeedDocuments,
} from '../src/agents/agentDefinitions.js'
import {
  createAgentToolRegistry,
  DATASET_LIMITATIONS_DISCLOSURE,
} from '../src/agents/toolRegistry.js'
import {
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  getGeminiConfigStatus,
} from '../src/config/geminiClient.js'
import { generateStructuredJson } from '../src/agents/geminiRunner.js'
import { z } from 'zod'

function createMockRepo() {
  const calls = []
  return {
    calls,
    async getBusinessKpis(businessId) {
      calls.push({ method: 'getBusinessKpis', businessId })
      return { totalRevenue: 14993.29, totalCogs: 7285.92, totalOrders: 418 }
    },
    async getMonthlyPerformance(businessId) {
      calls.push({ method: 'getMonthlyPerformance', businessId })
      return [{ month: '2024-04', revenue: 1719.28, orders: 45 }]
    },
    async getCategoryPerformance(businessId) {
      calls.push({ method: 'getCategoryPerformance', businessId })
      return [
        { category: 'Outerwear', revenue: 4500 },
        { category: 'Accessories', revenue: 2100 },
      ]
    },
    async getOrders(businessId) {
      calls.push({ method: 'getOrders', businessId })
      return [
        { orderNumber: 'ORD-1', status: 'Delivered', totalAmount: 100, orderedAt: '2024-03-10T00:00:00Z' },
        { orderNumber: 'ORD-2', status: 'Processing', totalAmount: 50, orderedAt: '2024-06-10T00:00:00Z' },
        { orderNumber: 'ORD-3', status: 'Cancelled', totalAmount: 80, orderedAt: '2024-07-10T00:00:00Z' },
      ]
    },
    async getProducts(businessId) {
      calls.push({ method: 'getProducts', businessId })
      return [
        { sku: 'SKU-1', name: 'Jacket', category: 'Outerwear', warehouse: 'WH-1', stock: 25, reorderLevel: 10, revenue: 3000, unitsSold: 30 },
        { sku: 'SKU-2', name: 'Cap', category: 'Accessories', warehouse: 'WH-2', stock: 4, reorderLevel: 10, revenue: 900, unitsSold: 45 },
        { sku: 'SKU-3', name: 'Scarf', category: 'Accessories', warehouse: 'WH-2', stock: 0, reorderLevel: 10, revenue: 400, unitsSold: 10 },
      ]
    },
    async getExpenseCategories(businessId) {
      calls.push({ method: 'getExpenseCategories', businessId })
      return [
        { name: 'Marketing & Paid Acquisition', expenseType: 'marketing', totalAmount: 3000 },
        { name: 'Operations & Payroll', expenseType: 'operations', totalAmount: 16800 },
      ]
    },
    async getCustomerOverview(businessId) {
      calls.push({ method: 'getCustomerOverview', businessId })
      return { totalCustomers: 418 }
    },
    async getCustomerSegments(businessId) {
      calls.push({ method: 'getCustomerSegments', businessId })
      return [
        { segment: 'VIP Champions', count: 12 },
        { segment: 'Growth Potential', count: 406 },
      ]
    },
    async getCustomers(businessId) {
      calls.push({ method: 'getCustomers', businessId })
      return [
        { customerCode: 'CUST-1', segment: 'VIP Champions' },
        { customerCode: 'CUST-2', segment: 'Growth Potential' },
      ]
    },
  }
}

describe('Module 11.2: Gemini Client, Tool Registry & Agent Definitions', () => {
  it('validates Gemini config status and handles missing API key safely', () => {
    const missingStatus = getGeminiConfigStatus({})
    assert.equal(missingStatus.configured, false)
    assert.equal(missingStatus.model, DEFAULT_GEMINI_MODEL)
    assert.equal(missingStatus.dataSourceMode, 'temporary_demo')

    assert.throws(
      () => createGeminiClient({}),
      (err) => err.code === 'GEMINI_NOT_CONFIGURED' && err.statusCode === 503,
    )

    const okStatus = getGeminiConfigStatus({ GEMINI_API_KEY: 'test-key-123', GEMINI_MODEL: 'gemini-2.5-pro' })
    assert.equal(okStatus.configured, true)
    assert.equal(okStatus.model, 'gemini-2.5-pro')
    assert.equal('apiKey' in okStatus, false)

    const client = createGeminiClient({ GEMINI_API_KEY: 'test-key-123' })
    assert.ok(client)
  })

  it('enforces tenant isolation and rejects businessId supplied in tool arguments', async () => {
    const mockRepo = createMockRepo()
    const registry = createAgentToolRegistry(() => mockRepo)

    await assert.rejects(
      () => registry.executeTool('getBusinessOverview', {}, {}),
      (err) => err.code === 'UNAUTHORIZED' && err.statusCode === 401,
    )

    await assert.rejects(
      () => registry.executeTool('getBusinessOverview', { businessId: 'other-tenant' }, { businessId: 'trusted-biz' }),
      (err) => err.code === 'FORBIDDEN_TENANT_OVERRIDE' && err.statusCode === 403,
    )

    const result = await registry.executeTool('getBusinessOverview', {}, { businessId: 'trusted-biz' })
    assert.equal(result.businessId, 'trusted-biz')
    assert.equal(result.readOnly, true)
    assert.deepEqual(result.disclosures, DATASET_LIMITATIONS_DISCLOSURE)
    assert.ok(mockRepo.calls.every((c) => c.businessId === 'trusted-biz'))
  })

  it('validates tool arguments and blocks unknown/non-readonly tools', async () => {
    const registry = createAgentToolRegistry(() => createMockRepo())

    await assert.rejects(
      () => registry.executeTool('dropDatabase', {}, { businessId: 'biz-1' }),
      (err) => err.code === 'UNKNOWN_TOOL' && err.statusCode === 400,
    )

    await assert.rejects(
      () => registry.executeTool('getProductPerformance', { limit: 999 }, { businessId: 'biz-1' }),
      (err) => err.code === 'INVALID_TOOL_ARGS' && err.statusCode === 400,
    )
  })

  it('applies filters and separates synthetic OpEx from COGS across all 6 tools', async () => {
    const registry = createAgentToolRegistry(() => createMockRepo())
    const ctx = { businessId: 'biz-1' }

    const sales = await registry.executeTool('getSalesAnalytics', { status: 'Delivered' }, ctx)
    assert.equal(sales.data.orderCount, 1)
    assert.equal(sales.data.nonCancelledRevenue, 100)

    const inv = await registry.executeTool('getInventoryStatus', { lowStockOnly: true, warehouse: 'WH-2' }, ctx)
    assert.equal(inv.data.matchedSkus, 2)
    assert.equal(inv.data.outOfStockCount, 1)
    assert.equal(inv.data.lowStockCount, 1)

    const fin = await registry.executeTool('getFinancialSummary', {}, ctx)
    assert.equal(fin.data.revenue, 14993.29)
    assert.equal(fin.data.cogs, 7285.92)
    assert.equal(fin.data.grossProfit, 7707.37)
    assert.equal(fin.data.syntheticOpex, 19800)
    assert.equal(fin.data.opexSeparatedFromCogs, true)

    const cust = await registry.executeTool('getCustomerInsights', { segment: 'VIP Champions' }, ctx)
    assert.equal(cust.data.matchedCustomers, 1)
    assert.equal(cust.data.customers[0].customerCode, 'CUST-1')
  })

  it('defines all 6 agents matching the MongoDB agents collection schema', () => {
    const keys = AGENT_DEFINITIONS.map((a) => a.agentKey)
    assert.deepEqual(keys, ['manager', 'sales', 'inventory', 'finance', 'customer_insights', 'strategy'])

    const docs = buildAgentSeedDocuments(new Date('2024-12-31T00:00:00Z'))
    assert.equal(docs.length, 6)
    for (const d of docs) {
      assert.ok(d.agentKey && d.name && d.role && d.responsibility && d.description)
      assert.equal(d.status, 'idle')
      assert.ok(d.updatedAt instanceof Date)
    }
  })

  it('passes configured GEMINI_MODEL (gemini-3.5-flash-lite) to SDK without falling back to gemini-2.5-flash', async () => {
    let capturedModel = null
    const mockClient = {
      models: {
        async generateContent(req) {
          capturedModel = req.model
          return { text: JSON.stringify({ ok: true }) }
        },
      },
    }
    const result = await generateStructuredJson({
      geminiClient: mockClient,
      systemInstruction: 'test',
      prompt: 'test',
      schema: z.object({ ok: z.boolean() }),
    })
    assert.equal(result.ok, true)
    assert.equal(capturedModel, 'gemini-3.5-flash-lite')
    assert.notEqual(capturedModel, 'gemini-2.5-flash')
  })
})
