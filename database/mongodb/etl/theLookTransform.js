import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { ObjectId } = require('../../../server/node_modules/mongodb')

// Fictional, programmatically generated theLook eCommerce -> SmartBiz AI 19-collection ETL transformer.
// Preserves original source IDs (sourceProductId, sourceOrderId, sourceUserId, etc.) for traceability.

const CATEGORY_PALETTE = ['#2563EB', '#16A34A', '#7C3AED', '#F59E0B', '#0891B2', '#DB2777', '#0D9488']

const ORDER_STATUS_MAP = {
  Complete: 'Delivered',
  Shipped: 'Shipped',
  Processing: 'Processing',
  Cancelled: 'Cancelled',
  Returned: 'Refunded',
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'uncategorized'
}

function parseValidDate(raw) {
  if (!raw) return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

export function generateSyntheticExpenses({ businessId, monthlyRevenueMap, now }) {
  // Synthetic OpEx assumptions (clearly labelled SYNTH-OPEX-*, kept separate from COGS):
  // - Marketing & Paid Acquisition: ~10.0% of monthly gross revenue
  // - Shipping & Fulfillment:       ~7.5% of monthly gross revenue
  // - Operations & Payroll:         fixed $1,400/month
  // - Platform & SaaS Tools:        fixed $1,150/month
  const categorySpecs = [
    { name: 'Marketing & Paid Acquisition', expenseType: 'marketing', colorHex: '#7C3AED' },
    { name: 'Shipping & Fulfillment', expenseType: 'fulfillment', colorHex: '#F59E0B' },
    { name: 'Operations & Payroll', expenseType: 'operations', colorHex: '#16A34A' },
    { name: 'Platform & SaaS Tools', expenseType: 'platform', colorHex: '#64748B' },
  ]

  const expenseCategories = categorySpecs.map((spec) => ({
    _id: new ObjectId(),
    businessId,
    name: spec.name,
    expenseType: spec.expenseType,
    colorHex: spec.colorHex,
    createdAt: now,
  }))

  const catByType = new Map(expenseCategories.map((c) => [c.expenseType, c._id]))
  const expenses = []

  const sortedMonths = Array.from(monthlyRevenueMap.keys()).sort()
  for (const monthKey of sortedMonths) {
    const rev = monthlyRevenueMap.get(monthKey) || 0
    const [year, month] = monthKey.split('-').map(Number)
    const incurredAt = new Date(Date.UTC(year, month - 1, 28))

    const rows = [
      {
        expenseType: 'marketing',
        amount: round2(Math.max(250, rev * 0.1)),
        description: `[Synthetic] Paid search & social acquisition (${monthKey})`,
        vendorName: 'Synthetic Ad Network',
        referenceCode: `SYNTH-OPEX-MKT-${monthKey}`,
      },
      {
        expenseType: 'fulfillment',
        amount: round2(Math.max(180, rev * 0.075)),
        description: `[Synthetic] Carrier parcel & fulfillment fees (${monthKey})`,
        vendorName: 'Synthetic Logistics Partner',
        referenceCode: `SYNTH-OPEX-SHP-${monthKey}`,
      },
      {
        expenseType: 'operations',
        amount: 1400,
        description: `[Synthetic] Warehouse & operations staffing (${monthKey})`,
        vendorName: 'Synthetic Payroll',
        referenceCode: `SYNTH-OPEX-OPS-${monthKey}`,
      },
      {
        expenseType: 'platform',
        amount: 1150,
        description: `[Synthetic] Storefront, analytics & cloud tools (${monthKey})`,
        vendorName: 'Synthetic SaaS Stack',
        referenceCode: `SYNTH-OPEX-PLT-${monthKey}`,
      },
    ]

    for (const r of rows) {
      expenses.push({
        _id: new ObjectId(),
        businessId,
        expenseCategoryId: catByType.get(r.expenseType),
        description: r.description,
        amount: r.amount,
        incurredAt,
        vendorName: r.vendorName,
        referenceCode: r.referenceCode,
        isSynthetic: true,
        createdByUserId: null,
        createdAt: now,
        updatedAt: now,
      })
    }
  }

  return { expenseCategories, expenses }
}

export function transformAndValidateTheLook(raw, options = {}) {
  const {
    businessId = new ObjectId(),
    businessName = 'theLook Demo Workspace (Fictional Dataset)',
    startDate = '2024-01-01T00:00:00Z',
    endDate = '2024-12-31T23:59:59Z',
    maxOrders = 5000,
    maxSkus = 300,
  } = options

  const now = new Date()
  const windowStart = new Date(startDate)
  const windowEnd = new Date(endDate)

  const validationErrors = []
  const skippedCounts = {
    products: 0,
    customers: 0,
    orders: 0,
    orderItems: 0,
    inventoryItems: 0,
  }
  const duplicatesDetected = {
    productSkus: 0,
    customerEmails: 0,
    orderIds: 0,
  }

  // 1. Business
  const businesses = [
    {
      _id: businessId,
      name: businessName,
      industry: 'Apparel & E-Commerce (theLook Fictional Dataset)',
      reportingCurrency: 'USD',
      timezone: 'UTC',
      createdAt: now,
      updatedAt: now,
    },
  ]

  // 2. Warehouses (distribution_centers)
  const warehouses = []
  const warehouseBySourceId = new Map()
  ;(raw.distributionCenters || []).forEach((dc, idx) => {
    if (!dc.id || !dc.name) return
    const doc = {
      _id: new ObjectId(),
      businessId,
      warehouseCode: `WH-${dc.id}`,
      sourceDistributionCenterId: String(dc.id),
      name: dc.name,
      location: dc.latitude && dc.longitude ? `${dc.latitude}, ${dc.longitude}` : null,
      isDefault: idx === 0,
      createdAt: now,
    }
    warehouses.push(doc)
    warehouseBySourceId.set(String(dc.id), doc)
  })
  if (warehouses.length === 0) {
    const fallbackWh = {
      _id: new ObjectId(),
      businessId,
      warehouseCode: 'WH-1',
      sourceDistributionCenterId: '1',
      name: 'Primary Distribution Center',
      location: null,
      isDefault: true,
      createdAt: now,
    }
    warehouses.push(fallbackWh)
    warehouseBySourceId.set('1', fallbackWh)
  }

  // 3. Filter orders to approved 12-month window & maxOrders cap
  const validOrdersRaw = []
  const seenOrderIds = new Set()
  for (const ord of raw.orders || []) {
    if (!ord.order_id || !ord.user_id) {
      skippedCounts.orders += 1
      validationErrors.push({ entity: 'orders', sourceId: ord.order_id || 'missing', reason: 'Missing order_id or user_id' })
      continue
    }
    if (seenOrderIds.has(String(ord.order_id))) {
      duplicatesDetected.orderIds += 1
      skippedCounts.orders += 1
      continue
    }
    const createdAt = parseValidDate(ord.created_at)
    if (!createdAt) {
      skippedCounts.orders += 1
      validationErrors.push({ entity: 'orders', sourceId: ord.order_id, reason: 'Invalid created_at date' })
      continue
    }
    if (createdAt < windowStart || createdAt > windowEnd) {
      continue
    }
    if (!ORDER_STATUS_MAP[ord.status]) {
      skippedCounts.orders += 1
      validationErrors.push({ entity: 'orders', sourceId: ord.order_id, reason: `Unsupported status: ${ord.status}` })
      continue
    }
    seenOrderIds.add(String(ord.order_id))
    validOrdersRaw.push({ ...ord, parsedCreatedAt: createdAt })
    if (validOrdersRaw.length >= maxOrders) break
  }

  const activeOrderIdSet = new Set(validOrdersRaw.map((o) => String(o.order_id)))

  // 4. Identify referenced products & frequencies from valid order_items in active orders
  const rawOrderItemsInWindow = (raw.orderItems || []).filter((it) =>
    activeOrderIdSet.has(String(it.order_id)),
  )
  const productFrequencyMap = new Map()
  for (const it of rawOrderItemsInWindow) {
    const salePrice = round2(it.sale_price)
    if (Number.isNaN(salePrice) || salePrice < 0) continue
    const pid = String(it.product_id)
    productFrequencyMap.set(pid, (productFrequencyMap.get(pid) || 0) + 1)
  }
  const referencedProductIds = new Set(productFrequencyMap.keys())

  // 5. Categories & Products (top maxSkus active SKUs by order frequency, deterministic tie-breaker)
  const eligibleProducts = []
  const seenSkus = new Set()

  for (const prod of raw.products || []) {
    if (!prod.id || !prod.name || !prod.sku) {
      skippedCounts.products += 1
      validationErrors.push({ entity: 'products', sourceId: prod.id || 'missing', reason: 'Missing id, name, or sku' })
      continue
    }
    if (referencedProductIds.size > 0 && !referencedProductIds.has(String(prod.id))) {
      continue
    }
    if (seenSkus.has(prod.sku)) {
      duplicatesDetected.productSkus += 1
      skippedCounts.products += 1
      continue
    }
    const unitPrice = round2(prod.retail_price)
    const unitCost = round2(prod.cost)
    if (Number.isNaN(unitPrice) || Number.isNaN(unitCost) || unitPrice < 0 || unitCost < 0) {
      skippedCounts.products += 1
      validationErrors.push({ entity: 'products', sourceId: prod.id, reason: 'Negative or invalid price/cost' })
      continue
    }

    seenSkus.add(prod.sku)
    eligibleProducts.push({
      prod,
      unitPrice,
      unitCost,
      frequency: productFrequencyMap.get(String(prod.id)) || 0,
    })
  }

  eligibleProducts.sort((a, b) => {
    if (b.frequency !== a.frequency) return b.frequency - a.frequency
    const numA = Number(a.prod.id)
    const numB = Number(b.prod.id)
    if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
      return numA - numB
    }
    return String(a.prod.id).localeCompare(String(b.prod.id))
  })

  const selectedProducts = eligibleProducts.slice(0, maxSkus)

  const categories = []
  const categoryBySlug = new Map()
  const products = []
  const productBySourceId = new Map()
  const productPrimaryWarehouseById = new Map()

  for (const { prod, unitPrice, unitCost } of selectedProducts) {
    const catName = prod.category || 'General'
    const catSlug = slugify(catName)
    let catDoc = categoryBySlug.get(catSlug)
    if (!catDoc) {
      catDoc = {
        _id: new ObjectId(),
        businessId,
        name: catName,
        slug: catSlug,
        colorHex: CATEGORY_PALETTE[categories.length % CATEGORY_PALETTE.length],
        createdAt: now,
      }
      categories.push(catDoc)
      categoryBySlug.set(catSlug, catDoc)
    }

    const prodDoc = {
      _id: new ObjectId(),
      businessId,
      categoryId: catDoc._id,
      sourceProductId: String(prod.id),
      productCode: `PRD-${prod.id}`,
      sku: prod.sku,
      name: prod.name,
      unitPrice,
      unitCost,
      supplierName: prod.brand || null,
      rating: null,
      imageUrl: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    }
    products.push(prodDoc)
    productBySourceId.set(String(prod.id), prodDoc)
    const primaryWh =
      warehouseBySourceId.get(String(prod.distribution_center_id)) || warehouses[0]
    productPrimaryWarehouseById.set(String(prodDoc._id), primaryWh)
  }

  // 6. Match Order Items to selected SKUs & determine surviving complete orders BEFORE customer filtering
  const totalOrderItemsCountByOrderId = new Map()
  const itemsByOrderId = new Map()
  for (const it of rawOrderItemsInWindow) {
    const oid = String(it.order_id)
    totalOrderItemsCountByOrderId.set(oid, (totalOrderItemsCountByOrderId.get(oid) || 0) + 1)

    const prod = productBySourceId.get(String(it.product_id))
    if (!prod) {
      skippedCounts.orderItems += 1
      continue
    }
    const salePrice = round2(it.sale_price)
    if (Number.isNaN(salePrice) || salePrice < 0) {
      skippedCounts.orderItems += 1
      validationErrors.push({ entity: 'order_items', sourceId: it.id || 'missing', reason: 'Invalid sale_price' })
      continue
    }
    const list = itemsByOrderId.get(oid) || []
    list.push({
      sourceOrderItemId: String(it.id),
      orderItemId: new ObjectId(),
      productId: prod._id,
      categoryId: prod.categoryId,
      sku: prod.sku,
      productName: prod.name,
      quantity: 1,
      unitPrice: salePrice,
      unitCost: prod.unitCost,
      discountAllocated: 0,
      lineTotal: salePrice,
      returnedAt: parseValidDate(it.returned_at),
    })
    itemsByOrderId.set(oid, list)
  }

  // Index valid users first so we only retain customers with final surviving complete orders
  const validUserMap = new Map()
  const seenEmails = new Set()
  const ordersWithItemsUserIds = new Set()
  for (const ord of validOrdersRaw) {
    const oid = String(ord.order_id)
    const keptItems = itemsByOrderId.get(oid) || []
    const totalOrderItemsForOrder = totalOrderItemsCountByOrderId.get(oid) || 0
    if (keptItems.length > 0 && keptItems.length === totalOrderItemsForOrder) {
      ordersWithItemsUserIds.add(String(ord.user_id))
    }
  }

  const customers = []
  const customerBySourceId = new Map()
  for (const u of raw.users || []) {
    if (!ordersWithItemsUserIds.has(String(u.id))) continue
    const email = (u.email || '').trim().toLowerCase()
    if (!email || !u.first_name) {
      skippedCounts.customers += 1
      validationErrors.push({ entity: 'customers', sourceId: u.id || 'missing', reason: 'Missing email or name' })
      continue
    }
    if (seenEmails.has(email)) {
      duplicatesDetected.customerEmails += 1
      skippedCounts.customers += 1
      continue
    }
    seenEmails.add(email)
    const custDoc = {
      _id: new ObjectId(),
      businessId,
      sourceUserId: String(u.id),
      customerCode: `CUST-${u.id}`,
      fullName: `${u.first_name} ${u.last_name || ''}`.trim(),
      email,
      location: [u.city, u.state, u.country].filter(Boolean).join(', ') || null,
      segment: 'Growth Potential',
      preferredCategoryId: null,
      firstOrderAt: null,
      lastOrderAt: null,
      createdAt: parseValidDate(u.created_at) || now,
      updatedAt: now,
    }
    customers.push(custDoc)
    customerBySourceId.set(String(u.id), custDoc)
    validUserMap.set(String(u.id), custDoc)
  }

  // 7. Orders (with embedded items[]) & Sales Records

  const orders = []
  const salesRecords = []
  const monthlyRevenueMap = new Map()
  const customerOrderStats = new Map()

  for (const ord of validOrdersRaw) {
    const cust = customerBySourceId.get(String(ord.user_id))
    const oid = String(ord.order_id)
    const keptItems = itemsByOrderId.get(oid) || []
    const totalOrderItemsForOrder = totalOrderItemsCountByOrderId.get(oid) || 0
    if (!cust || keptItems.length === 0 || keptItems.length !== totalOrderItemsForOrder) {
      skippedCounts.orders += 1
      continue
    }
    const rawItems = keptItems

    const mappedStatus = ORDER_STATUS_MAP[ord.status]
    const subtotal = round2(rawItems.reduce((acc, i) => acc + i.lineTotal, 0))
    const isRefunded = mappedStatus === 'Refunded'
    const orderId = new ObjectId()

    const embeddedItems = rawItems.map((it) => ({
      orderItemId: it.orderItemId,
      productId: it.productId,
      sku: it.sku,
      productName: it.productName,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      unitCost: it.unitCost,
      discountAllocated: it.discountAllocated,
      lineTotal: it.lineTotal,
    }))

    const orderDoc = {
      _id: orderId,
      businessId,
      sourceOrderId: String(ord.order_id),
      customerId: cust._id,
      orderNumber: `ORD-${ord.order_id}`,
      status: mappedStatus,
      items: embeddedItems,
      subtotalAmount: subtotal,
      discountAmount: 0,
      shippingAmount: 0,
      taxAmount: 0,
      totalAmount: subtotal,
      refundedAmount: isRefunded ? subtotal : 0,
      refundedTaxAmount: 0,
      refundedShippingAmount: 0,
      orderedAt: ord.parsedCreatedAt,
      fulfilledAt: mappedStatus === 'Delivered' ? ord.parsedCreatedAt : null,
      createdAt: now,
      updatedAt: now,
    }
    orders.push(orderDoc)

    // Update customer order tracking
    const stats = customerOrderStats.get(String(cust._id)) || {
      count: 0,
      first: ord.parsedCreatedAt,
      last: ord.parsedCreatedAt,
    }
    stats.count += 1
    if (ord.parsedCreatedAt < stats.first) stats.first = ord.parsedCreatedAt
    if (ord.parsedCreatedAt > stats.last) stats.last = ord.parsedCreatedAt
    customerOrderStats.set(String(cust._id), stats)

    // Exclude Cancelled orders from sales_records
    if (mappedStatus !== 'Cancelled') {
      const monthKey = ord.parsedCreatedAt.toISOString().slice(0, 7)
      for (const it of rawItems) {
        const saleRev = it.lineTotal
        const cogs = round2(it.quantity * it.unitCost)
        salesRecords.push({
          _id: new ObjectId(),
          businessId,
          orderId,
          orderItemId: it.orderItemId,
          productId: it.productId,
          categoryId: it.categoryId,
          customerId: cust._id,
          recordType: 'sale',
          idempotencyKey: `sale:${it.orderItemId.toString()}`,
          refundReference: null,
          quantity: it.quantity,
          unitPriceSnapshot: it.unitPrice,
          unitCostSnapshot: it.unitCost,
          grossRevenue: saleRev,
          cogsAmount: cogs,
          grossProfit: round2(saleRev - cogs),
          recordedAt: ord.parsedCreatedAt,
          createdAt: now,
        })

        if (isRefunded) {
          salesRecords.push({
            _id: new ObjectId(),
            businessId,
            orderId,
            orderItemId: it.orderItemId,
            productId: it.productId,
            categoryId: it.categoryId,
            customerId: cust._id,
            recordType: 'refund',
            idempotencyKey: `refund:thelook-${ord.order_id}:${it.orderItemId.toString()}`,
            refundReference: `THELOOK-RET-${ord.order_id}`,
            quantity: -it.quantity,
            unitPriceSnapshot: it.unitPrice,
            unitCostSnapshot: it.unitCost,
            grossRevenue: -saleRev,
            cogsAmount: -cogs,
            grossProfit: round2(-saleRev - -cogs),
            recordedAt: it.returnedAt || ord.parsedCreatedAt,
            createdAt: now,
          })
        } else {
          monthlyRevenueMap.set(monthKey, round2((monthlyRevenueMap.get(monthKey) || 0) + saleRev))
        }
      }
    }
  }

  // Segment customers from imported order frequency
  for (const cust of customers) {
    const stats = customerOrderStats.get(String(cust._id))
    if (stats) {
      cust.firstOrderAt = stats.first
      cust.lastOrderAt = stats.last
      cust.segment =
        stats.count >= 4 ? 'VIP Champions' : stats.count >= 2 ? 'Loyal Repeat' : 'Growth Potential'
    }
  }

  // 8. Inventory & Dual-Bucket Opening Balance Ledger (point-in-time as of windowEnd)
  const stockCountMap = new Map()
  const warehousesByProdId = new Map()
  for (const invItem of raw.inventoryItems || []) {
    const prod = productBySourceId.get(String(invItem.product_id))
    if (!prod) continue
    const itemCreatedAt = parseValidDate(invItem.created_at)
    if (!itemCreatedAt || itemCreatedAt > windowEnd) {
      skippedCounts.inventoryItems += 1
      continue
    }
    const itemSoldAt = parseValidDate(invItem.sold_at)
    if (itemSoldAt && itemSoldAt <= windowEnd) {
      continue // sold on or before reporting date (2024-12-31)
    }
    const wh =
      warehouseBySourceId.get(String(invItem.product_distribution_center_id)) ||
      productPrimaryWarehouseById.get(String(prod._id)) ||
      warehouses[0]
    const prodKey = String(prod._id)
    const key = `${prodKey}:${wh._id.toString()}`
    stockCountMap.set(key, (stockCountMap.get(key) || 0) + 1)
    let whMap = warehousesByProdId.get(prodKey)
    if (!whMap) {
      whMap = new Map()
      warehousesByProdId.set(prodKey, whMap)
    }
    whMap.set(String(wh._id), wh)
  }

  const inventory = []
  const inventoryMovements = []
  for (const prod of products) {
    const prodKey = String(prod._id)
    const whMap = warehousesByProdId.get(prodKey)
    const targetWarehouses =
      whMap && whMap.size > 0
        ? Array.from(whMap.values())
        : [productPrimaryWarehouseById.get(prodKey) || warehouses[0]]

    for (const wh of targetWarehouses) {
      const key = `${prodKey}:${wh._id.toString()}`
      const qty = stockCountMap.get(key) ?? 0
      const invId = new ObjectId()

      inventory.push({
        _id: invId,
        businessId,
        productId: prod._id,
        warehouseId: wh._id,
        quantityAvailable: qty,
        quantityReserved: 0,
        reorderLevel: 10,
        reorderQuantity: 25,
        lastRestockedAt: qty > 0 ? now : null,
        updatedAt: now,
      })

      inventoryMovements.push({
        _id: new ObjectId(),
        businessId,
        inventoryId: invId,
        movementType: 'opening_balance',
        idempotencyKey: `opening:thelook:${prod.sourceProductId}:${wh.warehouseCode}`,
        availableDelta: qty,
        reservedDelta: 0,
        availableBalanceAfter: qty,
        reservedBalanceAfter: 0,
        referenceType: 'opening',
        referenceId: null,
        notes: `Opening stock from theLook inventory_items (sourceProductId=${prod.sourceProductId}, warehouse=${wh.warehouseCode})`,
        createdByUserId: null,
        createdAt: now,
      })
    }
  }

  // 9. Synthetic Operating Expenses (clearly labelled SYNTH-OPEX-*, separate from COGS)
  const { expenseCategories, expenses } = generateSyntheticExpenses({
    businessId,
    monthlyRevenueMap,
    now,
  })

  return {
    collections: {
      businesses,
      categories,
      products,
      warehouses,
      inventory,
      inventory_movements: inventoryMovements,
      customers,
      orders,
      sales_records: salesRecords,
      expense_categories: expenseCategories,
      expenses,
    },
    validationErrors,
    skippedCounts,
    duplicatesDetected,
  }
}

export function buildDryRunReport(transformed) {
  const collectionCounts = {}
  let totalDocuments = 0
  let estimatedBytes = 0

  for (const [name, docs] of Object.entries(transformed.collections)) {
    collectionCounts[name] = docs.length
    totalDocuments += docs.length
    estimatedBytes += Buffer.byteLength(JSON.stringify(docs), 'utf8')
  }

  return {
    mode: 'DRY_RUN_ONLY',
    collectionCounts,
    totalDocuments,
    estimatedStorageKB: Math.round(estimatedBytes / 1024),
    estimatedImportSeconds: Math.max(1, Math.ceil(totalDocuments / 1500)),
    skippedCounts: transformed.skippedCounts,
    duplicatesDetected: transformed.duplicatesDetected,
    validationErrorCount: transformed.validationErrors.length,
    sampleValidationErrors: transformed.validationErrors.slice(0, 10),
    rollbackPlan:
      'Delete all documents matching { businessId } across the 10 tenant collections and { _id: businessId } in businesses.',
  }
}
