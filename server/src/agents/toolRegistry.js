import { z } from 'zod'
import { getActiveRepository } from '../repositories/repositoryFactory.js'
import { AppError } from '../utils/AppError.js'

export const DATASET_LIMITATIONS_DISCLOSURE = [
  'Data covers calendar year 2024 from the fictional theLook eCommerce dataset (2,121 imported documents across 11 populated collections).',
  'Operating expenses (SYNTH-OPEX-*) are explicitly labelled synthetic supplements (isSynthetic: true) and kept separate from COGS.',
  'Inventory quantities represent a 2024-12-31 point-in-time snapshot with opening_balance movements only.',
  'No retained Shipped or Returned/Refunded orders exist in the imported subset.',
]

const emptyArgsSchema = z.object({}).strict()

const salesAnalyticsArgsSchema = z
  .object({
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    status: z.enum(['Delivered', 'Processing', 'Cancelled', 'Shipped', 'Refunded']).optional(),
    category: z.string().trim().min(1).optional(),
  })
  .strict()

const productPerformanceArgsSchema = z
  .object({
    category: z.string().trim().min(1).optional(),
    limit: z.number().int().min(1).max(50).default(10),
    sortBy: z.enum(['revenue', 'unitsSold', 'stock']).default('revenue'),
  })
  .strict()

const inventoryStatusArgsSchema = z
  .object({
    category: z.string().trim().min(1).optional(),
    warehouse: z.string().trim().min(1).optional(),
    lowStockOnly: z.boolean().default(false),
  })
  .strict()

const financialSummaryArgsSchema = z
  .object({
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
  })
  .strict()

const customerInsightsArgsSchema = z
  .object({
    segment: z.string().trim().min(1).optional(),
    limit: z.number().int().min(1).max(50).default(10),
  })
  .strict()

const toolEnvelopeSchema = z.object({
  tool: z.string(),
  readOnly: z.literal(true),
  businessId: z.string().min(1),
  disclosures: z.array(z.string()),
  data: z.record(z.string(), z.unknown()),
})

function requireTrustedBusinessId(context) {
  const businessId = context?.businessId
  if (!businessId || typeof businessId !== 'string' || !businessId.trim()) {
    throw new AppError('Authenticated businessId is required for agent tool execution.', 401, 'UNAUTHORIZED')
  }
  return businessId.trim()
}

function parseToolArgs(schema, rawArgs) {
  const candidate = rawArgs ?? {}
  if (typeof candidate === 'object' && candidate !== null && 'businessId' in candidate) {
    throw new AppError(
      'businessId cannot be supplied in tool arguments; tenant scope is enforced from server auth.',
      403,
      'FORBIDDEN_TENANT_OVERRIDE',
    )
  }
  const parsed = schema.safeParse(candidate)
  if (!parsed.success) {
    throw new AppError(
      `Invalid tool arguments: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
      400,
      'INVALID_TOOL_ARGS',
    )
  }
  return parsed.data
}

function inDateRange(dateValue, startDate, endDate) {
  if (!startDate && !endDate) return true
  const ts = new Date(dateValue).getTime()
  if (Number.isNaN(ts)) return false
  if (startDate && ts < new Date(startDate).getTime()) return false
  if (endDate && ts > new Date(endDate).getTime()) return false
  return true
}

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100
}

export function createAgentToolRegistry(getRepo = getActiveRepository) {
  const tools = {
    getBusinessOverview: {
      name: 'getBusinessOverview',
      description: 'Get high-level KPIs, monthly performance, and category summary for the authenticated business.',
      readOnly: true,
      argsSchema: emptyArgsSchema,
      async execute(rawArgs, context) {
        const businessId = requireTrustedBusinessId(context)
        parseToolArgs(emptyArgsSchema, rawArgs)
        const repo = getRepo()
        const [kpis, monthlyPerformance, categoryPerformance] = await Promise.all([
          repo.getBusinessKpis(businessId),
          repo.getMonthlyPerformance(businessId),
          repo.getCategoryPerformance(businessId),
        ])
        return toolEnvelopeSchema.parse({
          tool: 'getBusinessOverview',
          readOnly: true,
          businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: {
            kpis,
            monthlyCount: monthlyPerformance.length,
            categoryCount: categoryPerformance.length,
            topCategories: [...categoryPerformance].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
          },
        })
      },
    },

    getSalesAnalytics: {
      name: 'getSalesAnalytics',
      description: 'Analyze orders, revenue, status breakdown, and monthly trends with optional date, status, or category filters.',
      readOnly: true,
      argsSchema: salesAnalyticsArgsSchema,
      async execute(rawArgs, context) {
        const businessId = requireTrustedBusinessId(context)
        const args = parseToolArgs(salesAnalyticsArgsSchema, rawArgs)
        const repo = getRepo()
        const [orders, monthlyPerformance, categoryPerformance] = await Promise.all([
          repo.getOrders(businessId),
          repo.getMonthlyPerformance(businessId),
          repo.getCategoryPerformance(businessId),
        ])

        const filteredOrders = orders.filter((o) => {
          if (args.status && o.status !== args.status) return false
          if (!inDateRange(o.orderedAt || o.createdAt, args.startDate, args.endDate)) return false
          return true
        })

        const filteredCategories = args.category
          ? categoryPerformance.filter((c) => c.category?.toLowerCase() === args.category.toLowerCase())
          : categoryPerformance

        const statusBreakdown = {}
        let nonCancelledRevenue = 0
        for (const o of filteredOrders) {
          statusBreakdown[o.status] = (statusBreakdown[o.status] || 0) + 1
          if (o.status !== 'Cancelled') nonCancelledRevenue += Number(o.totalAmount || 0)
        }

        return toolEnvelopeSchema.parse({
          tool: 'getSalesAnalytics',
          readOnly: true,
          businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: {
            orderCount: filteredOrders.length,
            nonCancelledRevenue: round2(nonCancelledRevenue),
            statusBreakdown,
            monthlyPerformance,
            categories: filteredCategories,
          },
        })
      },
    },

    getProductPerformance: {
      name: 'getProductPerformance',
      description: 'Retrieve top products ranked by revenue, unitsSold, or stock with optional category filter.',
      readOnly: true,
      argsSchema: productPerformanceArgsSchema,
      async execute(rawArgs, context) {
        const businessId = requireTrustedBusinessId(context)
        const args = parseToolArgs(productPerformanceArgsSchema, rawArgs)
        const repo = getRepo()
        const products = await repo.getProducts(businessId)

        const filtered = args.category
          ? products.filter((p) => p.category?.toLowerCase() === args.category.toLowerCase())
          : products

        const sorted = [...filtered]
          .sort((a, b) => Number(b[args.sortBy] || 0) - Number(a[args.sortBy] || 0))
          .slice(0, args.limit)

        return toolEnvelopeSchema.parse({
          tool: 'getProductPerformance',
          readOnly: true,
          businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: {
            totalMatched: filtered.length,
            returnedCount: sorted.length,
            sortBy: args.sortBy,
            products: sorted,
          },
        })
      },
    },

    getInventoryStatus: {
      name: 'getInventoryStatus',
      description: 'Inspect 2024-12-31 point-in-time stock levels, low-stock/out-of-stock products, and warehouse breakdown.',
      readOnly: true,
      argsSchema: inventoryStatusArgsSchema,
      async execute(rawArgs, context) {
        const businessId = requireTrustedBusinessId(context)
        const args = parseToolArgs(inventoryStatusArgsSchema, rawArgs)
        const repo = getRepo()
        const products = await repo.getProducts(businessId)

        const filtered = products.filter((p) => {
          if (args.category && p.category?.toLowerCase() !== args.category.toLowerCase()) return false
          if (args.warehouse && p.warehouse?.toLowerCase() !== args.warehouse.toLowerCase()) return false
          if (args.lowStockOnly && Number(p.stock || 0) > Number(p.reorderLevel || 0)) return false
          return true
        })

        const totalUnits = filtered.reduce((s, p) => s + Number(p.stock || 0), 0)
        const outOfStockCount = filtered.filter((p) => Number(p.stock || 0) === 0).length
        const lowStockCount = filtered.filter(
          (p) => Number(p.stock || 0) > 0 && Number(p.stock || 0) <= Number(p.reorderLevel || 0),
        ).length

        return toolEnvelopeSchema.parse({
          tool: 'getInventoryStatus',
          readOnly: true,
          businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: {
            matchedSkus: filtered.length,
            totalUnits,
            outOfStockCount,
            lowStockCount,
            items: filtered.slice(0, 25),
          },
        })
      },
    },

    getFinancialSummary: {
      name: 'getFinancialSummary',
      description: 'Analyze revenue, COGS, gross profit, and clearly separated synthetic operating expenses.',
      readOnly: true,
      argsSchema: financialSummaryArgsSchema,
      async execute(rawArgs, context) {
        const businessId = requireTrustedBusinessId(context)
        const args = parseToolArgs(financialSummaryArgsSchema, rawArgs)
        const repo = getRepo()
        const [kpis, expenseCategories] = await Promise.all([
          repo.getBusinessKpis(businessId),
          repo.getExpenseCategories(businessId),
        ])

        const revenue = round2(kpis.totalRevenue || 0)
        const cogs = round2(kpis.totalCogs || 0)
        const grossProfit = round2(revenue - cogs)
        const syntheticOpex = round2(
          expenseCategories
            .filter((c) => c.expenseType !== 'cogs')
            .reduce((s, c) => s + Number(c.totalAmount || c.amount || 0), 0),
        )

        return toolEnvelopeSchema.parse({
          tool: 'getFinancialSummary',
          readOnly: true,
          businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: {
            periodFilter: { startDate: args.startDate || null, endDate: args.endDate || null },
            revenue,
            cogs,
            grossProfit,
            grossMarginPct: revenue > 0 ? round2((grossProfit / revenue) * 100) : 0,
            syntheticOpex,
            opexSeparatedFromCogs: true,
            expenseCategories,
          },
        })
      },
    },

    getCustomerInsights: {
      name: 'getCustomerInsights',
      description: 'Analyze customer segments, repeat purchase behavior, and top customers.',
      readOnly: true,
      argsSchema: customerInsightsArgsSchema,
      async execute(rawArgs, context) {
        const businessId = requireTrustedBusinessId(context)
        const args = parseToolArgs(customerInsightsArgsSchema, rawArgs)
        const repo = getRepo()
        const [overview, segments, customers] = await Promise.all([
          repo.getCustomerOverview(businessId),
          repo.getCustomerSegments(businessId),
          repo.getCustomers(businessId),
        ])

        const filteredCustomers = args.segment
          ? customers.filter((c) => c.segment?.toLowerCase() === args.segment.toLowerCase())
          : customers

        return toolEnvelopeSchema.parse({
          tool: 'getCustomerInsights',
          readOnly: true,
          businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: {
            overview,
            segments,
            matchedCustomers: filteredCustomers.length,
            customers: filteredCustomers.slice(0, args.limit),
          },
        })
      },
    },
  }

  return {
    listTools() {
      return Object.values(tools).map(({ name, description, readOnly }) => ({
        name,
        description,
        readOnly,
      }))
    },
    async executeTool(toolName, rawArgs, context) {
      const tool = tools[toolName]
      if (!tool) {
        throw new AppError(`Unknown or disallowed agent tool: "${toolName}".`, 400, 'UNKNOWN_TOOL')
      }
      return tool.execute(rawArgs, context)
    },
  }
}

export const agentToolRegistry = createAgentToolRegistry()
