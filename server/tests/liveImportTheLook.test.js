import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEPENDENCY_INSERT_ORDER,
  EXPECTED_19_COLLECTIONS,
  EXPECTED_36_CUSTOM_INDEXES,
  runLiveImportTheLook,
} from '../../database/mongodb/etl/liveImportTheLook.js'

function createMockAtlasClient({
  dbName = 'smartbizai',
  existingDocs = {},
  missingValidatorFor = null,
  failInsertOnCollection = null,
  failError = new Error('Document failed validation'),
  corruptCountOnCollection = null,
} = {}) {
  const store = new Map()
  for (const colName of EXPECTED_19_COLLECTIONS) {
    store.set(colName, [...(existingDocs[colName] || [])])
  }

  const insertOrderLog = []
  const verifySessionFlags = []
  let sessionEnded = false
  let txAborted = false
  let txCommitted = false
  let txLock = Promise.resolve()

  function cloneStore() {
    const snap = new Map()
    for (const [k, v] of store.entries()) snap.set(k, [...v])
    return snap
  }

  function restoreStore(snap) {
    for (const [k, v] of snap.entries()) store.set(k, v)
  }

  const db = {
    databaseName: dbName,
    listCollections() {
      return {
        async toArray() {
          return EXPECTED_19_COLLECTIONS.map((name) => ({
            name,
            options:
              name === missingValidatorFor
                ? {}
                : { validator: { $jsonSchema: { bsonType: 'object' } } },
          }))
        },
      }
    },
    collection(name) {
      return {
        async indexes() {
          const custom = (EXPECTED_36_CUSTOM_INDEXES[name] || []).map((idx) => ({ name: idx }))
          return [{ name: '_id_' }, ...custom]
        },
        async countDocuments(filter = {}, opts = {}) {
          if (opts.session) verifySessionFlags.push(name)
          const docs = store.get(name) || []
          if (corruptCountOnCollection === name && filter && Object.keys(filter).length > 0) {
            return Math.max(0, docs.length - 1)
          }
          if (!filter || Object.keys(filter).length === 0) return docs.length
          return docs.filter((doc) =>
            Object.entries(filter).every(([k, v]) => String(doc[k]) === String(v)),
          ).length
        },
        async insertMany(docs, opts = {}) {
          assert.ok(opts.session, 'insertMany must be executed inside a MongoDB session')
          insertOrderLog.push(name)
          if (failInsertOnCollection === name) {
            throw failError
          }
          const arr = store.get(name) || []
          // Enforce _id_ uniqueness like MongoDB
          const existingIds = new Set(arr.map((d) => String(d._id)))
          for (const d of docs) {
            if (existingIds.has(String(d._id))) {
              throw Object.assign(new Error(`E11000 duplicate key error on ${name}._id_`), { code: 11000 })
            }
          }
          arr.push(...docs)
          store.set(name, arr)
          return { insertedCount: docs.length }
        },
      }
    },
  }

  const client = {
    db(requestedName) {
      return { ...db, databaseName: requestedName }
    },
    startSession() {
      return {
        async withTransaction(fn) {
          // Serialize active transaction commit/abort like WiredTiger write lock
          const prev = txLock
          let release
          txLock = new Promise((r) => {
            release = r
          })
          await prev
          const snap = cloneStore()
          try {
            await fn()
            txCommitted = true
          } catch (err) {
            restoreStore(snap)
            txAborted = true
            throw err
          } finally {
            release()
          }
        },
        async endSession() {
          sessionEnded = true
        },
      }
    },
    _inspect() {
      const counts = {}
      for (const [k, v] of store.entries()) counts[k] = v.length
      return { counts, insertOrderLog, verifySessionFlags, sessionEnded, txAborted, txCommitted }
    },
  }

  return client
}

describe('Module 9: Transactional MongoDB Live Loader (Mocked Atlas Safety Suite)', () => {
  it('inserts all 2,121 documents in strict dependency order and verifies final counts', async () => {
    const client = createMockAtlasClient()
    const report = await runLiveImportTheLook({ client, dbName: 'smartbizai' })

    const state = client._inspect()
    assert.equal(report.ok, true)
    assert.equal(report.mode, 'LIVE_TRANSACTIONAL_IMPORT')
    assert.equal(report.databaseName, 'smartbizai')
    assert.equal(state.txCommitted, true)
    assert.equal(state.txAborted, false)
    assert.equal(state.sessionEnded, true)
    assert.deepEqual(state.insertOrderLog, DEPENDENCY_INSERT_ORDER)

    assert.equal(report.verification.totalInserted, 2121)
    assert.deepEqual(report.verification.actualCounts, {
      businesses: 1,
      categories: 21,
      warehouses: 10,
      expense_categories: 4,
      products: 300,
      customers: 418,
      inventory: 300,
      inventory_movements: 300,
      orders: 418,
      sales_records: 301,
      expenses: 48,
    })
  })

  it('aborts transaction and rolls back all earlier inserts if any collection fails', async () => {
    const err = Object.assign(new Error('Document failed validation'), { code: 121 })
    const client = createMockAtlasClient({
      failInsertOnCollection: 'orders',
      failError: err,
    })

    await assert.rejects(
      () => runLiveImportTheLook({ client, dbName: 'smartbizai' }),
      /Document failed validation/,
    )

    const state = client._inspect()
    assert.equal(state.txAborted, true)
    assert.equal(state.txCommitted, false)
    assert.equal(state.sessionEnded, true)
    // Every single collection must remain completely empty after rollback
    for (const colName of EXPECTED_19_COLLECTIONS) {
      assert.equal(state.counts[colName], 0, `Expected ${colName} to be 0 after rollback`)
    }
  })

  it('blocks duplicate imports when any target collection already contains documents', async () => {
    const client = createMockAtlasClient({
      existingDocs: { businesses: [{ _id: 'existing-biz', name: 'Already Seeded' }] },
    })

    await assert.rejects(
      () => runLiveImportTheLook({ client, dbName: 'smartbizai' }),
      /Duplicate\/overwrite protection triggered/,
    )

    const state = client._inspect()
    assert.equal(state.insertOrderLog.length, 0)
  })

  it('fails pre-import checks when a required $jsonSchema validator or target DB is invalid', async () => {
    const missingValClient = createMockAtlasClient({ missingValidatorFor: 'orders' })
    await assert.rejects(
      () => runLiveImportTheLook({ client: missingValClient, dbName: 'smartbizai' }),
      /missing \$jsonSchema validator on "orders"/,
    )

    const wrongDbClient = createMockAtlasClient()
    await assert.rejects(
      () => runLiveImportTheLook({ client: wrongDbClient, dbName: 'wrong_db' }),
      /Target database mismatch/,
    )
  })

  it('aborts transaction and rolls back all inserts when verifyPostImport fails inside the transaction', async () => {
    const client = createMockAtlasClient({ corruptCountOnCollection: 'orders' })

    await assert.rejects(
      () => runLiveImportTheLook({ client, dbName: 'smartbizai' }),
      /Post-import count mismatch on "orders"/,
    )

    const state = client._inspect()
    assert.equal(state.txAborted, true)
    assert.equal(state.txCommitted, false)
    assert.ok(state.verifySessionFlags.includes('orders'), 'verifyPostImport must use the active session')
    for (const colName of EXPECTED_19_COLLECTIONS) {
      assert.equal(state.counts[colName], 0, `Expected ${colName} to be 0 after verification failure rollback`)
    }
  })

  it('prevents concurrent loader runs from double-importing into smartbizai', async () => {
    const client = createMockAtlasClient()

    const results = await Promise.allSettled([
      runLiveImportTheLook({ client, dbName: 'smartbizai' }),
      runLiveImportTheLook({ client, dbName: 'smartbizai' }),
    ])

    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r) => r.status === 'rejected')

    assert.equal(fulfilled.length, 1, 'Exactly one concurrent import should succeed')
    assert.equal(rejected.length, 1, 'Second concurrent import must be rejected')
    assert.match(
      rejected[0].reason.message,
      /Concurrent import protection triggered|Duplicate\/overwrite protection triggered|E11000/,
    )

    const state = client._inspect()
    const totalStored = Object.values(state.counts).reduce((s, n) => s + n, 0)
    assert.equal(totalStored, 2121, 'Total stored documents must remain exactly 2,121')
  })
})
