import { Int32, ObjectId } from 'mongodb'
import { getDb, runInTransaction } from '../config/mongodb.js'
import { AppError } from '../utils/AppError.js'

const AGENT_WORKFLOW_STEPS = [
  {
    step: 1,
    agent: 'Manager Agent',
    title: 'Goal Decomposition',
    detail: 'Receives business query or scheduled trigger and assigns sub-tasks to specialist agents.',
  },
  {
    step: 2,
    agent: 'Sales + Inventory Agents',
    title: 'Demand & Stock Cross-Check',
    detail: 'Sales Agent shares 30-day SKU velocity while Inventory Agent checks warehouse reorder thresholds.',
  },
  {
    step: 3,
    agent: 'Finance + Customer Agents',
    title: 'Margin & Cohort Validation',
    detail: 'Finance Agent validates net margin impact; Customer Agent checks repeat-buyer sensitivity.',
  },
  {
    step: 4,
    agent: 'Strategy Agent',
    title: 'Action Synthesis',
    detail: 'Ranks feasible actions by expected profit impact, confidence score, and operational risk.',
  },
  {
    step: 5,
    agent: 'Manager Agent',
    title: 'Executive Briefing',
    detail: 'Delivers unified, traceable recommendations to the AI Recommendations & Command Center.',
  },
]

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function toObjectId(value, label = 'id') {
  if (value instanceof ObjectId) return value
  if (typeof value === 'string' && ObjectId.isValid(value)) {
    return new ObjectId(value)
  }
  throw new AppError(`Invalid ${label}.`, 400, 'INVALID_OBJECT_ID')
}

function requireBusinessId(businessId) {
  if (!businessId) {
    throw new AppError('Tenant businessId is required.', 401, 'UNAUTHORIZED')
  }
  return toObjectId(businessId, 'businessId')
}

function assertRecommendationInput(input) {
  if (!input || typeof input !== 'object') {
    throw new AppError('Recommendation payload is required.', 400, 'INVALID_RECOMMENDATION')
  }
  if ('businessId' in input) {
    throw new AppError(
      'businessId cannot be taken from recommendation input.',
      403,
      'FORBIDDEN_TENANT_OVERRIDE',
    )
  }

  const requiredStrings = [
    'recommendationCode',
    'title',
    'category',
    'problemIdentified',
    'suggestedAction',
    'expectedImpact',
  ]
  for (const field of requiredStrings) {
    if (typeof input[field] !== 'string' || !input[field].trim()) {
      throw new AppError(`Recommendation ${field} is required.`, 400, 'INVALID_RECOMMENDATION')
    }
  }
  if (input.recommendationCode.trim().length > 32 || input.title.trim().length > 200 || input.category.trim().length > 80) {
    throw new AppError('Recommendation field exceeds the collection limits.', 400, 'INVALID_RECOMMENDATION')
  }
  if (!['High', 'Medium', 'Low'].includes(input.priority)) {
    throw new AppError('Recommendation priority is invalid.', 400, 'INVALID_RECOMMENDATION')
  }
  if (
    !Array.isArray(input.supportingData) ||
    input.supportingData.length === 0 ||
    input.supportingData.some((item) => typeof item !== 'string' || !item.trim())
  ) {
    throw new AppError('Recommendation supporting evidence is required.', 400, 'INVALID_RECOMMENDATION')
  }
  if (!Number.isInteger(input.confidenceScore) || input.confidenceScore < 0 || input.confidenceScore > 100) {
    throw new AppError(
      'Recommendation confidenceScore must be an integer from 0 to 100.',
      400,
      'INVALID_RECOMMENDATION',
    )
  }
  if (!Array.isArray(input.collaboratingAgents) || input.collaboratingAgents.length === 0) {
    throw new AppError('Recommendation collaborating agents are required.', 400, 'INVALID_RECOMMENDATION')
  }
  for (const agent of input.collaboratingAgents) {
    if (!agent || typeof agent.agentKey !== 'string' || !agent.agentKey.trim() || typeof agent.name !== 'string' || !agent.name.trim()) {
      throw new AppError('Collaborating agents require agentKey and name.', 400, 'INVALID_RECOMMENDATION')
    }
  }
  if (input.uncertaintyNote != null && typeof input.uncertaintyNote !== 'string') {
    throw new AppError('Recommendation uncertaintyNote must be a string or null.', 400, 'INVALID_RECOMMENDATION')
  }
}

export function createMongoBusinessRepository({
  getDatabase = getDb,
  runTx = runInTransaction,
} = {}) {
  return {
    // -------------------------------------------------------------------------
    // Read Methods (Preserving exact frontend/backend API contracts)
    // -------------------------------------------------------------------------
    async getProducts(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()

      const [products, categories, inventories, salesAgg] = await Promise.all([
        db.collection('products').find({ businessId: bizId, isActive: true }).toArray(),
        db.collection('categories').find({ businessId: bizId }).toArray(),
        db.collection('inventory').find({ businessId: bizId }).toArray(),
        db
          .collection('sales_records')
          .aggregate([
            { $match: { businessId: bizId } },
            {
              $group: {
                _id: '$productId',
                unitsSold: { $sum: '$quantity' },
                revenue: { $sum: '$grossRevenue' },
              },
            },
          ])
          .toArray(),
      ])

      const catMap = new Map(categories.map((c) => [String(c._id), c.name]))
      const invMap = new Map()
      for (const inv of inventories) {
        const key = String(inv.productId)
        const prev = invMap.get(key) || { stock: 0, reorderLevel: inv.reorderLevel ?? 10 }
        invMap.set(key, {
          stock: prev.stock + (inv.quantityAvailable ?? 0),
          reorderLevel: Math.min(prev.reorderLevel, inv.reorderLevel ?? 10),
        })
      }
      const salesMap = new Map(
        salesAgg.map((s) => [
          String(s._id),
          { unitsSold: s.unitsSold ?? 0, revenue: Number(s.revenue ?? 0) },
        ]),
      )

      return products.map((p) => {
        const pid = String(p._id)
        const inv = invMap.get(pid) || { stock: 0, reorderLevel: 10 }
        const sales = salesMap.get(pid) || { unitsSold: 0, revenue: 0 }
        return {
          id: p.productCode,
          sku: p.sku,
          name: p.name,
          category: catMap.get(String(p.categoryId)) || 'Uncategorized',
          price: Number(p.unitPrice),
          cost: Number(p.unitCost),
          stock: inv.stock,
          reorderLevel: inv.reorderLevel,
          unitsSold: sales.unitsSold,
          revenue: sales.revenue,
          rating: p.rating ?? null,
          supplier: p.supplierName ?? null,
        }
      })
    },

    async getProductById(id, businessId) {
      const products = await this.getProducts(businessId)
      return products.find((p) => p.id === id || p.sku === id) ?? null
    },

    async getOrders(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()

      const [orders, customers, categories, products] = await Promise.all([
        db
          .collection('orders')
          .find({ businessId: bizId })
          .sort({ orderedAt: -1 })
          .limit(50)
          .toArray(),
        db.collection('customers').find({ businessId: bizId }).toArray(),
        db.collection('categories').find({ businessId: bizId }).toArray(),
        db.collection('products').find({ businessId: bizId }).toArray(),
      ])

      const custMap = new Map(customers.map((c) => [String(c._id), c]))
      const catMap = new Map(categories.map((c) => [String(c._id), c.name]))
      const prodMap = new Map(products.map((p) => [String(p._id), p]))

      return orders.map((o) => {
        const cust = custMap.get(String(o.customerId))
        const firstItem = o.items?.[0]
        const prod = firstItem ? prodMap.get(String(firstItem.productId)) : null
        const totalQty = (o.items || []).reduce((acc, it) => acc + (it.quantity || 0), 0)

        return {
          id: o.orderNumber,
          customerId: cust?.customerCode || String(o.customerId),
          customerName: cust?.fullName || 'Unknown Customer',
          productId: prod?.productCode || (firstItem ? String(firstItem.productId) : ''),
          productName: firstItem?.productName || prod?.name || 'Order Items',
          category: prod ? catMap.get(String(prod.categoryId)) || 'General' : 'General',
          quantity: totalQty,
          total: Number(o.totalAmount),
          status: o.status,
          date: new Date(o.orderedAt).toISOString().slice(0, 10),
        }
      })
    },

    async getOrderById(id, businessId) {
      const orders = await this.getOrders(businessId)
      return orders.find((o) => o.id === id) ?? null
    },

    async getCustomers(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()

      const [customers, categories, ordersAgg] = await Promise.all([
        db.collection('customers').find({ businessId: bizId }).toArray(),
        db.collection('categories').find({ businessId: bizId }).toArray(),
        db
          .collection('orders')
          .aggregate([
            { $match: { businessId: bizId, status: { $nin: ['Cancelled', 'Refunded'] } } },
            {
              $group: {
                _id: '$customerId',
                ordersCount: { $sum: 1 },
                totalSpent: { $sum: { $subtract: ['$totalAmount', '$refundedAmount'] } },
              },
            },
          ])
          .toArray(),
      ])

      const catMap = new Map(categories.map((c) => [String(c._id), c.name]))
      const ordMap = new Map(ordersAgg.map((o) => [String(o._id), o]))

      return customers.map((c) => {
        const stats = ordMap.get(String(c._id)) || { ordersCount: 0, totalSpent: 0 }
        const totalSpent = Number(stats.totalSpent ?? 0)
        const ordersCount = stats.ordersCount ?? 0
        return {
          id: c.customerCode,
          name: c.fullName,
          email: c.email,
          location: c.location ?? '',
          segment: c.segment,
          ordersCount,
          totalSpent,
          avgOrderValue: ordersCount > 0 ? Number((totalSpent / ordersCount).toFixed(2)) : 0,
          lastOrderDate: c.lastOrderAt ? new Date(c.lastOrderAt).toISOString().slice(0, 10) : null,
          preferredCategory: c.preferredCategoryId
            ? catMap.get(String(c.preferredCategoryId)) || 'General'
            : 'General',
        }
      })
    },

    async getCustomerById(id, businessId) {
      const customers = await this.getCustomers(businessId)
      return customers.find((c) => c.id === id) ?? null
    },

    async getCustomerOverview(businessId) {
      const customers = await this.getCustomers(businessId)
      const totalCustomers = customers.length
      const repeatCustomers = customers.filter((c) => c.ordersCount >= 2).length
      const totalSpend = customers.reduce((acc, c) => acc + c.totalSpent, 0)
      const churnRiskCount = customers.filter((c) => c.segment === 'At-Risk').length

      return {
        totalCustomers,
        repeatCustomers,
        repeatRate: totalCustomers > 0 ? Number(((repeatCustomers / totalCustomers) * 100).toFixed(1)) : 0,
        avgCustomerLtv: totalCustomers > 0 ? Math.round(totalSpend / totalCustomers) : 0,
        churnRiskCount,
      }
    },

    async getCustomerSegments(businessId) {
      const customers = await this.getCustomers(businessId)
      const totalRevenue = customers.reduce((acc, c) => acc + c.totalSpent, 0)
      const palette = {
        'VIP Champions': '#2563EB',
        'Loyal Repeat': '#16A34A',
        'Growth Potential': '#F59E0B',
        'At-Risk': '#DC2626',
      }

      return Object.keys(palette).map((segment) => {
        const group = customers.filter((c) => c.segment === segment)
        const segSpend = group.reduce((acc, c) => acc + c.totalSpent, 0)
        return {
          segment,
          customers: group.length,
          revenueShare: totalRevenue > 0 ? Math.round((segSpend / totalRevenue) * 100) : 0,
          avgSpend: group.length > 0 ? Math.round(segSpend / group.length) : 0,
          color: palette[segment],
        }
      })
    },

    async getPurchasePatterns(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()
      const orders = await db
        .collection('orders')
        .find({ businessId: bizId, status: { $nin: ['Cancelled', 'Refunded'] } })
        .sort({ orderedAt: 1 })
        .toArray()

      const seenCustomers = new Set()
      const byMonth = new Map()
      for (const ord of orders) {
        const m = MONTH_NAMES[new Date(ord.orderedAt).getUTCMonth()]
        if (!byMonth.has(m)) {
          byMonth.set(m, { month: m, newCustomers: 0, repeatOrders: 0 })
        }
        const entry = byMonth.get(m)
        const cid = String(ord.customerId)
        if (seenCustomers.has(cid)) {
          entry.repeatOrders += 1
        } else {
          seenCustomers.add(cid)
          entry.newCustomers += 1
        }
      }
      return Array.from(byMonth.values())
    },

    async getMonthlyPerformance(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()

      const [sales, expenses, orders] = await Promise.all([
        db.collection('sales_records').find({ businessId: bizId }).toArray(),
        db.collection('expenses').find({ businessId: bizId }).toArray(),
        db
          .collection('orders')
          .find({ businessId: bizId, status: { $nin: ['Cancelled', 'Refunded'] } })
          .toArray(),
      ])

      const map = new Map()
      const ensureMonth = (idx) => {
        const m = MONTH_NAMES[idx]
        if (!map.has(idx)) {
          map.set(idx, { month: m, revenue: 0, cogs: 0, opex: 0, orders: 0 })
        }
        return map.get(idx)
      }

      for (const s of sales) {
        const row = ensureMonth(new Date(s.recordedAt).getUTCMonth())
        row.revenue += Number(s.grossRevenue ?? 0)
        row.cogs += Number(s.cogsAmount ?? 0)
      }
      for (const e of expenses) {
        const row = ensureMonth(new Date(e.incurredAt).getUTCMonth())
        row.opex += Number(e.amount ?? 0)
      }
      for (const o of orders) {
        const row = ensureMonth(new Date(o.orderedAt).getUTCMonth())
        row.orders += 1
      }

      return Array.from(map.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, row]) => {
          const totalExp = row.cogs + row.opex
          return {
            month: row.month,
            revenue: Number(row.revenue.toFixed(2)),
            expenses: Number(totalExp.toFixed(2)),
            profit: Number((row.revenue - totalExp).toFixed(2)),
            orders: row.orders,
          }
        })
    },

    async getCategoryPerformance(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()

      const [categories, salesAgg] = await Promise.all([
        db.collection('categories').find({ businessId: bizId }).toArray(),
        db
          .collection('sales_records')
          .aggregate([
            { $match: { businessId: bizId } },
            {
              $group: {
                _id: '$categoryId',
                revenue: { $sum: '$grossRevenue' },
                profit: { $sum: '$grossProfit' },
                orders: { $addToSet: '$orderId' },
              },
            },
          ])
          .toArray(),
      ])

      const catMap = new Map(categories.map((c) => [String(c._id), c]))
      return salesAgg.map((row) => {
        const cat = catMap.get(String(row._id))
        const rev = Number(row.revenue ?? 0)
        const profit = Number(row.profit ?? 0)
        return {
          category: cat?.name || 'Uncategorized',
          revenue: Number(rev.toFixed(2)),
          orders: row.orders?.length ?? 0,
          margin: rev > 0 ? Number(((profit / rev) * 100).toFixed(1)) : 0,
          color: cat?.colorHex || '#2563EB',
        }
      })
    },

    async getExpenseCategories(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()

      const [categories, expensesAgg] = await Promise.all([
        db.collection('expense_categories').find({ businessId: bizId }).toArray(),
        db
          .collection('expenses')
          .aggregate([
            { $match: { businessId: bizId } },
            { $group: { _id: '$expenseCategoryId', amount: { $sum: '$amount' } } },
          ])
          .toArray(),
      ])

      const amtMap = new Map(expensesAgg.map((e) => [String(e._id), Number(e.amount ?? 0)]))
      const total = categories.reduce((acc, c) => acc + (amtMap.get(String(c._id)) || 0), 0)

      return categories.map((c) => {
        const amount = amtMap.get(String(c._id)) || 0
        return {
          name: c.name,
          amount,
          share: total > 0 ? Number(((amount / total) * 100).toFixed(1)) : 0,
          color: c.colorHex || '#64748B',
        }
      })
    },

    async getBusinessKpis(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()

      const [salesAgg, opexAgg, ordersCount] = await Promise.all([
        db
          .collection('sales_records')
          .aggregate([
            { $match: { businessId: bizId } },
            {
              $group: {
                _id: null,
                revenue: { $sum: '$grossRevenue' },
                cogs: { $sum: '$cogsAmount' },
              },
            },
          ])
          .toArray(),
        db
          .collection('expenses')
          .aggregate([
            { $match: { businessId: bizId } },
            {
              $lookup: {
                from: 'expense_categories',
                localField: 'expenseCategoryId',
                foreignField: '_id',
                as: 'cat',
              },
            },
            { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
            { $match: { 'cat.expenseType': { $ne: 'cogs' } } },
            { $group: { _id: null, opex: { $sum: '$amount' } } },
          ])
          .toArray(),
        db
          .collection('orders')
          .countDocuments({ businessId: bizId, status: { $nin: ['Cancelled', 'Refunded'] } }),
      ])

      const totalRevenue = Number(salesAgg[0]?.revenue ?? 0)
      const cogs = Number(salesAgg[0]?.cogs ?? 0)
      const operatingCosts = Number(opexAgg[0]?.opex ?? 0)
      const totalExpenses = cogs + operatingCosts
      const netProfit = totalRevenue - totalExpenses

      return {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        revenueGrowth: 0,
        totalOrders: ordersCount,
        ordersGrowth: 0,
        netProfit: Number(netProfit.toFixed(2)),
        profitGrowth: 0,
        profitMargin: totalRevenue > 0 ? Number(((netProfit / totalRevenue) * 100).toFixed(1)) : 0,
        averageOrderValue: ordersCount > 0 ? Number((totalRevenue / ordersCount).toFixed(2)) : 0,
        aovGrowth: 0,
        totalExpenses: Number(totalExpenses.toFixed(2)),
        operatingCosts: Number(operatingCosts.toFixed(2)),
      }
    },

    async getAgents() {
      const db = await getDatabase()
      const agents = await db.collection('agents').find({}).toArray()
      return agents.map((a) => ({
        id: a.agentKey,
        name: a.name,
        role: a.role,
        responsibility: a.responsibility,
        description: a.description,
        status: a.status,
        lastActivity: a.updatedAt ? `Updated ${new Date(a.updatedAt).toISOString()}` : 'Idle',
        tasksCompleted: 0,
        avgResponseTime: 'N/A',
        collaboratesWith: [],
        accentColor: a.accentColor || '#2563EB',
      }))
    },

    async getAgentWorkflow() {
      return AGENT_WORKFLOW_STEPS
    },

    async getRecommendations(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()
      const docs = await db
        .collection('recommendations')
        .find({ businessId: bizId })
        .sort({ createdAt: -1 })
        .toArray()

      return docs.map((r) => ({
        id: r.recommendationCode,
        title: r.title,
        description: r.problemIdentified,
        category: r.category,
        priority: r.priority,
        status: r.status,
        sourceAgents: (r.collaboratingAgents || []).map((a) => a.name),
        collaboratingAgents: r.collaboratingAgents || [],
        problemIdentified: r.problemIdentified,
        supportingEvidence: r.supportingData || [],
        supportingData: r.supportingData || [],
        suggestedAction: r.suggestedAction,
        suggestedNextSteps: r.suggestedAction,
        expectedImpact: r.expectedImpact,
        expectedBusinessImpact: r.expectedImpact,
        confidence: Number(r.confidenceScore),
        uncertaintyNote: r.uncertaintyNote ?? '',
        businessId: String(r.businessId),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }))
    },

    async createRecommendation(businessId, input) {
      const bizId = requireBusinessId(businessId)
      assertRecommendationInput(input)
      const db = await getDatabase()
      const recommendationCode = input.recommendationCode.trim()

      const existing = await db.collection('recommendations').findOne({
        businessId: bizId,
        recommendationCode,
      })
      if (existing) {
        throw new AppError(
          `Duplicate recommendation code "${recommendationCode}" for this business.`,
          409,
          'DUPLICATE_RECOMMENDATION',
        )
      }

      const now = new Date()
      const doc = {
        businessId: bizId,
        recommendationCode,
        queryId: input.queryId ? toObjectId(input.queryId, 'queryId') : null,
        title: input.title.trim(),
        category: input.category.trim(),
        priority: input.priority,
        status: 'Pending Review',
        problemIdentified: input.problemIdentified.trim(),
        supportingData: input.supportingData.map((item) => item.trim()),
        suggestedAction: input.suggestedAction.trim(),
        expectedImpact: input.expectedImpact.trim(),
        confidenceScore: new Int32(input.confidenceScore),
        uncertaintyNote: input.uncertaintyNote ?? null,
        collaboratingAgents: input.collaboratingAgents.map((agent) => ({
          agentId: null,
          agentKey: agent.agentKey,
          name: agent.name,
        })),
        createdAt: now,
        updatedAt: now,
      }

      try {
        const ins = await db.collection('recommendations').insertOne(doc)
        return { _id: ins.insertedId, ...doc }
      } catch (err) {
        if (err?.code === 11000) {
          throw new AppError(
            `Duplicate recommendation code "${recommendationCode}" for this business.`,
            409,
            'DUPLICATE_RECOMMENDATION',
          )
        }
        throw err
      }
    },

    async getReports(businessId) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()
      const docs = await db
        .collection('reports')
        .find({ businessId: bizId })
        .sort({ generatedAt: -1 })
        .toArray()

      return docs.map((r) => ({
        id: r.reportCode,
        title: r.title,
        category: r.category,
        period: r.periodLabel,
        generatedBy: 'SmartBiz AI',
        lastUpdated: new Date(r.generatedAt).toISOString().slice(0, 10),
        summary: r.summary,
        metrics: r.metricsSnapshot || [],
      }))
    },

    // -------------------------------------------------------------------------
    // Transactional Write & Validation Methods (Module 4)
    // -------------------------------------------------------------------------
    async applyInventoryMovement(
      businessId,
      {
        inventoryId,
        movementType,
        availableDelta = 0,
        reservedDelta = 0,
        idempotencyKey = null,
        referenceType = null,
        referenceId = null,
        notes = null,
        createdByUserId = null,
      },
    ) {
      const bizId = requireBusinessId(businessId)
      const invObjId = toObjectId(inventoryId, 'inventoryId')

      if (availableDelta === 0 && reservedDelta === 0 && movementType !== 'opening_balance') {
        throw new AppError('Inventory movement delta cannot be zero.', 400, 'INVALID_MOVEMENT')
      }

      return runTx(async (session, db) => {
        const invCol = db.collection('inventory')
        const movCol = db.collection('inventory_movements')

        if (idempotencyKey) {
          const existing = await movCol.findOne(
            { businessId: bizId, idempotencyKey },
            { session },
          )
          if (existing) {
            throw new AppError(
              `Duplicate inventory movement idempotencyKey: ${idempotencyKey}`,
              409,
              'DUPLICATE_IDEMPOTENCY_KEY',
            )
          }
        }

        const inv = await invCol.findOne(
          { _id: invObjId, businessId: bizId },
          { session },
        )
        if (!inv) {
          throw new AppError('Inventory record not found for this business.', 404, 'INVENTORY_NOT_FOUND')
        }

        const newAvail = inv.quantityAvailable + availableDelta
        const newRes = inv.quantityReserved + reservedDelta
        if (newAvail < 0 || newRes < 0) {
          throw new AppError(
            `Insufficient inventory balance (available=${newAvail}, reserved=${newRes}).`,
            400,
            'INSUFFICIENT_INVENTORY',
          )
        }

        const now = new Date()
        await invCol.updateOne(
          { _id: invObjId, businessId: bizId },
          {
            $set: {
              quantityAvailable: newAvail,
              quantityReserved: newRes,
              updatedAt: now,
              ...(movementType === 'opening_balance' || movementType === 'inbound'
                ? { lastRestockedAt: now }
                : {}),
            },
          },
          { session },
        )

        const movDoc = {
          businessId: bizId,
          inventoryId: invObjId,
          movementType,
          idempotencyKey,
          availableDelta,
          reservedDelta,
          availableBalanceAfter: newAvail,
          reservedBalanceAfter: newRes,
          referenceType,
          referenceId: referenceId ? toObjectId(referenceId, 'referenceId') : null,
          notes,
          createdByUserId: createdByUserId ? toObjectId(createdByUserId, 'createdByUserId') : null,
          createdAt: now,
        }

        const ins = await movCol.insertOne(movDoc, { session })
        return { _id: ins.insertedId, ...movDoc }
      })
    },

    async processItemRefund(
      businessId,
      {
        orderId,
        orderItemId,
        merchandiseRefund,
        taxRefund = 0,
        shippingRefund = 0,
        returnedQty = 0,
        inventoryId = null,
        idempotencyKey,
        refundReference = null,
        createdByUserId = null,
      },
    ) {
      const bizId = requireBusinessId(businessId)
      const ordObjId = toObjectId(orderId, 'orderId')
      const itemObjId = toObjectId(orderItemId, 'orderItemId')

      if (!idempotencyKey) {
        throw new AppError('idempotencyKey is required for refund processing.', 400, 'IDEMPOTENCY_REQUIRED')
      }
      if (merchandiseRefund < 0 || taxRefund < 0 || shippingRefund < 0 || returnedQty < 0) {
        throw new AppError('Refund amounts and returned quantity must be non-negative.', 400, 'INVALID_REFUND')
      }

      return runTx(async (session, db) => {
        const ordersCol = db.collection('orders')
        const salesCol = db.collection('sales_records')
        const productsCol = db.collection('products')
        const invCol = db.collection('inventory')
        const movCol = db.collection('inventory_movements')

        const dupSale = await salesCol.findOne(
          { businessId: bizId, idempotencyKey },
          { session },
        )
        if (dupSale) {
          throw new AppError(
            `Duplicate refund idempotencyKey: ${idempotencyKey}`,
            409,
            'DUPLICATE_REFUND',
          )
        }

        const order = await ordersCol.findOne({ _id: ordObjId, businessId: bizId }, { session })
        if (!order) {
          throw new AppError('Order not found for this business.', 404, 'ORDER_NOT_FOUND')
        }

        const item = (order.items || []).find(
          (it) => String(it.orderItemId) === String(itemObjId),
        )
        if (!item) {
          throw new AppError('Order item not found on this order.', 404, 'ORDER_ITEM_NOT_FOUND')
        }

        const prevRefunds = await salesCol
          .find({ businessId: bizId, orderItemId: itemObjId, recordType: 'refund' }, { session })
          .toArray()

        const prevMerchRefund = prevRefunds.reduce((acc, r) => acc + Math.abs(r.grossRevenue), 0)
        const prevRetQty = prevRefunds.reduce((acc, r) => acc + Math.abs(r.quantity), 0)
        const maxRefundable = Number(item.lineTotal) - Number(item.discountAllocated || 0)

        if (prevMerchRefund + merchandiseRefund > maxRefundable + 1e-6) {
          throw new AppError(
            'Cumulative merchandise refunds exceed refundable item amount.',
            400,
            'OVER_REFUND_ERROR',
          )
        }
        if (prevRetQty + returnedQty > item.quantity) {
          throw new AppError(
            'Cumulative returned quantity exceeds sold item quantity.',
            400,
            'EXCESS_RETURN_QUANTITY',
          )
        }
        if (order.refundedTaxAmount + taxRefund > order.taxAmount + 1e-6) {
          throw new AppError('Refunded tax exceeds original order tax.', 400, 'OVER_TAX_REFUND')
        }
        if (order.refundedShippingAmount + shippingRefund > order.shippingAmount + 1e-6) {
          throw new AppError(
            'Refunded shipping exceeds original order shipping.',
            400,
            'OVER_SHIPPING_REFUND',
          )
        }

        const product = await productsCol.findOne(
          { _id: item.productId, businessId: bizId },
          { session },
        )
        if (!product) {
          throw new AppError('Referenced product not found.', 404, 'PRODUCT_NOT_FOUND')
        }

        const now = new Date()
        const safeReturnedQty = returnedQty === 0 ? 0 : -Math.trunc(returnedQty)
        const cogsRev = safeReturnedQty === 0 ? 0 : safeReturnedQty * Number(item.unitCost)
        const refundSaleDoc = {
          businessId: bizId,
          orderId: ordObjId,
          orderItemId: itemObjId,
          productId: item.productId,
          categoryId: product.categoryId,
          customerId: order.customerId,
          recordType: 'refund',
          idempotencyKey,
          refundReference,
          quantity: safeReturnedQty,
          unitPriceSnapshot: Number(item.unitPrice),
          unitCostSnapshot: Number(item.unitCost),
          grossRevenue: merchandiseRefund === 0 ? 0 : -merchandiseRefund,
          cogsAmount: cogsRev,
          grossProfit: (merchandiseRefund === 0 ? 0 : -merchandiseRefund) - cogsRev,
          recordedAt: now,
          createdAt: now,
        }
        await salesCol.insertOne(refundSaleDoc, { session })

        // Only physical returns (returnedQty > 0) modify inventory
        if (returnedQty > 0) {
          if (!inventoryId) {
            throw new AppError('inventoryId is required when returnedQty > 0.', 400, 'INVENTORY_REQUIRED')
          }
          const invObjId = toObjectId(inventoryId, 'inventoryId')
          const retKey = `return:${idempotencyKey}`
          const dupMov = await movCol.findOne(
            { businessId: bizId, idempotencyKey: retKey },
            { session },
          )
          if (dupMov) {
            throw new AppError('Duplicate physical return movement.', 409, 'DUPLICATE_RETURN')
          }

          const inv = await invCol.findOne({ _id: invObjId, businessId: bizId }, { session })
          if (!inv) {
            throw new AppError('Inventory record not found.', 404, 'INVENTORY_NOT_FOUND')
          }
          const newAvail = inv.quantityAvailable + returnedQty
          await invCol.updateOne(
            { _id: invObjId, businessId: bizId },
            { $set: { quantityAvailable: newAvail, updatedAt: now } },
            { session },
          )
          await movCol.insertOne(
            {
              businessId: bizId,
              inventoryId: invObjId,
              movementType: 'return',
              idempotencyKey: retKey,
              availableDelta: returnedQty,
              reservedDelta: 0,
              availableBalanceAfter: newAvail,
              reservedBalanceAfter: inv.quantityReserved,
              referenceType: 'return',
              referenceId: ordObjId,
              notes: `Physical return accepted for order ${order.orderNumber}`,
              createdByUserId: createdByUserId ? toObjectId(createdByUserId, 'createdByUserId') : null,
              createdAt: now,
            },
            { session },
          )
        }

        const newRefunded =
          Number(order.refundedAmount) + merchandiseRefund + taxRefund + shippingRefund
        if (newRefunded > Number(order.totalAmount) + 1e-6) {
          throw new AppError('Total refunded amount exceeds order total.', 400, 'OVER_REFUND_ERROR')
        }

        const nextStatus =
          Math.abs(newRefunded - Number(order.totalAmount)) < 1e-6
            ? 'Refunded'
            : 'Partially Refunded'

        await ordersCol.updateOne(
          { _id: ordObjId, businessId: bizId },
          {
            $set: {
              refundedAmount: Number(newRefunded.toFixed(2)),
              refundedTaxAmount: Number((Number(order.refundedTaxAmount) + taxRefund).toFixed(2)),
              refundedShippingAmount: Number(
                (Number(order.refundedShippingAmount) + shippingRefund).toFixed(2),
              ),
              status: nextStatus,
              updatedAt: now,
            },
          },
          { session },
        )

        return ordersCol.findOne({ _id: ordObjId, businessId: bizId }, { session })
      })
    },

    async verifyOrderFinancialReconciliation(businessId, orderId) {
      const bizId = requireBusinessId(businessId)
      const ordObjId = toObjectId(orderId, 'orderId')
      const db = await getDatabase()

      const order = await db.collection('orders').findOne({ _id: ordObjId, businessId: bizId })
      if (!order) {
        throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND')
      }

      const itemsSubtotal = (order.items || []).reduce((acc, i) => acc + Number(i.lineTotal), 0)
      const itemsDiscount = (order.items || []).reduce(
        (acc, i) => acc + Number(i.discountAllocated || 0),
        0,
      )
      const expectedTotal =
        Number(order.subtotalAmount) -
        Number(order.discountAmount) +
        Number(order.shippingAmount) +
        Number(order.taxAmount)

      const refundRows = await db
        .collection('sales_records')
        .find({ businessId: bizId, orderId: ordObjId, recordType: 'refund' })
        .toArray()
      const merchRefunds = refundRows.reduce((acc, r) => acc + Math.abs(Number(r.grossRevenue)), 0)
      const expectedRefunded =
        merchRefunds + Number(order.refundedTaxAmount) + Number(order.refundedShippingAmount)

      return (
        Math.abs(Number(order.subtotalAmount) - itemsSubtotal) < 1e-6 &&
        Math.abs(Number(order.discountAmount) - itemsDiscount) < 1e-6 &&
        Math.abs(Number(order.totalAmount) - expectedTotal) < 1e-6 &&
        Math.abs(Number(order.refundedAmount) - expectedRefunded) < 1e-6
      )
    },

    async createApprovalRequest(
      businessId,
      { queryId, taskId, requestedByAgentId, actionType, actionSummary, proposedPayload },
    ) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()
      const now = new Date()

      const doc = {
        businessId: bizId,
        queryId: toObjectId(queryId, 'queryId'),
        taskId: toObjectId(taskId, 'taskId'),
        requestedByAgentId: toObjectId(requestedByAgentId, 'requestedByAgentId'),
        actionType,
        actionSummary,
        proposedPayload,
        status: 'pending',
        reviewedByUserId: null,
        reviewedAt: null,
        createdAt: now,
      }

      const ins = await db.collection('agent_approval_requests').insertOne(doc)
      return { _id: ins.insertedId, ...doc }
    },

    async getApprovalRequest(businessId, approvalId) {
      const bizId = requireBusinessId(businessId)
      const appObjId = toObjectId(approvalId, 'approvalId')
      const db = await getDatabase()
      return db.collection('agent_approval_requests').findOne({
        _id: appObjId,
        businessId: bizId,
      })
    },

    async listApprovalRequests(businessId, { status } = {}) {
      const bizId = requireBusinessId(businessId)
      const db = await getDatabase()
      const filter = { businessId: bizId }
      if (status) filter.status = status
      return db.collection('agent_approval_requests').find(filter).sort({ createdAt: -1 }).toArray()
    },

    async reviewApprovalRequest(businessId, { approvalId, decision, reviewedByUserId, reviewerRole }) {
      const bizId = requireBusinessId(businessId)
      const appObjId = toObjectId(approvalId, 'approvalId')
      const reviewerObjId = toObjectId(reviewedByUserId, 'reviewedByUserId')

      if (!['approved', 'rejected'].includes(decision)) {
        throw new AppError('Decision must be approved or rejected.', 400, 'INVALID_DECISION')
      }
      if (!['owner', 'admin'].includes(reviewerRole)) {
        throw new AppError(
          'Only an authenticated owner or admin can review approval requests.',
          403,
          'FORBIDDEN',
        )
      }

      return runTx(async (session, db) => {
        const approvalsCol = db.collection('agent_approval_requests')
        const logsCol = db.collection('agent_execution_logs')

        const existing = await approvalsCol.findOne(
          { _id: appObjId, businessId: bizId },
          { session },
        )
        if (!existing) {
          throw new AppError('Approval request not found.', 404, 'APPROVAL_NOT_FOUND')
        }
        if (existing.status !== 'pending') {
          throw new AppError(
            `Approval request is already ${existing.status}.`,
            409,
            'APPROVAL_ALREADY_REVIEWED',
          )
        }
        if (existing.requestedByAgentId?.equals?.(reviewerObjId)) {
          throw new AppError(
            'Agents cannot approve their own recommendations.',
            403,
            'AGENT_SELF_APPROVAL',
          )
        }

        const now = new Date()
        await approvalsCol.updateOne(
          { _id: appObjId, businessId: bizId },
          {
            $set: {
              status: decision,
              reviewedByUserId: reviewerObjId,
              reviewedAt: now,
            },
          },
          { session },
        )

        await logsCol.insertOne(
          {
            businessId: bizId,
            taskId: existing.taskId,
            agentId: existing.requestedByAgentId,
            logType: 'handoff',
            toolName: 'human_approval_review',
            toolInput: { approvalId: String(appObjId), decision },
            toolOutput: { reviewedByUserId: String(reviewerObjId) },
            message: `Human reviewer (${reviewerRole}) marked action '${existing.actionType}' as ${decision}.`,
            createdAt: now,
          },
          { session },
        )

        return approvalsCol.findOne({ _id: appObjId, businessId: bizId }, { session })
      })
    },
  }
}

export const mongoBusinessRepository = createMongoBusinessRepository()
