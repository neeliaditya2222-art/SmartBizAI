import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { ObjectId } from 'mongodb'
import '../src/config/env.js'
import { env } from '../src/config/env.js'
import { closeMongo, getDb, runInTransaction } from '../src/config/mongodb.js'
import { createAuthMiddleware } from '../src/middleware/authMiddleware.js'
import { createMongoBusinessRepository } from '../src/repositories/mongoBusinessRepository.js'
import { createAuthService } from '../src/services/authService.js'

const CREATED_BUSINESS_IDS = []
const TEST_JWT_SECRET =
  env.JWT_SECRET && env.JWT_SECRET.length >= 32
    ? env.JWT_SECRET
    : 'phase5b-live-atlas-test-jwt-secret-min-32-chars'

const testConfig = () => ({
  ...env,
  DATA_SOURCE_MODE: 'mongodb',
  JWT_SECRET: TEST_JWT_SECRET,
  JWT_EXPIRES_IN: '1h',
})

const TENANT_COLLECTIONS = [
  'users',
  'categories',
  'products',
  'warehouses',
  'inventory',
  'inventory_movements',
  'customers',
  'orders',
  'sales_records',
  'expense_categories',
  'expenses',
  'agent_queries',
  'agent_tasks',
  'agent_execution_logs',
  'agent_approval_requests',
  'recommendations',
  'reports',
]

describe('Module 5B: Live MongoDB Atlas Setup & Integration Suite', () => {
  after(async () => {
    try {
      if (CREATED_BUSINESS_IDS.length > 0) {
        const db = await getDb()
        for (const colName of TENANT_COLLECTIONS) {
          await db.collection(colName).deleteMany({
            businessId: { $in: CREATED_BUSINESS_IDS },
          })
        }
        await db.collection('businesses').deleteMany({
          _id: { $in: CREATED_BUSINESS_IDS },
        })

        // Verify zero test documents remain
        for (const colName of TENANT_COLLECTIONS) {
          const remaining = await db.collection(colName).countDocuments({
            businessId: { $in: CREATED_BUSINESS_IDS },
          })
          assert.equal(remaining, 0, `Expected 0 remaining test docs in ${colName}`)
        }
        const bizRemaining = await db.collection('businesses').countDocuments({
          _id: { $in: CREATED_BUSINESS_IDS },
        })
        assert.equal(bizRemaining, 0, 'Expected 0 remaining test businesses')
      }
    } finally {
      await closeMongo()
    }
  })

  it('verifies all 19 collections, 36 custom indexes, and 19 strict $jsonSchema validators on Atlas', async () => {
    const db = await getDb()
    assert.equal(db.databaseName, 'smartbizai')

    const cols = await db.listCollections().toArray()
    assert.equal(cols.length, 19, `Expected 19 collections, found ${cols.length}`)

    let customIndexCount = 0
    let strictValidators = 0
    for (const c of cols) {
      const idx = await db.collection(c.name).indexes()
      customIndexCount += idx.filter((i) => i.name !== '_id_').length
      if (
        c.options?.validator?.$jsonSchema &&
        c.options?.validationLevel === 'strict' &&
        c.options?.validationAction === 'error'
      ) {
        strictValidators += 1
      }
    }

    assert.equal(customIndexCount, 36, `Expected 36 custom indexes, found ${customIndexCount}`)
    assert.equal(strictValidators, 19, `Expected 19 strict validators, found ${strictValidators}`)
  })

  it('enforces $jsonSchema validation and unique duplicate-key errors on real MongoDB Atlas', async () => {
    const db = await getDb()
    const bizId = new ObjectId()
    CREATED_BUSINESS_IDS.push(bizId)
    const now = new Date()

    await db.collection('businesses').insertOne({
      _id: bizId,
      name: '__test_phase5b_schema',
      reportingCurrency: 'USD',
      timezone: 'UTC',
      createdAt: now,
      updatedAt: now,
    })

    // Invalid user (missing passwordHash & invalid role) -> MongoDB 121 validation failure
    await assert.rejects(
      () =>
        db.collection('users').insertOne({
          businessId: bizId,
          fullName: 'Bad User',
          email: 'bad@test.local',
          role: 'superuser',
          isActive: true,
          createdAt: now,
          updatedAt: now,
        }),
      (err) => err.code === 121,
    )

    // Duplicate email -> MongoDB 11000 duplicate key error
    await db.collection('users').insertOne({
      businessId: bizId,
      fullName: 'Valid User',
      email: '__test_dup_phase5b@test.local',
      passwordHash: '$2b$12$abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGH',
      role: 'owner',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
    await assert.rejects(
      () =>
        db.collection('users').insertOne({
          businessId: bizId,
          fullName: 'Dup User',
          email: '__test_dup_phase5b@test.local',
          passwordHash: '$2b$12$abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGH',
          role: 'viewer',
          isActive: true,
          createdAt: now,
          updatedAt: now,
        }),
      (err) => err.code === 11000,
    )
  })

  it('verifies Authentication, RBAC, and Tenant Isolation on real Atlas', async () => {
    const db = await getDb()
    const authService = createAuthService({
      runTx: runInTransaction,
      getDatabase: getDb,
      getConfig: testConfig,
    })
    const authMiddleware = createAuthMiddleware({
      getDatabase: getDb,
      getConfig: testConfig,
    })
    const repo = createMongoBusinessRepository({
      getDatabase: getDb,
      runTx: runInTransaction,
    })

    const regA = await authService.register({
      businessName: '__test_phase5b_bizA',
      reportingCurrency: 'USD',
      timezone: 'UTC',
      fullName: 'Owner A',
      email: `__test_ownerA_${Date.now()}@test.local`,
      password: 'PasswordA123!',
    })
    const bizAId = new ObjectId(regA.user.businessId)
    CREATED_BUSINESS_IDS.push(bizAId)

    const regB = await authService.register({
      businessName: '__test_phase5b_bizB',
      reportingCurrency: 'USD',
      timezone: 'UTC',
      fullName: 'Owner B',
      email: `__test_ownerB_${Date.now()}@test.local`,
      password: 'PasswordB123!',
    })
    const bizBId = new ObjectId(regB.user.businessId)
    CREATED_BUSINESS_IDS.push(bizBId)

    // Login succeeds & wrong password fails
    const loginRes = await authService.login({
      email: regA.user.email,
      password: 'PasswordA123!',
    })
    assert.ok(loginRes.token)
    await assert.rejects(
      () => authService.login({ email: regA.user.email, password: 'WrongPassword' }),
      { code: 'INVALID_CREDENTIALS' },
    )

    // Seed 1 category + product in Biz A and Biz B
    const now = new Date()
    const catA = new ObjectId()
    const catB = new ObjectId()
    await db.collection('categories').insertMany([
      { _id: catA, businessId: bizAId, name: 'Audio', slug: 'audio', createdAt: now },
      { _id: catB, businessId: bizBId, name: 'Wearables', slug: 'wearables', createdAt: now },
    ])
    await db.collection('products').insertMany([
      {
        businessId: bizAId,
        categoryId: catA,
        productCode: 'PRD-A1',
        sku: 'SKU-A1',
        name: 'Product A',
        unitPrice: 100,
        unitCost: 40,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        businessId: bizBId,
        categoryId: catB,
        productCode: 'PRD-B1',
        sku: 'SKU-B1',
        name: 'Product B',
        unitPrice: 200,
        unitCost: 80,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ])

    const productsA = await repo.getProducts(bizAId.toString())
    assert.equal(productsA.length, 1)
    assert.equal(productsA[0].id, 'PRD-A1')

    // RBAC middleware check
    let nextErr = null
    await authMiddleware.authenticateJwt(
      { headers: { authorization: `Bearer ${regA.token}` } },
      {},
      (err) => {
        nextErr = err || null
      },
    )
    assert.equal(nextErr, null)
  })

  it('verifies Inventory Ledger, Atlas Transaction Rollback, Refunds, Financial Reconciliation & Approval Workflow', async () => {
    const db = await getDb()
    const repo = createMongoBusinessRepository({
      getDatabase: getDb,
      runTx: runInTransaction,
    })

    const bizId = new ObjectId()
    CREATED_BUSINESS_IDS.push(bizId)
    const now = new Date()

    const catId = new ObjectId()
    const prodId = new ObjectId()
    const whId = new ObjectId()
    const invId = new ObjectId()
    const custId = new ObjectId()
    const ordId = new ObjectId()
    const itemId = new ObjectId()
    const ownerId = new ObjectId()
    const agentId = new ObjectId()

    await db.collection('businesses').insertOne({
      _id: bizId,
      name: '__test_phase5b_ops',
      reportingCurrency: 'USD',
      timezone: 'UTC',
      createdAt: now,
      updatedAt: now,
    })
    await db.collection('categories').insertOne({
      _id: catId,
      businessId: bizId,
      name: 'Audio',
      slug: 'audio',
      createdAt: now,
    })
    await db.collection('products').insertOne({
      _id: prodId,
      businessId: bizId,
      categoryId: catId,
      productCode: 'PRD-100',
      sku: 'SKU-100',
      name: 'Studio Headphones',
      unitPrice: 100,
      unitCost: 40,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
    await db.collection('warehouses').insertOne({
      _id: whId,
      businessId: bizId,
      warehouseCode: 'WH-1',
      name: 'Main',
      isDefault: true,
      createdAt: now,
    })
    await db.collection('inventory').insertOne({
      _id: invId,
      businessId: bizId,
      productId: prodId,
      warehouseId: whId,
      quantityAvailable: 0,
      quantityReserved: 0,
      reorderLevel: 5,
      reorderQuantity: 20,
      updatedAt: now,
    })

    // Inventory dual-bucket operations
    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'opening_balance',
      availableDelta: 20,
      reservedDelta: 0,
      idempotencyKey: 'atlas-open-1',
    })
    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'reservation',
      availableDelta: -5,
      reservedDelta: 5,
      idempotencyKey: 'atlas-res-1',
    })
    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'release',
      availableDelta: 2,
      reservedDelta: -2,
      idempotencyKey: 'atlas-rel-1',
    })
    await repo.applyInventoryMovement(bizId.toString(), {
      inventoryId: invId.toString(),
      movementType: 'sale',
      availableDelta: 0,
      reservedDelta: -3,
      idempotencyKey: 'atlas-sale-1',
    })

    // Transaction rollback on negative stock
    await assert.rejects(
      () =>
        repo.applyInventoryMovement(bizId.toString(), {
          inventoryId: invId.toString(),
          movementType: 'adjustment',
          availableDelta: -100,
          idempotencyKey: 'atlas-neg-1',
        }),
      { code: 'INSUFFICIENT_INVENTORY' },
    )

    const invAfter = await db.collection('inventory').findOne({ _id: invId, businessId: bizId })
    assert.equal(invAfter.quantityAvailable, 17)
    assert.equal(invAfter.quantityReserved, 0)

    // Order + Refund + Financial Reconciliation
    await db.collection('customers').insertOne({
      _id: custId,
      businessId: bizId,
      customerCode: 'CUST-100',
      fullName: 'Elena Test',
      email: 'elena@test.local',
      segment: 'Loyal Repeat',
      createdAt: now,
      updatedAt: now,
    })
    await db.collection('orders').insertOne({
      _id: ordId,
      businessId: bizId,
      customerId: custId,
      orderNumber: 'ORD-500',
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
      orderedAt: now,
      createdAt: now,
      updatedAt: now,
    })

    // Financial-only partial refund leaves inventory at 17
    await repo.processItemRefund(bizId.toString(), {
      orderId: ordId.toString(),
      orderItemId: itemId.toString(),
      merchandiseRefund: 100,
      taxRefund: 5,
      returnedQty: 0,
      idempotencyKey: 'atlas-ref-1',
    })
    const invNoReturn = await db.collection('inventory').findOne({ _id: invId })
    assert.equal(invNoReturn.quantityAvailable, 17)

    // Physical return restores +1 -> 18
    await repo.processItemRefund(bizId.toString(), {
      orderId: ordId.toString(),
      orderItemId: itemId.toString(),
      merchandiseRefund: 100,
      taxRefund: 5,
      shippingRefund: 10,
      returnedQty: 1,
      inventoryId: invId.toString(),
      idempotencyKey: 'atlas-ref-2',
    })
    const invReturned = await db.collection('inventory').findOne({ _id: invId })
    assert.equal(invReturned.quantityAvailable, 18)

    const reconciled = await repo.verifyOrderFinancialReconciliation(
      bizId.toString(),
      ordId.toString(),
    )
    assert.equal(reconciled, true)

    // Approval workflow
    const approval = await repo.createApprovalRequest(bizId.toString(), {
      queryId: new ObjectId().toString(),
      taskId: new ObjectId().toString(),
      requestedByAgentId: agentId.toString(),
      actionType: 'create_purchase_order',
      actionSummary: 'Order 50 units',
      proposedPayload: { qty: 50 },
    })
    assert.equal(approval.status, 'pending')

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

    const reviewed = await repo.reviewApprovalRequest(bizId.toString(), {
      approvalId: approval._id.toString(),
      decision: 'approved',
      reviewedByUserId: ownerId.toString(),
      reviewerRole: 'owner',
    })
    assert.equal(reviewed.status, 'approved')
  })
})
