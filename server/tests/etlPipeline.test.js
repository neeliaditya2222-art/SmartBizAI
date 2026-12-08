import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseCsv } from '../../database/mongodb/etl/csvParser.js'
import {
  buildDryRunReport,
  transformAndValidateTheLook,
} from '../../database/mongodb/etl/theLookTransform.js'

describe('Module 8: theLook eCommerce ETL Pipeline & Dry-Run Verification', () => {
  it('parses RFC-4180 CSV with quoted commas cleanly', () => {
    const csv = 'id,name,retail_price\n1,"Classic Shirt, Blue",49.99\n2,Cap,19.50\n'
    const rows = parseCsv(csv)
    assert.equal(rows.length, 2)
    assert.equal(rows[0].name, 'Classic Shirt, Blue')
    assert.equal(rows[1].retail_price, '19.50')
  })

  it('transforms valid records, catches invalid/duplicate rows, reconciles inventory & refunds, and labels synthetic OpEx', () => {
    const raw = {
      distributionCenters: [{ id: '1', name: 'Memphis TN', latitude: '35.1', longitude: '-90.0' }],
      products: [
        { id: '101', sku: 'SKU-101', name: 'Denim Jacket', category: 'Outerwear', brand: 'LookCo', retail_price: '120', cost: '50' },
        { id: '101', sku: 'SKU-101', name: 'Dup SKU', category: 'Outerwear', brand: 'LookCo', retail_price: '80', cost: '30' },
        { id: '103', sku: 'SKU-103', name: 'Bad Price', category: 'Outerwear', brand: 'LookCo', retail_price: '-10', cost: '5' },
      ],
      users: [
        { id: '201', first_name: 'Alice', last_name: 'Smith', email: 'Alice@Test.local', city: 'Seattle', state: 'WA', country: 'US', created_at: '2024-01-05T10:00:00Z' },
        { id: '202', first_name: 'Bob', last_name: 'Jones', email: 'alice@test.local', city: 'Austin', state: 'TX', country: 'US', created_at: '2024-01-06T10:00:00Z' },
      ],
      orders: [
        { order_id: '301', user_id: '201', status: 'Complete', created_at: '2024-03-10T12:00:00Z' },
        { order_id: '302', user_id: '201', status: 'Returned', created_at: '2024-04-12T12:00:00Z' },
        { order_id: '303', user_id: '201', status: 'Cancelled', created_at: '2024-05-01T12:00:00Z' },
        { order_id: '301', user_id: '201', status: 'Complete', created_at: '2024-03-10T12:00:00Z' },
        { order_id: '304', user_id: '201', status: 'Complete', created_at: 'not-a-date' },
        { order_id: '305', user_id: '201', status: 'Complete', created_at: '2024-06-01T12:00:00Z' },
      ],
      orderItems: [
        { id: '401', order_id: '301', product_id: '101', sale_price: '120' },
        { id: '402', order_id: '302', product_id: '101', sale_price: '120', returned_at: '2024-04-15T12:00:00Z' },
        { id: '403', order_id: '303', product_id: '101', sale_price: '120' },
        { id: '404', order_id: '305', product_id: '103', sale_price: '10' },
      ],
      inventoryItems: [
        { id: '501', product_id: '101', created_at: '2024-01-10T00:00:00Z', sold_at: '', product_distribution_center_id: '1' },
        { id: '502', product_id: '101', created_at: '2024-02-10T00:00:00Z', sold_at: '2025-01-15T00:00:00Z', product_distribution_center_id: '1' },
        { id: '503', product_id: '101', created_at: '2024-02-15T00:00:00Z', sold_at: '2024-03-10T12:00:00Z', product_distribution_center_id: '1' },
        { id: '504', product_id: '101', created_at: '2025-01-05T00:00:00Z', sold_at: '', product_distribution_center_id: '1' },
      ],
    }

    const transformed = transformAndValidateTheLook(raw, {
      startDate: '2024-01-01T00:00:00Z',
      endDate: '2024-12-31T23:59:59Z',
    })
    const report = buildDryRunReport(transformed)

    assert.equal(report.mode, 'DRY_RUN_ONLY')
    assert.equal(transformed.collections.products.length, 1)
    assert.equal(transformed.duplicatesDetected.productSkus, 1)
    assert.equal(transformed.duplicatesDetected.orderIds, 1)
    assert.ok(transformed.validationErrors.length >= 2)

    // Inventory: 2 unsold items -> opening_balance = 2
    assert.equal(transformed.collections.inventory[0].quantityAvailable, 2)
    assert.equal(transformed.collections.inventory_movements[0].availableDelta, 2)
    assert.equal(transformed.collections.inventory_movements[0].movementType, 'opening_balance')

    // Orders: 301 (Delivered), 302 (Refunded), 303 (Cancelled)
    assert.equal(transformed.collections.orders.length, 3)
    // Sales records: 301 (sale) + 302 (sale + refund); 303 Cancelled excluded
    assert.equal(transformed.collections.sales_records.length, 3)

    // Synthetic OpEx clearly labelled SYNTH-OPEX-* and no COGS expense category
    assert.ok(transformed.collections.expenses.length >= 4)
    assert.ok(transformed.collections.expenses.every((e) => e.isSynthetic === true && e.referenceCode.startsWith('SYNTH-OPEX-')))
    assert.ok(transformed.collections.expense_categories.every((c) => c.expenseType !== 'cogs'))
  })

  it('aggregates inventory by product and distribution center with point-in-time boundaries and opening balance reconciliation', () => {
    const raw = {
      distributionCenters: [
        { id: '1', name: 'Memphis TN', latitude: '35.1', longitude: '-90.0' },
        { id: '7', name: 'Newark NJ', latitude: '40.7', longitude: '-74.1' },
      ],
      products: [
        { id: '10', sku: 'SKU-10', name: 'Prod WH1', category: 'Tops', brand: 'B1', retail_price: '30', cost: '10', distribution_center_id: '1' },
        { id: '20', sku: 'SKU-20', name: 'Prod WH7', category: 'Tops', brand: 'B1', retail_price: '40', cost: '15', distribution_center_id: '7' },
        { id: '30', sku: 'SKU-30', name: 'Prod Zero', category: 'Tops', brand: 'B1', retail_price: '25', cost: '9', distribution_center_id: '7' },
      ],
      users: [
        { id: '1', first_name: 'Ana', last_name: 'Lee', email: 'ana@test.local', city: 'NYC', state: 'NY', country: 'US', created_at: '2024-01-01T00:00:00Z' },
      ],
      orders: [
        { order_id: '100', user_id: '1', status: 'Complete', created_at: '2024-06-01T10:00:00Z' },
      ],
      orderItems: [
        { id: '1001', order_id: '100', product_id: '10', sale_price: '30' },
        { id: '1002', order_id: '100', product_id: '20', sale_price: '40' },
        { id: '1003', order_id: '100', product_id: '30', sale_price: '25' },
      ],
      inventoryItems: [
        // Prod 10 @ WH-1: 1 unsold + 1 sold after cutoff = 2
        { id: '1', product_id: '10', created_at: '2024-05-01T00:00:00Z', sold_at: '', product_distribution_center_id: '1' },
        { id: '2', product_id: '10', created_at: '2024-12-31T23:59:59Z', sold_at: '2025-01-01T00:00:01Z', product_distribution_center_id: '1' },
        // Prod 20 @ WH-7: 2 unsold, 1 sold before cutoff (excluded), 1 created after cutoff (excluded) = 2
        { id: '3', product_id: '20', created_at: '2024-03-01T00:00:00Z', sold_at: '', product_distribution_center_id: '7' },
        { id: '4', product_id: '20', created_at: '2024-04-01T00:00:00Z', sold_at: '2025-02-01T00:00:00Z', product_distribution_center_id: '7' },
        { id: '5', product_id: '20', created_at: '2024-02-01T00:00:00Z', sold_at: '2024-12-31T23:59:59Z', product_distribution_center_id: '7' },
        { id: '6', product_id: '20', created_at: '2025-01-01T00:00:00Z', sold_at: '', product_distribution_center_id: '7' },
        // Prod 30 @ WH-7: only sold before cutoff -> 0 on hand at WH-7
        { id: '7', product_id: '30', created_at: '2024-01-10T00:00:00Z', sold_at: '2024-06-01T00:00:00Z', product_distribution_center_id: '7' },
      ],
    }

    const res = transformAndValidateTheLook(raw, {
      startDate: '2024-01-01T00:00:00Z',
      endDate: '2024-12-31T23:59:59Z',
    })
    const whByCode = new Map(res.collections.warehouses.map((w) => [String(w._id), w.warehouseCode]))
    const prodBySource = new Map(res.collections.products.map((p) => [String(p._id), p.sourceProductId]))
    const movByInvId = new Map(res.collections.inventory_movements.map((m) => [String(m.inventoryId), m]))

    const invSummary = res.collections.inventory.map((inv) => ({
      sourceProductId: prodBySource.get(String(inv.productId)),
      warehouseCode: whByCode.get(String(inv.warehouseId)),
      qty: inv.quantityAvailable,
      mov: movByInvId.get(String(inv._id)),
    }))

    const p10 = invSummary.find((x) => x.sourceProductId === '10')
    const p20 = invSummary.find((x) => x.sourceProductId === '20')
    const p30 = invSummary.find((x) => x.sourceProductId === '30')

    assert.equal(p10.warehouseCode, 'WH-1')
    assert.equal(p10.qty, 2)
    assert.equal(p20.warehouseCode, 'WH-7')
    assert.equal(p20.qty, 2)
    assert.equal(p30.warehouseCode, 'WH-7')
    assert.equal(p30.qty, 0)

    for (const row of invSummary) {
      assert.equal(row.mov.movementType, 'opening_balance')
      assert.equal(row.mov.availableDelta, row.qty)
      assert.equal(row.mov.availableBalanceAfter, row.qty)
    }
  })

  it('selects top SKUs by order frequency with deterministic tie-breaking and filters customers strictly by surviving orders', () => {
    const raw = {
      distributionCenters: [{ id: '1', name: 'DC1' }],
      products: [
        // Listed first in CSV, but lowest frequency (1) -> excluded when maxSkus=2
        { id: '5', sku: 'SKU-5', name: 'Rare Prod', category: 'Misc', brand: 'B', retail_price: '10', cost: '4', distribution_center_id: '1' },
        // Tie frequency = 2 between id 30 and id 12 -> id 12 wins deterministic tie-break
        { id: '30', sku: 'SKU-30', name: 'Tie High ID', category: 'Misc', brand: 'B', retail_price: '20', cost: '8', distribution_center_id: '1' },
        { id: '12', sku: 'SKU-12', name: 'Tie Low ID', category: 'Misc', brand: 'B', retail_price: '20', cost: '8', distribution_center_id: '1' },
        // Highest frequency = 3
        { id: '25', sku: 'SKU-25', name: 'Top Prod', category: 'Misc', brand: 'B', retail_price: '50', cost: '20', distribution_center_id: '1' },
      ],
      users: [
        { id: '1', first_name: 'Keep', last_name: 'User', email: 'keep@test.local', created_at: '2024-01-01T00:00:00Z' },
        { id: '2', first_name: 'Drop', last_name: 'Orphan', email: 'drop@test.local', created_at: '2024-01-01T00:00:00Z' },
      ],
      orders: [
        { order_id: '101', user_id: '1', status: 'Complete', created_at: '2024-02-01T10:00:00Z' },
        { order_id: '102', user_id: '1', status: 'Returned', created_at: '2024-03-01T10:00:00Z' },
        { order_id: '103', user_id: '1', status: 'Cancelled', created_at: '2024-04-01T10:00:00Z' },
        // Order 104 has 1 top-SKU item (id 25) + 1 excluded-SKU item (id 5) -> partial order must be excluded entirely
        { order_id: '104', user_id: '2', status: 'Complete', created_at: '2024-05-01T10:00:00Z' },
      ],
      orderItems: [
        { id: '1', order_id: '101', product_id: '25', sale_price: '50' },
        { id: '2', order_id: '102', product_id: '25', sale_price: '50', returned_at: '2024-03-05T10:00:00Z' },
        { id: '3', order_id: '103', product_id: '25', sale_price: '50' },
        { id: '4', order_id: '101', product_id: '12', sale_price: '20' },
        { id: '5', order_id: '102', product_id: '12', sale_price: '20' },
        { id: '6', order_id: '101', product_id: '30', sale_price: '20' },
        { id: '7', order_id: '102', product_id: '30', sale_price: '20' },
        { id: '8', order_id: '104', product_id: '25', sale_price: '50' },
        { id: '9', order_id: '104', product_id: '5', sale_price: '10' },
      ],
      inventoryItems: [],
    }

    const res = transformAndValidateTheLook(raw, { maxSkus: 3 })
    const selectedIds = res.collections.products.map((p) => p.sourceProductId)
    assert.deepEqual(selectedIds, ['25', '12', '30'])

    // Only user 1 survives because partial order 104 (containing excluded SKU 5) was rejected completely
    assert.equal(res.collections.customers.length, 1)
    assert.equal(res.collections.customers[0].sourceUserId, '1')
    assert.equal(res.collections.orders.length, 3)

    // Order/order-item integrity and Returned/Cancelled accounting
    const returnedOrder = res.collections.orders.find((o) => o.sourceOrderId === '102')
    assert.equal(returnedOrder.status, 'Refunded')
    assert.equal(returnedOrder.refundedAmount, 90)
    const cancelledOrder = res.collections.orders.find((o) => o.sourceOrderId === '103')
    assert.equal(cancelledOrder.status, 'Cancelled')
    // Sales records: 101 (3 sales) + 102 (3 sales + 3 refunds); 103 Cancelled & 104 partial excluded
    assert.equal(res.collections.sales_records.length, 9)
    const refundRecords = res.collections.sales_records.filter((r) => r.recordType === 'refund')
    assert.equal(refundRecords.length, 3)
    assert.equal(refundRecords.reduce((s, r) => s + r.grossRevenue, 0), -90)
  })
})
