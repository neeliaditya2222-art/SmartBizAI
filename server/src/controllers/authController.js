import { authService } from '../services/authService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export function createAuthController(service = authService) {
  return {
    async register(req, res, next) {
      try {
        const result = await service.register(req.validatedBody)
        return sendSuccess(res, result, { authMode: 'jwt' }, 201)
      } catch (err) {
        return next(err)
      }
    },

    async login(req, res, next) {
      try {
        const result = await service.login(req.validatedBody)
        return sendSuccess(res, result, { authMode: 'jwt' }, 200)
      } catch (err) {
        return next(err)
      }
    },

    async getMe(req, res, next) {
      try {
        const user = await service.getProfile(req.auth)
        return sendSuccess(res, { user }, { authMode: 'jwt' }, 200)
      } catch (err) {
        return next(err)
      }
    },
  }
}

export const authController = createAuthController()
