import { Router } from 'express'
import { authController } from '../controllers/authController.js'
import { authenticateJwt } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { loginSchema, registerSchema } from '../validators/authValidators.js'

export function createAuthRouter({
  controller = authController,
  authenticate = authenticateJwt,
} = {}) {
  const router = Router()

  router.post('/register', validateRequest({ body: registerSchema }), controller.register)
  router.post('/login', validateRequest({ body: loginSchema }), controller.login)
  router.get('/me', authenticate, controller.getMe)

  return router
}

export default createAuthRouter()
