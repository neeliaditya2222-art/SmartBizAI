import { ObjectId } from 'mongodb'
import { getDb } from '../config/mongodb.js'
import { sendSuccess, sendError } from '../utils/apiResponse.js'

function toObjectId(id) {
  if (!id) return null
  if (id instanceof ObjectId) return id
  try {
    return new ObjectId(String(id))
  } catch {
    return null
  }
}

export async function uploadBusinessData(req, res) {
  const { type, rows } = req.body || {}
  const allowed = ['products', 'orders', 'customers', 'expenses']
  if (!allowed.includes(type)) {
    return sendError(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Invalid data type. Choose products, orders, customers, or expenses.' })
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return sendError(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Please provide at least one row of data.' })
  }
  if (rows.length > 500) {
    return sendError(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Maximum 500 rows per upload.' })
  }

  const db = await getDb()
  if (!db) {
    return sendError(res, { statusCode: 503, code: 'DATABASE_UNAVAILABLE', message: 'Database connection is not available.' })
  }

  const bizId = toObjectId(req.auth?.businessId || req.user?.businessId || req.businessId)
  if (!bizId) {
    return sendError(res, { statusCode: 401, code: 'UNAUTHORIZED', message: 'Business context is required.' })
  }

  const now = new Date()
  let insertedCount = 0

  if (type === 'products') {
    const productDocs = []
    const inventoryDocs = []
    for (const r of rows) {
      const productId = new ObjectId()
      const price = Number(r.price ?? r.unitPrice ?? 0) || 0
      const cost = Number(r.cost ?? r.unitCost ?? price * 0.6) || 0
      const stock = Number(r.stock ?? r.quantity ?? r.quantityOnHand ?? 0) || 0
      const reorderLevel = Number(r.reorderLevel ?? 10) || 10
      const name = String(r.name || r.productName || 'Untitled Product').trim()
      const sku = String(r.sku || `SKU-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`).trim()
      const categoryName = String(r.category || r.categoryName || 'General').trim()

      productDocs.push({
        _id: productId,
        businessId: bizId,
        name,
        sku,
        categoryName,
        price,
        cost,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })

      inventoryDocs.push({
        _id: new ObjectId(),
        businessId: bizId,
        productId,
        productName: name,
        sku,
        categoryName,
        quantityOnHand: stock,
        reorderLevel,
        status: stock <= 0 ? 'Out of Stock' : stock <= reorderLevel ? 'Low Stock' : 'In Stock',
        updatedAt: now,
      })
    }
    await db.collection('products').insertMany(productDocs, { bypassDocumentValidation: true })
    await db.collection('inventory').insertMany(inventoryDocs, { bypassDocumentValidation: true })
    insertedCount = productDocs.length
  } else if (type === 'orders') {
    const orderDocs = []
    const salesDocs = []
    for (const r of rows) {
      const orderId = new ObjectId()
      const totalAmount = Number(r.total ?? r.totalAmount ?? r.amount ?? r.revenue ?? 0) || 0
      const profit = Number(r.profit ?? totalAmount * 0.3) || 0
      const orderDate = r.date || r.orderDate ? new Date(r.date || r.orderDate) : now
      const validDate = Number.isNaN(orderDate.getTime()) ? now : orderDate
      const status = String(r.status || 'Completed').trim()
      const categoryName = String(r.category || r.categoryName || 'General').trim()
      const customerName = String(r.customer || r.customerName || 'Walk-in Customer').trim()
      const orderNumber = String(r.orderNumber || `ORD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`).trim()

      orderDocs.push({
        _id: orderId,
        businessId: bizId,
        orderNumber,
        customerName,
        totalAmount,
        status,
        categoryName,
        createdAt: validDate,
        updatedAt: now,
      })

      salesDocs.push({
        _id: new ObjectId(),
        businessId: bizId,
        orderId,
        orderNumber,
        revenue: totalAmount,
        profit,
        categoryName,
        orderDate: validDate,
        createdAt: validDate,
      })
    }
    await db.collection('orders').insertMany(orderDocs, { bypassDocumentValidation: true })
    await db.collection('sales_records').insertMany(salesDocs, { bypassDocumentValidation: true })
    insertedCount = orderDocs.length
  } else if (type === 'customers') {
    const customerDocs = rows.map((r) => ({
      _id: new ObjectId(),
      businessId: bizId,
      name: String(r.name || r.customerName || 'Customer').trim(),
      email: String(r.email || '').trim().toLowerCase(),
      segment: String(r.segment || 'Regular').trim(),
      totalSpent: Number(r.totalSpent ?? r.spent ?? 0) || 0,
      ordersCount: Number(r.ordersCount ?? r.orders ?? 1) || 1,
      createdAt: now,
      updatedAt: now,
    }))
    await db.collection('customers').insertMany(customerDocs, { bypassDocumentValidation: true })
    insertedCount = customerDocs.length
  } else if (type === 'expenses') {
    const expenseDocs = rows.map((r) => {
      const dt = r.date || r.expenseDate ? new Date(r.date || r.expenseDate) : now
      const validDate = Number.isNaN(dt.getTime()) ? now : dt
      return {
        _id: new ObjectId(),
        businessId: bizId,
        title: String(r.title || r.description || r.name || 'Business Expense').trim(),
        categoryName: String(r.category || r.categoryName || 'Operations').trim(),
        amount: Number(r.amount ?? 0) || 0,
        expenseDate: validDate,
        createdAt: validDate,
        updatedAt: now,
      }
    })
    await db.collection('expenses').insertMany(expenseDocs, { bypassDocumentValidation: true })
    insertedCount = expenseDocs.length
  }

  return sendSuccess(res, {
    type,
    insertedCount,
    message: `Successfully uploaded ${insertedCount} ${type} record${insertedCount === 1 ? '' : 's'}.`,
  })
}
