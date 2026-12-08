import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { buildAgentSeedDocuments } from '../../server/src/agents/agentDefinitions.js'

const require = createRequire(import.meta.url)
const dotenv = require('../../server/node_modules/dotenv')
const { MongoClient } = require('../../server/node_modules/mongodb')

export async function seedAgents({ client, dbName = 'smartbizai' } = {}) {
  if (!client) {
    throw new Error('A connected MongoClient is required.')
  }
  const db = client.db(dbName)
  const docs = buildAgentSeedDocuments(new Date())
  const col = db.collection('agents')

  let upserted = 0
  for (const doc of docs) {
    const res = await col.updateOne(
      { agentKey: doc.agentKey },
      { $set: doc },
      { upsert: true },
    )
    if (res.upsertedCount > 0 || res.modifiedCount > 0) upserted += 1
  }
  return { ok: true, databaseName: db.databaseName, agentCount: docs.length, upserted }
}

async function main() {
  if (!process.argv.includes('--confirm-seed')) {
    console.error('Safety guard: pass --confirm-seed to write agent definitions to MongoDB. No writes occurred.')
    process.exitCode = 1
    return
  }

  dotenv.config({ path: path.resolve('server/.env') })
  const uri = process.env.MONGODB_URI
  const dbName = process.env.MONGODB_DB_NAME || 'smartbizai'
  if (!uri) throw new Error('MONGODB_URI is required in server/.env.')

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 })
  await client.connect()
  try {
    const result = await seedAgents({ client, dbName })
    console.log(JSON.stringify(result, null, 2))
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
