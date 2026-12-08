import { z } from 'zod'
import { Router } from 'express'
import { getHealth } from '../controllers/healthController.js'
import { getDashboardOverview } from '../controllers/dashboardController.js'
import { getSalesOverview } from '../controllers/salesController.js'
import { getProductById, listProducts } from '../controllers/productsController.js'
import { getInventory } from '../controllers/inventoryController.js'
import { getOrderById, listOrders } from '../controllers/ordersController.js'
import { getCustomerById, getCustomersOverview } from '../controllers/customersController.js'
import { getFinanceOverview } from '../controllers/financeController.js'
import { getRecommendations } from '../controllers/recommendationsController.js'
import { getReports } from '../controllers/reportsController.js'
import {
  getAgentApprovals,
  getAgentQueries,
  getAgentQueryTrace,
  getAgentsOverview,
  postAgentQuery,
  postApprovalDecision,
  postRetryFailedSpecialists,
  postRetryStrategy,
} from '../controllers/agentsController.js'
import authRoutes from './authRoutes.js'
import { env } from '../config/env.js'
import { authenticateJwt, requireWritableUser } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import {
  customersQuerySchema,
  idParamSchema,
  inventoryQuerySchema,
  ordersQuerySchema,
  productsQuerySchema,
  recommendationsQuerySchema,
  reportsQuerySchema,
} from '../validators/queryValidators.js'

const router = Router()

function requireAuthInMongoMode(req, res, next) {
  if (env.DATA_SOURCE_MODE === 'mongodb') {
    return authenticateJwt(req, res, next)
  }
  return next()
}

// Health
router.get('/health', getHealth)

// Authentication
router.use('/auth', authRoutes)

// Dashboard
router.get('/dashboard/overview', requireAuthInMongoMode, getDashboardOverview)

// Sales
router.get('/sales', requireAuthInMongoMode, getSalesOverview)

// Products
router.get('/products', requireAuthInMongoMode, validateRequest({ query: productsQuerySchema }), listProducts)
router.get('/products/:id', requireAuthInMongoMode, validateRequest({ params: idParamSchema }), getProductById)

// Inventory
router.get('/inventory', requireAuthInMongoMode, validateRequest({ query: inventoryQuerySchema }), getInventory)

// Orders
router.get('/orders', requireAuthInMongoMode, validateRequest({ query: ordersQuerySchema }), listOrders)
router.get('/orders/:id', requireAuthInMongoMode, validateRequest({ params: idParamSchema }), getOrderById)

// Customers
router.get('/customers', requireAuthInMongoMode, validateRequest({ query: customersQuerySchema }), getCustomersOverview)
router.get('/customers/:id', requireAuthInMongoMode, validateRequest({ params: idParamSchema }), getCustomerById)

// Finance
router.get('/finance/overview', requireAuthInMongoMode, getFinanceOverview)

// Recommendations (Multi-Agent Demo)
router.get(
  '/recommendations',
  requireAuthInMongoMode,
  validateRequest({ query: recommendationsQuerySchema }),
  getRecommendations,
)

// Reports
router.get('/reports', requireAuthInMongoMode, validateRequest({ query: reportsQuerySchema }), getReports)

const agentQueryBodySchema = z.object({
  question: z.string().trim().min(1, 'question is required').max(2000),
})

const approvalDecisionBodySchema = z.object({
  decision: z.enum(['approved', 'rejected']),
})

const approvalsQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'expired']).optional(),
})

// Agents (Multi-Agent Demo)
router.get('/agents', requireAuthInMongoMode, getAgentsOverview)
router.post(
  '/agents/query',
  requireAuthInMongoMode,
  validateRequest({ body: agentQueryBodySchema }),
  postAgentQuery,
)
router.get('/agents/queries', requireAuthInMongoMode, getAgentQueries)
router.get('/agents/queries/:queryId', requireAuthInMongoMode, getAgentQueryTrace)
router.post('/agents/queries/:queryId/retry-failed', requireAuthInMongoMode, postRetryFailedSpecialists)
router.post('/agents/queries/:queryId/retry-strategy', requireAuthInMongoMode, postRetryStrategy)
router.get(
  '/agents/recommendations',
  requireAuthInMongoMode,
  validateRequest({ query: recommendationsQuerySchema }),
  getRecommendations,
)
router.post('/data/upload', requireAuthInMongoMode, requireWritableUser, uploadBusinessData)

router.get(
  '/agents/approvals',
  requireAuthInMongoMode,
  validateRequest({ query: approvalsQuerySchema }),
  getAgentApprovals,
)
router.post(
  '/agents/approvals/:approvalId/decision',
  requireAuthInMongoMode,
  requireWritableUser,
  validateRequest({ body: approvalDecisionBodySchema }),
  postApprovalDecision,
)

import { uploadBusinessData } from '../controllers/uploadController.js'

export default router
