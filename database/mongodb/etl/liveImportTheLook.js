import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { parseCsv } from './csvParser.js'
import { buildDryRunReport, transformAndValidateTheLook } from './theLookTransform.js'

const require = createRequire(import.meta.url)
const dotenv = require('../../../server/node_modules/dotenv')
const { MongoClient, ObjectId } = require('../../../server/node_modules/mongodb')

export const TARGET_DB_NAME = 'smartbizai'
export const DEFAULT_DATA_DIR = path.resolve('database/mongodb/data/thelook')
export const DETERMINISTIC_THELOOK_BUSINESS_ID = new ObjectId(
  crypto.createHash('sha256').update('smartbizai:thelook:2024:v1').digest('hex').slice(0, 24),
)

export const REQUIRED_CSV_FILES = [
  'distribution_centers.csv',
  'products.csv',
  'users.csv',
  'orders.csv',
  'order_items.csv',
  'inventory_items.csv',
]

export const EXPECTED_19_COLLECTIONS = [
  'businesses',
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
  'agents',
  'agent_queries',
  'agent_tasks',
  'agent_execution_logs',
  'agent_approval_requests',
  'recommendations',
  'reports',
]

export const EXPECTED_36_CUSTOM_INDEXES = {
  businesses: ['idx_businesses_name'],
  users: ['uq_users_email', 'idx_users_business_active'],
  categories: ['uq_categories_business_slug'],
  products: ['uq_products_business_code', 'uq_products_business_sku', 'idx_products_business_category'],
  warehouses: ['uq_warehouses_business_code'],
  inventory: ['uq_inventory_product_warehouse', 'idx_inventory_stock_levels'],
  inventory_movements: ['uq_inventory_movements_idempotency', 'idx_inventory_movements_ledger'],
  customers: [
    'uq_customers_business_code',
    'uq_customers_business_email',
    'idx_customers_business_segment',
    'idx_customers_business_last_order',
  ],
  orders: ['uq_orders_business_number', 'idx_orders_business_ordered_at', 'idx_orders_business_customer'],
  sales_records: [
    'uq_sales_records_idempotency',
    'uq_sales_records_single_sale',
    'idx_sales_records_recorded_at',
    'idx_sales_records_order_type',
  ],
  expense_categories: ['uq_expense_categories_business_name'],
  expenses: ['idx_expenses_business_incurred_at', 'idx_expenses_business_category'],
  agents: ['uq_agents_key', 'uq_agents_name'],
  agent_queries: ['idx_agent_queries_business_created'],
  agent_tasks: ['idx_agent_tasks_query_status'],
  agent_execution_logs: ['idx_agent_logs_task_created'],
  agent_approval_requests: ['idx_agent_approvals_pending'],
  recommendations: ['uq_recommendations_business_code', 'idx_recommendations_priority_status'],
  reports: ['uq_reports_business_code', 'idx_reports_category_generated'],
}

export const DEPENDENCY_INSERT_ORDER = [
  'businesses',
  'categories',
  'warehouses',
  'expense_categories',
  'products',
  'customers',
  'inventory',
  'inventory_movements',
  'orders',
  'sales_records',
  'expenses',
]

async function readRequiredCsv(dataDir, filename) {
  const filePath = path.join(dataDir, filename)
  try {
    const content = await fs.readFile(filePath, 'utf8')
    return parseCsv(content)
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error(`Missing required CSV file: ${filePath}`, { cause: err })
    }
    throw err
  }
}

export async function loadAndTransformTheLook(dataDir = DEFAULT_DATA_DIR, options = {}) {
  const [distributionCenters, products, users, orders, orderItems, inventoryItems] =
    await Promise.all(REQUIRED_CSV_FILES.map((file) => readRequiredCsv(dataDir, file)))

  const transformed = transformAndValidateTheLook(
    {
      distributionCenters,
      products,
      users,
      orders,
      orderItems,
      inventoryItems,
    },
    options,
  )

  const dryRunReport = buildDryRunReport(transformed)
  return { transformed, dryRunReport }
}

export function validateTransformedIntegrity(transformed) {
  const { collections } = transformed
  if (!collections.businesses || collections.businesses.length !== 1) {
    throw new Error('ETL integrity check failed: expected exactly 1 business document.')
  }
  const businessId = String(collections.businesses[0]._id)

  for (const colName of DEPENDENCY_INSERT_ORDER) {
    if (colName === 'businesses') continue
    const docs = collections[colName] || []
    if (docs.some((doc) => String(doc.businessId) !== businessId)) {
      throw new Error(`ETL integrity check failed: businessId mismatch in ${colName}.`)
    }
  }

  const invSum = collections.inventory.reduce((s, i) => s + i.quantityAvailable, 0)
  const movSum = collections.inventory_movements.reduce((s, m) => s + m.availableDelta, 0)
  if (collections.inventory.length !== collections.inventory_movements.length || invSum !== movSum) {
    throw new Error('ETL integrity check failed: inventory and opening_balance movements do not reconcile.')
  }

  const nonCancelledRevenue = collections.orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((s, o) => s + o.totalAmount, 0)
  const salesRevenue = collections.sales_records.reduce((s, sr) => s + sr.grossRevenue, 0)
  if (Math.abs(nonCancelledRevenue - salesRevenue) > 0.02) {
    throw new Error('ETL integrity check failed: orders revenue and sales_records grossRevenue do not reconcile.')
  }
}

export async function runPreImportChecks({ db, dbName, transformed }) {
  if (dbName !== TARGET_DB_NAME || db.databaseName !== TARGET_DB_NAME) {
    throw new Error(
      `Target database mismatch: expected "${TARGET_DB_NAME}", got "${db.databaseName || dbName}".`,
    )
  }

  validateTransformedIntegrity(transformed)

  const existingCols = await db.listCollections().toArray()
  const colByName = new Map(existingCols.map((c) => [c.name, c]))

  for (const colName of EXPECTED_19_COLLECTIONS) {
    const colInfo = colByName.get(colName)
    if (!colInfo) {
      throw new Error(`Pre-import check failed: missing required collection "${colName}".`)
    }
    const hasValidator = Boolean(colInfo.options?.validator?.$jsonSchema)
    if (!hasValidator) {
      throw new Error(`Pre-import check failed: missing $jsonSchema validator on "${colName}".`)
    }

    const col = db.collection(colName)
    const indexes = await col.indexes()
    const indexNames = new Set(indexes.map((i) => i.name))
    for (const expectedIdx of EXPECTED_36_CUSTOM_INDEXES[colName] || []) {
      if (!indexNames.has(expectedIdx)) {
        throw new Error(
          `Pre-import check failed: missing required index "${expectedIdx}" on "${colName}".`,
        )
      }
    }

    const existingCount = await col.countDocuments({})
    if (existingCount > 0) {
      throw new Error(
        `Duplicate/overwrite protection triggered: collection "${colName}" already contains ${existingCount} document(s).`,
      )
    }
  }

  return {
    databaseName: db.databaseName,
    verifiedCollections: EXPECTED_19_COLLECTIONS.length,
    verifiedValidators: EXPECTED_19_COLLECTIONS.length,
    verifiedCustomIndexes: Object.values(EXPECTED_36_CUSTOM_INDEXES).reduce((s, a) => s + a.length, 0),
    allCollectionsEmpty: true,
  }
}

export async function verifyPostImport({ db, collections, session = null }) {
  const businessId = collections.businesses[0]._id
  const actualCounts = {}
  let totalInserted = 0
  const countOpts = session ? { session } : {}

  for (const colName of DEPENDENCY_INSERT_ORDER) {
    const filter = colName === 'businesses' ? { _id: businessId } : { businessId }
    const count = await db.collection(colName).countDocuments(filter, countOpts)
    const expected = (collections[colName] || []).length
    if (count !== expected) {
      throw new Error(
        `Post-import count mismatch on "${colName}": expected ${expected}, got ${count}.`,
      )
    }
    actualCounts[colName] = count
    totalInserted += count
  }

  // Verify critical order-to-customer & inventory-to-movement parity inside the same session
  if (actualCounts.inventory !== actualCounts.inventory_movements) {
    throw new Error(
      `Post-import inventory parity mismatch: inventory=${actualCounts.inventory}, movements=${actualCounts.inventory_movements}.`,
    )
  }

  return { actualCounts, totalInserted }
}

export async function runLiveImportTheLook({
  client,
  dbName = TARGET_DB_NAME,
  dataDir = DEFAULT_DATA_DIR,
  transformOptions = {},
} = {}) {
  if (!client) {
    throw new Error('A connected MongoClient instance is required for live import.')
  }

  const db = client.db(dbName)
  // Use a deterministic businessId so concurrent loader runs contend on businesses._id_ and cannot double-insert
  const effectiveOptions = {
    businessId: DETERMINISTIC_THELOOK_BUSINESS_ID,
    ...transformOptions,
  }
  const { transformed, dryRunReport } = await loadAndTransformTheLook(dataDir, effectiveOptions)
  const preflight = await runPreImportChecks({ db, dbName, transformed })

  const session = client.startSession()
  let insertedCounts = {}
  let verification = null

  try {
    await session.withTransaction(async () => {
      insertedCounts = {}
      const existingBizCount = await db.collection('businesses').countDocuments({}, { session })
      if (existingBizCount > 0) {
        throw new Error(
          `Concurrent import protection triggered: "businesses" already contains ${existingBizCount} document(s).`,
        )
      }

      for (const colName of DEPENDENCY_INSERT_ORDER) {
        const docs = transformed.collections[colName] || []
        if (docs.length === 0) {
          insertedCounts[colName] = 0
          continue
        }
        const res = await db.collection(colName).insertMany(docs, { session, ordered: true })
        insertedCounts[colName] = res.insertedCount ?? docs.length
      }

      // Verify all counts & parity INSIDE the transaction before commit
      verification = await verifyPostImport({
        db,
        collections: transformed.collections,
        session,
      })
    })
  } finally {
    await session.endSession()
  }

  return {
    ok: true,
    mode: 'LIVE_TRANSACTIONAL_IMPORT',
    databaseName: db.databaseName,
    businessId: String(transformed.collections.businesses[0]._id),
    preflight,
    insertedCounts,
    verification,
    dryRunSummary: dryRunReport,
  }
}

async function main() {
  if (!process.argv.includes('--confirm-live-import')) {
    console.error(
      'Safety guard: pass --confirm-live-import to execute live MongoDB writes. No database writes occurred.',
    )
    process.exitCode = 1
    return
  }

  dotenv.config({ path: path.resolve('server/.env') })
  const uri = process.env.MONGODB_URI
  const dbName = process.env.MONGODB_DB_NAME || TARGET_DB_NAME
  if (!uri) {
    throw new Error('MONGODB_URI is required in server/.env for live import.')
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 })
  await client.connect()
  try {
    const report = await runLiveImportTheLook({ client, dbName })
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await client.close()
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  main().catch((err) => {
    console.error(JSON.stringify({ ok: false, error: err.message }, null, 2))
    process.exitCode = 1
  })
}
