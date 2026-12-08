import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { getDb, runInTransaction } from '../config/mongodb.js'
import { AppError } from '../utils/AppError.js'

const BCRYPT_SALT_ROUNDS = 12

function sanitizeUser(user, business = null) {
  return {
    id: String(user._id),
    businessId: String(user.businessId),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    ...(business
      ? {
          business: {
            id: String(business._id),
            name: business.name,
            industry: business.industry ?? null,
            reportingCurrency: business.reportingCurrency,
            timezone: business.timezone,
          },
        }
      : {}),
  }
}

export function createAuthService({
  runTx = runInTransaction,
  getDatabase = getDb,
  getConfig = () => env,
} = {}) {
  function assertAuthReady() {
    const cfg = getConfig()
    if (cfg.DATA_SOURCE_MODE !== 'mongodb') {
      throw new AppError(
        'Authentication endpoints require DATA_SOURCE_MODE=mongodb.',
        501,
        'AUTH_REQUIRES_MONGODB',
      )
    }
    if (!cfg.JWT_SECRET || cfg.JWT_SECRET.length < 32) {
      throw new AppError(
        'JWT configuration is incomplete on the server.',
        500,
        'JWT_NOT_CONFIGURED',
      )
    }
    return cfg
  }

  function signAccessToken(user, cfg) {
    return jwt.sign(
      {
        sub: String(user._id),
        businessId: String(user.businessId),
        role: user.role,
      },
      cfg.JWT_SECRET,
      { expiresIn: cfg.JWT_EXPIRES_IN || '7d' },
    )
  }

  return {
    async register(payload) {
      const cfg = assertAuthReady()
      const normalizedEmail = payload.email.trim().toLowerCase()
      const passwordHash = await bcrypt.hash(payload.password, BCRYPT_SALT_ROUNDS)

      const { business, user } = await runTx(async (session, db) => {
        const usersCol = db.collection('users')
        const businessesCol = db.collection('businesses')

        const existingUser = await usersCol.findOne(
          { email: normalizedEmail },
          { session },
        )
        if (existingUser) {
          throw new AppError(
            'An account with this email already exists.',
            409,
            'EMAIL_ALREADY_EXISTS',
          )
        }

        const now = new Date()
        const businessDoc = {
          name: payload.businessName.trim(),
          industry: payload.industry?.trim() || null,
          reportingCurrency: payload.reportingCurrency || 'USD',
          timezone: payload.timezone || 'UTC',
          createdAt: now,
          updatedAt: now,
        }

        const bizResult = await businessesCol.insertOne(businessDoc, { session })
        const businessId = bizResult.insertedId

        const userDoc = {
          businessId,
          fullName: payload.fullName.trim(),
          email: normalizedEmail,
          passwordHash,
          role: 'owner',
          isActive: true,
          createdAt: now,
          updatedAt: now,
        }

        try {
          const userResult = await usersCol.insertOne(userDoc, { session })
          return {
            business: { _id: businessId, ...businessDoc },
            user: { _id: userResult.insertedId, ...userDoc },
          }
        } catch (err) {
          if (err?.code === 11000) {
            throw new AppError(
              'An account with this email already exists.',
              409,
              'EMAIL_ALREADY_EXISTS',
            )
          }
          throw err
        }
      })

      const token = signAccessToken(user, cfg)
      return {
        token,
        user: sanitizeUser(user, business),
      }
    },

    async login({ email, password }) {
      const cfg = assertAuthReady()
      const normalizedEmail = email.trim().toLowerCase()
      const db = await getDatabase()

      const user = await db.collection('users').findOne({ email: normalizedEmail })
      if (!user) {
        throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS')
      }

      if (!user.isActive) {
        throw new AppError(
          'This user account is inactive.',
          403,
          'ACCOUNT_INACTIVE',
        )
      }

      const passwordMatches = await bcrypt.compare(password, user.passwordHash)
      if (!passwordMatches) {
        throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS')
      }

      const business = await db
        .collection('businesses')
        .findOne({ _id: user.businessId })

      const token = signAccessToken(user, cfg)
      return {
        token,
        user: sanitizeUser(user, business),
      }
    },

    async getProfile(authContext) {
      assertAuthReady()
      const db = await getDatabase()
      const { ObjectId } = await import('mongodb')

      let userObjectId
      let businessObjectId
      try {
        userObjectId = new ObjectId(authContext.userId)
        businessObjectId = new ObjectId(authContext.businessId)
      } catch {
        throw new AppError('Invalid authentication identity.', 401, 'INVALID_TOKEN')
      }

      const user = await db.collection('users').findOne({
        _id: userObjectId,
        businessId: businessObjectId,
      })

      if (!user || !user.isActive) {
        throw new AppError('User account not found or inactive.', 401, 'UNAUTHORIZED')
      }

      const business = await db
        .collection('businesses')
        .findOne({ _id: user.businessId })

      return sanitizeUser(user, business)
    },
  }
}

export const authService = createAuthService()
