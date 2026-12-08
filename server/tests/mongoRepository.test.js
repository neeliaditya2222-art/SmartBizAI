import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ObjectId } from 'mongodb'
import { createMongoBusinessRepository } from '../src/repositories/mongoBusinessRepository.js'
import { getActiveRepository } from '../src/repositories/repositoryFactory.js'
import { businessDataRepository } from '../src/repositories/businessDataRepository.js'

function matchesFilter(doc, filter = {}) {
  return Object.entries(filter).every(([key, cond]) => {
    const val = doc[key]
    if (cond && typeof cond === 'object' && !(cond instanceof ObjectId) && !(cond instanceof Date)) {
      if ('$nin' in cond) return !cond.$nin.includes(val)
      if ('$ne' in cond) return val !== cond.$ne
    }
    if (val instanceof ObjectId && cond instanceof ObjectId) {
      return val.equals(cond)
    }
    return val === cond
  })
}

function createInMemoryMongoHarness() {
  const collections = {
    businesses: [],
    users: [],
    categories: [],
    products: [],
    warehouses: [],
    inventory: [],
    inventory_movements: [],
    customers: [],
    orders: [],
    sales_records: [],
    expense_categories: [],
    expenses: [],
    agents: [],
    agent_queries: [],
    agent_tasks: [],
    agent_execution_logs: [],
    agent_approval_requests: [],
    recommendations: [],
    reports: [],
  }

  function makeCursor(rows) {
    let data = [...rows]
    return {
      sort(spec) {
        const [[field, dir]] = Object.entries(spec)
        data.sort((a, b) => {
          const av = a[field] instanceof Date ? a[field].getTime() : a[field]
          const bv = b[field] instanceof Date ? b[field].getTime() : b[field]
          return dir >= 0 ? av - bv : bv - av
        })
        return this
      },
      limit(n) {
        data = data.slice(0, n)
        return this
      },
      async toArray() {
        return data
      },
    }
  }

  const db = {
    collection(name) {
      if (!collections[name]) collections[name] = []
      const col = collections[name]

      return {
        async findOne(filter = {}) {
          return col.find((doc) => matchesFilter(doc, filter)) || null
        },
        find(filter = {}) {
          return makeCursor(col.filter((doc) => matchesFilter(doc, filter)))
        },
        async countDocuments(filter = {}) {
          return col.filter((doc) => matchesFilter(doc, filter)).length
        },
        async insertOne(doc) {
          const _id = doc._id || new ObjectId()
          col.push({ _id, ...doc })
          return { insertedId: _id }
        },
        async updateOne(filter, update) {
          const idx = col.findIndex((doc) => matchesFilter(doc, filter))
          if (idx === -1) return { matchedCount: 0, modifiedCount: 0 }
          if (update.$set) {
            col[idx] = { ...col[idx], ...update.$set }
          }
          return { matchedCount: 1, modifiedCount: 1 }
        },
        aggregate(pipeline) {
          return {
            async toArray() {
              let rows = [...col]
              for (const stage of pipeline) {
                if (stage.$match) {
                  if (stage.$match['cat.expenseType']?.$ne) {
                    const excluded = stage.$match['cat.expenseType'].$ne
                    rows = rows.filter((r) => r.cat?.expenseType !== excluded)
                  } else {
                    rows = rows.filter((r) => matchesFilter(r, stage.$match))
                  }
                } else if (stage.$lookup) {
                  const target = collections[stage.$lookup.from] || []
                  rows = rows.map((r) => ({
                    ...r,
                    [stage.$lookup.as]: target.filter((t) =>
                      String(t[stage.$lookup.foreignField]) === String(r[stage.$lookup.localField]),
                    ),
                  }))
                } else if (stage.$unwind) {
                  const field = stage.$unwind.path.replace(/^\$/, '')
                  rows = rows.map((r) => ({
                    ...r,
                    [field]: Array.isArray(r[field]) ? r[field][0] : r[field],
                  }))
                } else if (stage.$group) {
                  const groups = new Map()
                  for (const r of rows) {
                    const keyVal = stage.$group._id ? r[stage.$group._id.replace(/^\$/, '')] : null
                    const mapKey = keyVal ? String(keyVal) : '__all__'
                    if (!groups.has(mapKey)) {
                      const init = { _id: keyVal }
                      for (const [k, expr] of Object.entries(stage.$group)) {
                        if (k === '_id') continue
                        if (expr.$sum) init[k] = 0
                        if (expr.$addToSet) init[k] = new Set()
                      }
                      groups.set(mapKey, init)
                    }
                    const g = groups.get(mapKey)
                    for (const [k, expr] of Object.entries(stage.$group)) {
                      if (k === '_id') continue
                      if (expr.$sum) {
                        const fieldName = expr.$sum.replace(/^\$/, '')
                        g[k] += Number(r[fieldName] ?? 0)
                      }
                      if (expr.$addToSet) {
                        const fieldName = expr.$addToSet.replace(/^\$/, '')
                        g[k].add(String(r[fieldName]))
                      }
                    }
                  }
                  rows = Array.from(groups.values()).map((g) => {
                    const out = { ...g }
                    for (const [k, v] of Object.entries(out)) {
                      if (v instanceof Set) out[k] = Array.from(v)
                    }
                    return out
                  })
                }
              }
              return rows
            },
          }
        },
      }
    },
  }

  async function runTx(work) {
    const snapshot = {}
    for (const [k, arr] of Object.entries(collections)) {
      snapshot[k] = arr.map((item) => ({ ...item }))
    }
    try {
      return await work({}, db)
    } catch (err) {
      for (const [k, arr] of Object.entries(snapshot)) {
        collections[k] = arr
      }
      throw err
    }
  }

  return { collections, db, runTx }
}

describe('Module 4: MongoDB Repository, Ledger, Refunds & Approval Integration Tests', () => {
  it('repositoryFactory switches cleanly between temporary_demo and mongodb', () => {
    const demoRepo = getActiveRepository('temporary_demo')
    assert.equal(demoRepo, businessDataRepository)

    const mongoRepo = getActiveRepository('mongodb')
    assert.equal(typeof mongoRepo.applyInventoryMovement, 'function')
  })

  it('enforces strict tenant isolation across businesses', async () => {
    const { collections, db, runTx } = createInMemoryMongoHarness()
    const repo = createMongoBusinessRepository({ getDatabase: async () => db, runTx })

    const bizA = new ObjectId()
    const bizB = new ObjectId()
    const catA = new ObjectId()
    const catB = new ObjectId()

    collections.categories.push(
      { _id: catA, businessId: bizA, name: 'Audio', slug: 'audio' },
      { _id: catB, businessId: bizB, name: 'Wearables', slug: 'wearables' },
    )
    collections.products.push(
      {
        _id: new ObjectId(),
        businessId: bizA,
        categoryId: catA,
        productCode: 'PRD-A1',
        sku: 'SKU-A1',
        name: 'Product A',
        unitPrice: 100,
        unitCost: 40,
        isActive: true,
      },
      {
        _id: new ObjectId(),
        businessId: bizB,
        categoryId: catB,
        productCode: 'PRD-B1',
        sku: 'SKU-B1',
        name: 'Product B',
        unitPrice: 200,
        unitCost: 80,
        isActive: true,
      },
    )

    const productsA = await repo.getProducts(bizA.toString())
    assert.equal(productsA.length, 1)
    assert.equal(productsA[0].id, 'PRD-A1')

    await assert.rejects(() => repo.getProducts(null), { code: 'UNAUTHORIZED' })
  })

  it('maintains dual-bucket inventory ledger invariants, idempotency, and negative-stock protection', async () => {
    const { collections, db, runTx } = createInMemoryMongoHarness()
    const repo = createMongoBusinessRepository({ getDatabase: async () => db, runTx })

    const bizId = new ObjectId()
    const invId = new ObjectId()
    collections.inventory.push({
      _id: invId,
      businessId: bizId,
      productId: new ObjectId(),
      warehouseId: new ObjectId(),
      quantityAvailable: 0,
      quantityReserved: 0,
      reorderLevel: 5,
      reorderQuantity: 20,
    })

    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'opening_balance',
      availableDelta: 20,
      reservedDelta: 0,
      idempotencyKey: 'open-1',
    })
    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'reservation',
      availableDelta: -5,
      reservedDelta: 5,
      idempotencyKey: 'res-1',
    })
    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'release',
      availableDelta: 2,
      reservedDelta: -2,
      idempotencyKey: 'rel-1',
    })
    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'sale',
      availableDelta: 0,
      reservedDelta: -3,
      idempotencyKey: 'sale-1',
    })

    // Duplicate idempotencyKey rejected
    await assert.rejects(
      () =>
        repo.applyInventoryMovement(bizId.toString(), {
          inventoryId: invId.toString(),
          movementType: 'inbound',
          availableDelta: 5,
          idempotencyKey: 'res-1',
        }),
      { code: 'DUPLICATE_IDEMPOTENCY_KEY' },
    )

    // Negative balance rejected
    await assert.rejects(
      () =>
        repo.applyInventoryMovement(bizId.toString(), {
          inventoryId: invId.toString(),
          movementType: 'adjustment',
          availableDelta: -50,
          idempotencyKey: 'adj-neg',
        }),
      { code: 'INSUFFICIENT_INVENTORY' },
    )

    const inv = collections.inventory[0]
    const sumAvail = collections.inventory_movements.reduce((a, m) => a + m.availableDelta, 0)
    const sumRes = collections.inventory_movements.reduce((a, m) => a + m.reservedDelta, 0)
    assert.equal(inv.quantityAvailable, 17)
    assert.equal(inv.quantityReserved, 0)
    assert.equal(sumAvail, inv.quantityAvailable)
    assert.equal(sumRes, inv.quantityReserved)
  })

  it('validates partial/full refunds, physical vs financial-only returns, and financial reconciliation', async () => {
    const { collections, db, runTx } = createInMemoryMongoHarness()
    const repo = createMongoBusinessRepository({ getDatabase: async () => db, runTx })

    const bizId = new ObjectId()
    const catId = new ObjectId()
    const prodId = new ObjectId()
    const custId = new ObjectId()
    const ordId = new ObjectId()
    const itemId = new ObjectId()
    const invId = new ObjectId()

    collections.categories.push({ _id: catId, businessId: bizId, name: 'Audio', slug: 'audio' })
    collections.products.push({
      _id: prodId,
      businessId: bizId,
      categoryId: catId,
      productCode: 'PRD-1',
      sku: 'SKU-1',
      name: 'Headphones',
      unitPrice: 100,
      unitCost: 40,
      isActive: true,
    })
    collections.inventory.push({
      _id: invId,
      businessId: bizId,
      productId: prodId,
      warehouseId: new ObjectId(),
      quantityAvailable: 10,
      quantityReserved: 0,
      reorderLevel: 5,
      reorderQuantity: 10,
    })
    collections.orders.push({
      _id: ordId,
      businessId: bizId,
      customerId: custId,
      orderNumber: 'ORD-100',
      status: 'Delivered',
      items: [
        {
          orderItemId: itemId,
          productId: prodId,
          quantity: 2,
          unitPrice: 100,
          unitCost: 40,
          discountAllocated: 0,
          lineTotal: 200,
        },
      ],
      subtotalAmount: 200,
      discountAmount: 0,
      shippingAmount: 10,
      taxAmount: 10,
      totalAmount: 220,
      refundedAmount: 0,
      refundedTaxAmount: 0,
      refundedShippingAmount: 0,
      orderedAt: new Date(),
    })

    // 1. Financial-only partial refund ($100, 0 returned) must NOT restore inventory
    const afterFin = await repo.processItemRefund(bizId.toString(), {
      orderId: ordId.toString(),
      orderItemId: itemId.toString(),
      merchandiseRefund: 100,
      taxRefund: 5,
      returnedQty: 0,
      idempotencyKey: 'ref-fin-1',
    })
    assert.equal(afterFin.status, 'Partially Refunded')
    assert.equal(collections.inventory[0].quantityAvailable, 10)

    // 2. Duplicate idempotencyKey rejected
    await assert.rejects(
      () =>
        repo.processItemRefund(bizId.toString(), {
          orderId: ordId.toString(),
          orderItemId: itemId.toString(),
          merchandiseRefund: 10,
          idempotencyKey: 'ref-fin-1',
        }),
      { code: 'DUPLICATE_REFUND' },
    )

    // 3. Cumulative over-refund rejected
    await assert.rejects(
      () =>
        repo.processItemRefund(bizId.toString(), {
          orderId: ordId.toString(),
          orderItemId: itemId.toString(),
          merchandiseRefund: 120,
          idempotencyKey: 'ref-over-1',
        }),
      { code: 'OVER_REFUND_ERROR' },
    )

    // 4. Excess physical return quantity rejected
    await assert.rejects(
      () =>
        repo.processItemRefund(bizId.toString(), {
          orderId: ordId.toString(),
          orderItemId: itemId.toString(),
          merchandiseRefund: 50,
          returnedQty: 3,
          inventoryId: invId.toString(),
          idempotencyKey: 'ref-qty-1',
        }),
      { code: 'EXCESS_RETURN_QUANTITY' },
    )

    // 5. Remaining physical return ($100 + $5 tax + $10 shipping, 1 returned) -> Refunded + +1 stock
    const afterFull = await repo.processItemRefund(bizId.toString(), {
      orderId: ordId.toString(),
      orderItemId: itemId.toString(),
      merchandiseRefund: 100,
      taxRefund: 5,
      shippingRefund: 10,
      returnedQty: 1,
      inventoryId: invId.toString(),
      idempotencyKey: 'ref-ret-2',
    })
    assert.equal(afterFull.status, 'Refunded')
    assert.equal(afterFull.refundedAmount, 220)
    assert.equal(collections.inventory[0].quantityAvailable, 11)

    const reconciled = await repo.verifyOrderFinancialReconciliation(
      bizId.toString(),
      ordId.toString(),
    )
    assert.equal(reconciled, true)
  })

  it('enforces human approval workflow and rejects unauthorized/agent self-approval', async () => {
    const { collections, db, runTx } = createInMemoryMongoHarness()
    const repo = createMongoBusinessRepository({ getDatabase: async () => db, runTx })

    const bizId = new ObjectId()
    const ownerId = new ObjectId()
    const agentId = new ObjectId()

    const approval = await repo.createApprovalRequest(bizId.toString(), {
      queryId: new ObjectId().toString(),
      taskId: new ObjectId().toString(),
      requestedByAgentId: agentId.toString(),
      actionType: 'create_purchase_order',
      actionSummary: 'Order 80 units of PRD-1006',
      proposedPayload: { sku: 'ACC-HUB-06', qty: 80 },
    })
    assert.equal(approval.status, 'pending')

    // Viewer cannot approve
    await assert.rejects(
      () =>
        repo.reviewApprovalRequest(bizId.toString(), {
          approvalId: approval._id.toString(),
          decision: 'approved',
          reviewedByUserId: ownerId.toString(),
          reviewerRole: 'viewer',
        }),
      { code: 'FORBIDDEN' },
    )

    // Owner approves -> updates status and writes audit log
    const reviewed = await repo.reviewApprovalRequest(bizId.toString(), {
      approvalId: approval._id.toString(),
      decision: 'approved',
      reviewedByUserId: ownerId.toString(),
      reviewerRole: 'owner',
    })
    assert.equal(reviewed.status, 'approved')
    assert.equal(String(reviewed.reviewedByUserId), ownerId.toString())
    assert.equal(collections.agent_execution_logs.length, 1)
  })
})
