// Temporary data repository adapter.
// Replace this implementation with PostgreSQL / Supabase queries in Phase 3
// without modifying controllers or routes.

import {
  DEMO_AGENTS,
  DEMO_AGENT_WORKFLOW_STEPS,
  DEMO_BUSINESS_KPIS,
  DEMO_CATEGORY_PERFORMANCE,
  DEMO_CUSTOMERS,
  DEMO_CUSTOMER_OVERVIEW,
  DEMO_CUSTOMER_SEGMENTS,
  DEMO_EXPENSE_CATEGORIES,
  DEMO_MONTHLY_PERFORMANCE,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_PURCHASE_PATTERNS,
  DEMO_RECOMMENDATIONS,
  DEMO_REPORTS,
} from '../data/demoDataset.js'

export const businessDataRepository = {
  async getProducts() {
    return DEMO_PRODUCTS
  },

  async getProductById(id) {
    return DEMO_PRODUCTS.find((p) => p.id === id) ?? null
  },

  async getOrders() {
    return DEMO_ORDERS
  },

  async getOrderById(id) {
    return DEMO_ORDERS.find((o) => o.id === id) ?? null
  },

  async getCustomers() {
    return DEMO_CUSTOMERS
  },

  async getCustomerById(id) {
    return DEMO_CUSTOMERS.find((c) => c.id === id) ?? null
  },

  async getCustomerOverview() {
    return DEMO_CUSTOMER_OVERVIEW
  },

  async getCustomerSegments() {
    return DEMO_CUSTOMER_SEGMENTS
  },

  async getPurchasePatterns() {
    return DEMO_PURCHASE_PATTERNS
  },

  async getMonthlyPerformance() {
    return DEMO_MONTHLY_PERFORMANCE
  },

  async getCategoryPerformance() {
    return DEMO_CATEGORY_PERFORMANCE
  },

  async getExpenseCategories() {
    return DEMO_EXPENSE_CATEGORIES
  },

  async getBusinessKpis() {
    return DEMO_BUSINESS_KPIS
  },

  async getAgents() {
    return DEMO_AGENTS
  },

  async getAgentWorkflow() {
    return DEMO_AGENT_WORKFLOW_STEPS
  },

  async getRecommendations() {
    return DEMO_RECOMMENDATIONS
  },

  async getReports() {
    return DEMO_REPORTS
  },
}
