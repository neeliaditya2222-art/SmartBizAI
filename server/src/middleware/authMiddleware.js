import jwt from 'jsonwebtoken'
import { ObjectId } from 'mongodb'
import { env } from '../config/env.js'
import { getDb } from '../config/mongodb.js'
import { AppError } from '../utils/AppError.js'

export function createAuthMiddleware({
  getDatabase = getDb,
  getConfig = () => env,
} = {}) {
  async function authenticateJwt(req, _res, next) {
    try {
      const cfg = getConfig()
      if (cfg.DATA_SOURCE_MODE !== 'mongodb') {
        return next(
          new AppError(
            'JWT authentication requires DATA_SOURCE_MODE=mongodb.',
            501,
            'AUTH_REQUIRES_MONGODB',
          ),
        )
      }

      const authHeader = req.headers.authorization || ''
      if (!authHeader.startsWith('Bearer ')) {
        return next(
          new AppError('Authentication token is required.', 401, 'UNAUTHORIZED'),
        )
      }

      const token = authHeader.slice(7).trim()
      if (!token) {
        return next(
          new AppError('Authentication token is required.', 401, 'UNAUTHORIZED'),
        )
      }

      let payload
      try {
        payload = jwt.verify(token, cfg.JWT_SECRET)
      } catch {
        return next(
          new AppError('Invalid or expired authentication token.', 401, 'INVALID_TOKEN'),
        )
      }

      let userObjectId
      try {
        userObjectId = new ObjectId(payload.sub)
      } catch {
        return next(new AppError('Invalid token subject.', 401, 'INVALID_TOKEN'))
      }

      const db = await getDatabase()
      const user = await db.collection('users').findOne({ _id: userObjectId })

      if (!user) {
        return next(new AppError('Authenticated user not found.', 401, 'UNAUTHORIZED'))
      }

      if (!user.isActive) {
        return next(
          new AppError('This user account is inactive.', 403, 'ACCOUNT_INACTIVE'),
        )
      }

      // Derive businessId and role strictly from the persisted user record, never client input.
      req.auth = {
        userId: String(user._id),
        businessId: String(user.businessId),
        role: user.role,
        email: user.email,
      }

      return next()
    } catch (err) {
      return next(err)
    }
  }

  function requireRole(...allowedRoles) {
    return (req, _res, next) => {
      if (!req.auth) {
        return next(
          new AppError('Authentication is required.', 401, 'UNAUTHORIZED'),
        )
      }
      if (!allowedRoles.includes(req.auth.role)) {
        return next(
          new AppError(
            'You do not have permission to perform this action.',
            403,
            'FORBIDDEN',
          ),
        )
      }
      return next()
    }
  }

  function requireWritableUser(req, _res, next) {
    if (req.auth?.role === 'demo' || req.auth?.email === 'demo@smartbizai.com') {
      return next(
        new AppError(
          'Demo account is read-only. Register a workspace to modify data.',
          403,
          'DEMO_READ_ONLY',
        ),
      )
    }
    return next()
  }

  return { authenticateJwt, requireRole, requireWritableUser }
}

export const { authenticateJwt, requireRole, requireWritableUser } = createAuthMiddleware()
