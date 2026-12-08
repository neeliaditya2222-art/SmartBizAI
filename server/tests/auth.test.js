import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import { ObjectId } from 'mongodb'
import { createAuthController } from '../src/controllers/authController.js'
import { errorHandler } from '../src/middleware/errorHandler.js'
import { createAuthMiddleware } from '../src/middleware/authMiddleware.js'
import { createAuthRouter } from '../src/routes/authRoutes.js'
import { createAuthService } from '../src/services/authService.js'

const TEST_JWT_SECRET = 'test-jwt-secret-key-at-least-32-characters-long'

function createInMemoryMongo() {
  const store = {
    businesses: [],
    users: [],
  }

  const db = {
    collection(name) {
      if (!store[name]) store[name] = []
      const col = store[name]

      return {
        async findOne(query) {
          return (
            col.find((doc) =>
              Object.entries(query).every(([k, v]) => {
                if (v instanceof ObjectId && doc[k] instanceof ObjectId) {
                  return doc[k].equals(v)
                }
                return doc[k] === v
              }),
            ) || null
          )
        },
        async insertOne(doc) {
          if (name === 'users' && col.some((u) => u.email === doc.email)) {
            const err = new Error('Duplicate key')
            err.code = 11000
            throw err
          }
          const _id = new ObjectId()
          col.push({ _id, ...doc })
          return { insertedId: _id }
        },
      }
    },
  }

  async function runTx(work) {
    // Snapshot for atomic rollback simulation
    const bizSnapshot = structuredClone(store.businesses)
    const userSnapshot = structuredClone(store.users)
    try {
      return await work({}, db)
    } catch (err) {
      store.businesses = bizSnapshot
      store.users = userSnapshot
      throw err
    }
  }

  return { store, db, runTx }
}

function buildTestServer(mode = 'mongodb') {
  const { store, db, runTx } = createInMemoryMongo()
  const config = {
    DATA_SOURCE_MODE: mode,
    JWT_SECRET: TEST_JWT_SECRET,
    JWT_EXPIRES_IN: '1h',
  }

  const authService = createAuthService({
    runTx,
    getDatabase: async () => db,
    getConfig: () => config,
  })
  const authMiddleware = createAuthMiddleware({
    getDatabase: async () => db,
    getConfig: () => config,
  })
  const authController = createAuthController(authService)
  const authRouter = createAuthRouter({
    controller: authController,
    authenticate: authMiddleware.authenticateJwt,
  })

  const app = express()
  app.use(express.json())
  app.use('/api/v1/auth', authRouter)

  // Protected role-restricted & tenant-scoped test route
  app.post(
    '/api/v1/test/admin-action',
    authMiddleware.authenticateJwt,
    authMiddleware.requireRole('owner', 'admin'),
    (req, res) => {
      // Never trust req.body.businessId or req.query.businessId
      res.json({
        success: true,
        resolvedBusinessId: req.auth.businessId,
        ignoredBodyBusinessId: req.body?.businessId ?? null,
        role: req.auth.role,
      })
    },
  )

  app.use(errorHandler)

  return { app, store }
}

async function startServer(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      const { port } = server.address()
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` })
    })
  })
}

describe('Module 3: Express JWT + bcrypt Authentication & RBAC', () => {
  it('registers business + owner atomically with bcrypt(12), normalizes email, and omits passwordHash', async () => {
    const { app, store } = buildTestServer()
    const { server, baseUrl } = await startServer(app)

    try {
      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: 'Apex Commerce',
          fullName: 'Alex Morgan',
          email: '  Alex.Morgan@Example.COM ',
          password: 'StrongPassword123!',
          // Attempted privilege/tenant injection should be ignored
          role: 'admin',
          businessId: new ObjectId().toString(),
        }),
      })

      assert.equal(res.status, 201)
      const body = await res.json()
      assert.equal(body.success, true)
      assert.ok(body.data.token)
      assert.equal(body.data.user.email, 'alex.morgan@example.com')
      assert.equal(body.data.user.role, 'owner')
      assert.equal(body.data.user.passwordHash, undefined)
      assert.equal(store.businesses.length, 1)
      assert.equal(store.users.length, 1)
      assert.match(store.users[0].passwordHash, /^\$2[aby]\$12\$/)
    } finally {
      server.close()
    }
  })

  it('rejects duplicate email registration with 409', async () => {
    const { app } = buildTestServer()
    const { server, baseUrl } = await startServer(app)

    try {
      const payload = {
        businessName: 'Store One',
        fullName: 'Owner One',
        email: 'dup@example.com',
        password: 'StrongPassword123!',
      }
      const first = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      assert.equal(first.status, 201)

      const second = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, businessName: 'Store Two' }),
      })
      assert.equal(second.status, 409)
      const body = await second.json()
      assert.equal(body.error.code, 'EMAIL_ALREADY_EXISTS')
    } finally {
      server.close()
    }
  })

  it('handles login, invalid credentials, inactive users, invalid JWTs, RBAC, and tenant isolation', async () => {
    const { app, store } = buildTestServer()
    const { server, baseUrl } = await startServer(app)

    try {
      // Register Business A owner
      const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: 'Biz A',
          fullName: 'Owner A',
          email: 'ownerA@example.com',
          password: 'PasswordA123!',
        }),
      })
      const regBody = await regRes.json()
      const ownerToken = regBody.data.token
      const realBizAId = regBody.data.user.businessId

      // Invalid password -> 401
      const badLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ownerA@example.com', password: 'WrongPassword' }),
      })
      assert.equal(badLogin.status, 401)

      // Valid login -> 200
      const goodLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'OWNERA@example.com', password: 'PasswordA123!' }),
      })
      assert.equal(goodLogin.status, 200)

      // GET /me with valid JWT -> 200
      const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      })
      assert.equal(meRes.status, 200)
      const meBody = await meRes.json()
      assert.equal(meBody.data.user.businessId, realBizAId)

      // GET /me with invalid JWT -> 401
      const badJwtRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: 'Bearer invalid.jwt.token' },
      })
      assert.equal(badJwtRes.status, 401)

      // Tenant isolation: client-supplied businessId cannot override req.auth.businessId
      const forgedBizId = new ObjectId().toString()
      const tenantRes = await fetch(`${baseUrl}/api/v1/test/admin-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ businessId: forgedBizId }),
      })
      assert.equal(tenantRes.status, 200)
      const tenantBody = await tenantRes.json()
      assert.equal(tenantBody.resolvedBusinessId, realBizAId)
      assert.notEqual(tenantBody.resolvedBusinessId, forgedBizId)

      // RBAC: viewer role cannot access owner/admin route -> 403
      const viewerId = new ObjectId()
      store.users.push({
        _id: viewerId,
        businessId: new ObjectId(realBizAId),
        fullName: 'Viewer A',
        email: 'viewer@example.com',
        passwordHash: store.users[0].passwordHash,
        role: 'viewer',
        isActive: true,
      })
      const viewerToken = jwt.sign(
        { sub: viewerId.toString(), businessId: realBizAId, role: 'viewer' },
        TEST_JWT_SECRET,
        { expiresIn: '1h' },
      )
      const rbacRes = await fetch(`${baseUrl}/api/v1/test/admin-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${viewerToken}`,
        },
      })
      assert.equal(rbacRes.status, 403)

      // Inactive user -> blocked at both login and JWT authentication -> 403
      store.users[0].isActive = false
      const inactiveLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ownerA@example.com', password: 'PasswordA123!' }),
      })
      assert.equal(inactiveLogin.status, 403)

      const inactiveJwt = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      })
      assert.equal(inactiveJwt.status, 403)
    } finally {
      server.close()
    }
  })

  it('rejects auth endpoints cleanly with 501 when DATA_SOURCE_MODE=temporary_demo', async () => {
    const { app } = buildTestServer('temporary_demo')
    const { server, baseUrl } = await startServer(app)

    try {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: 'secret' }),
      })
      assert.equal(res.status, 501)
      const body = await res.json()
      assert.equal(body.error.code, 'AUTH_REQUIRES_MONGODB')
    } finally {
      server.close()
    }
  })
})
