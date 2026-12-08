import { MongoClient } from 'mongodb'
import { AppError } from '../utils/AppError.js'
import { env } from './env.js'

let client = null
let dbInstance = null
let connectPromise = null

export async function connectMongo() {
  if (dbInstance) {
    return dbInstance
  }

  if (!env.MONGODB_URI) {
    throw new AppError(
      'MONGODB_URI is not configured in the server environment.',
      500,
      'MONGODB_NOT_CONFIGURED',
    )
  }

  if (!connectPromise) {
    const nextClient = new MongoClient(env.MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
    })

    connectPromise = nextClient
      .connect()
      .then((connectedClient) => {
        client = connectedClient
        dbInstance = connectedClient.db(env.MONGODB_DB_NAME)
        return dbInstance
      })
      .catch((err) => {
        connectPromise = null
        client = null
        dbInstance = null
        throw err
      })
  }

  return connectPromise
}

export async function getDb() {
  if (dbInstance) {
    return dbInstance
  }
  return connectMongo()
}

export async function pingMongo() {
  const db = await getDb()
  const result = await db.command({ ping: 1 })
  return {
    ok: result?.ok === 1,
    database: db.databaseName,
  }
}

export async function runInTransaction(work) {
  await connectMongo()
  const session = client.startSession()
  try {
    let txResult
    await session.withTransaction(async () => {
      txResult = await work(session, dbInstance)
    })
    return txResult
  } finally {
    await session.endSession()
  }
}

export async function closeMongo() {
  if (client) {
    await client.close()
  }
  client = null
  dbInstance = null
  connectPromise = null
}
