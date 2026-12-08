// PostgreSQL / Supabase Repository Adapter (Phase 3D Integration Point)
// Implements the exact same method contract as businessDataRepository.js
// so DATA_SOURCE_MODE=postgres can be enabled in Phase 3D without modifying
// Express controllers, services, or frontend API contracts.

import { AppError } from '../utils/AppError.js'

function notConfigured(methodName) {
  return new AppError(
    `PostgreSQL repository method '${methodName}' is not connected yet (Phase 3D).`,
    501,
    'POSTGRES_NOT_CONFIGURED',
  )
}

export const postgresBusinessRepository = {
  async getProducts() {
    throw notConfigured('getProducts')
  },
  async getProductById() {
    throw notConfigured('getProductById')
  },
  async getOrders() {
    throw notConfigured('getOrders')
  },
  async getOrderById() {
    throw notConfigured('getOrderById')
  },
  async getCustomers() {
    throw notConfigured('getCustomers')
  },
  async getCustomerById() {
    throw notConfigured('getCustomerById')
  },
  async getCustomerOverview() {
    throw notConfigured('getCustomerOverview')
  },
  async getCustomerSegments() {
    throw notConfigured('getCustomerSegments')
  },
  async getPurchasePatterns() {
    throw notConfigured('getPurchasePatterns')
  },
  async getMonthlyPerformance() {
    throw notConfigured('getMonthlyPerformance')
  },
  async getCategoryPerformance() {
    throw notConfigured('getCategoryPerformance')
  },
  async getExpenseCategories() {
    throw notConfigured('getExpenseCategories')
  },
  async getBusinessKpis() {
    throw notConfigured('getBusinessKpis')
  },
  async getAgents() {
    throw notConfigured('getAgents')
  },
  async getAgentWorkflow() {
    throw notConfigured('getAgentWorkflow')
  },
  async getRecommendations() {
    throw notConfigured('getRecommendations')
  },
  async getReports() {
    throw notConfigured('getReports')
  },
}
