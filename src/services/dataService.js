// Service layer connecting the frontend to the SmartBiz AI Express API,
// with automatic fallback to local demonstration data if the backend is unavailable.

import { apiClient } from '../utils/apiClient'
import { PRODUCT_IMAGES } from '../assets/productImages'
import { PRODUCTS, getStockStatus } from '../data/products'
import {
  CUSTOMERS,
  CUSTOMER_OVERVIEW,
  CUSTOMER_SEGMENTS,
  PURCHASE_PATTERNS,
} from '../data/customers'
import {
  MONTHLY_PERFORMANCE,
  CATEGORY_PERFORMANCE,
  EXPENSE_CATEGORIES,
  RECENT_ORDERS,
  BUSINESS_KPIS,
} from '../data/orders'
import { AGENTS, AGENT_WORKFLOW_STEPS } from '../data/agents'
import { AI_RECOMMENDATIONS } from '../data/recommendations'
import { REPORT_TEMPLATES } from '../data/reports'

function attachProductImage(product) {
  return {
    ...product,
    image: product.image || PRODUCT_IMAGES[product.id] || '',
  }
}

async function fetchWithDemoFallback(endpoint, { params, signal, transform, getFallback }) {
  try {
    const response = await apiClient.get(endpoint, { params, signal })
    const raw = response.data
    const data = transform ? transform(raw) : raw
    return {
      data,
      source: 'api',
      error: null,
    }
  } catch (err) {
    // If React unmounted / aborted the request, let the caller ignore it.
    if (signal?.aborted) {
      throw err
    }

    // Never hide authentication/authorization errors behind demo fallback.
    if (err?.status === 401 || err?.status === 403) {
      throw err
    }

    return {
      data: getFallback(),
      source: 'demo',
      error: err?.message || 'Backend API unavailable.',
    }
  }
}

export const dataService = {
  async login(credentials) {
    const response = await apiClient.post('/auth/login', credentials, { skipAuthEvent: true })
    return response.data
  },

  async register(payload) {
    const response = await apiClient.post('/auth/register', payload, { skipAuthEvent: true })
    return response.data
  },

  async getMe({ signal } = {}) {
    const response = await apiClient.get('/auth/me', { signal })
    return response.data.user
  },

  async checkHealth({ signal } = {}) {
    return fetchWithDemoFallback('/health', {
      signal,
      getFallback: () => ({
        status: 'offline',
        service: 'smartbizai-api',
        dataSourceMode: 'local_demo_fallback',
      }),
    })
  },

  async getOverviewData({ signal } = {}) {
    return fetchWithDemoFallback('/dashboard/overview', {
      signal,
      transform: (raw) => ({
        ...raw,
        topSellingProducts: (raw.topSellingProducts || []).map(attachProductImage),
        lowStockProducts: (raw.lowStockProducts || []).map(attachProductImage),
      }),
      getFallback: () => {
        const lowStockProducts = PRODUCTS.filter((p) => p.stock <= p.reorderLevel)
        const topSellingProducts = [...PRODUCTS]
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 5)

        return {
          kpis: {
            ...BUSINESS_KPIS,
            lowStockCount: lowStockProducts.length,
          },
          monthlyPerformance: MONTHLY_PERFORMANCE,
          categoryPerformance: CATEGORY_PERFORMANCE,
          recentOrders: RECENT_ORDERS,
          topSellingProducts,
          lowStockProducts,
          recentInsights: AI_RECOMMENDATIONS.slice(0, 3),
          agents: AGENTS,
        }
      },
    })
  },

  async getSalesData({ signal } = {}) {
    return fetchWithDemoFallback('/sales', {
      signal,
      transform: (raw) => ({
        ...raw,
        topProducts: (raw.topProducts || []).map(attachProductImage),
      }),
      getFallback: () => ({
        kpis: BUSINESS_KPIS,
        monthlyPerformance: MONTHLY_PERFORMANCE,
        categoryPerformance: CATEGORY_PERFORMANCE,
        topProducts: [...PRODUCTS].sort((a, b) => b.revenue - a.revenue),
        recentOrders: RECENT_ORDERS,
      }),
    })
  },

  async getProducts({ category, search, signal } = {}) {
    return fetchWithDemoFallback('/products', {
      params: { category, search },
      signal,
      transform: (raw) => (raw || []).map(attachProductImage),
      getFallback: () =>
        PRODUCTS.map((product) => ({
          ...product,
          stockStatus: getStockStatus(product),
        })),
    })
  },

  async getInventoryData({ category, status, search, signal } = {}) {
    return fetchWithDemoFallback('/inventory', {
      params: { category, status, search },
      signal,
      transform: (raw) => ({
        summary: raw.summary,
        items: (raw.items || []).map(attachProductImage),
      }),
      getFallback: () => {
        const items = PRODUCTS.map((product) => ({
          ...product,
          stockStatus: getStockStatus(product),
        }))
        return {
          summary: {
            totalSkus: items.length,
            inStockCount: items.filter((i) => i.stockStatus === 'In Stock').length,
            lowStockCount: items.filter((i) => i.stockStatus === 'Low Stock').length,
            outOfStockCount: items.filter((i) => i.stockStatus === 'Out of Stock').length,
            totalUnitsOnHand: items.reduce((acc, i) => acc + i.stock, 0),
          },
          items,
        }
      },
    })
  },

  async getOrders({ status, category, signal } = {}) {
    return fetchWithDemoFallback('/orders', {
      params: { status, category },
      signal,
      getFallback: () => RECENT_ORDERS,
    })
  },

  async getFinanceData({ signal } = {}) {
    return fetchWithDemoFallback('/finance/overview', {
      signal,
      getFallback: () => ({
        kpis: BUSINESS_KPIS,
        monthlyPerformance: MONTHLY_PERFORMANCE,
        expenseCategories: EXPENSE_CATEGORIES,
      }),
    })
  },

  async getCustomerData({ segment, search, signal } = {}) {
    return fetchWithDemoFallback('/customers', {
      params: { segment, search },
      signal,
      getFallback: () => ({
        overview: CUSTOMER_OVERVIEW,
        segments: CUSTOMER_SEGMENTS,
        purchasePatterns: PURCHASE_PATTERNS,
        customers: CUSTOMERS,
      }),
    })
  },

  async getAgentsData({ signal } = {}) {
    return fetchWithDemoFallback('/agents', {
      signal,
      getFallback: () => ({
        orchestrationMode: 'demonstration_only',
        agents: AGENTS,
        workflowSteps: AGENT_WORKFLOW_STEPS,
      }),
    })
  },

  async getRecommendations({ priority, signal } = {}) {
    return fetchWithDemoFallback('/agents/recommendations', {
      params: { priority },
      signal,
      getFallback: () => AI_RECOMMENDATIONS,
    })
  },

  async runAgentQuery(question, { signal } = {}) {
    const response = await apiClient.post('/agents/query', { question }, { signal, timeoutMs: 90000 })
    return response.data
  },

  async getAgentQueries({ signal } = {}) {
    return fetchWithDemoFallback('/agents/queries', {
      signal,
      getFallback: () => [],
    })
  },

  async getAgentQueryTrace(queryId, { signal } = {}) {
    const response = await apiClient.get(`/agents/queries/${queryId}`, { signal })
    return response.data
  },

  async retryFailedAgents(queryId, { signal } = {}) {
    const response = await apiClient.post(
      `/agents/queries/${queryId}/retry-failed`,
      {},
      { signal, timeoutMs: 90000 },
    )
    return response.data
  },

  async retryStrategy(queryId, { signal } = {}) {
    const response = await apiClient.post(
      `/agents/queries/${queryId}/retry-strategy`,
      {},
      { signal, timeoutMs: 90000 },
    )
    return response.data
  },

  async getAgentApprovals({ status, signal } = {}) {
    return fetchWithDemoFallback('/agents/approvals', {
      params: status ? { status } : undefined,
      signal,
      getFallback: () => [],
    })
  },

  async reviewAgentApproval(approvalId, decision, { signal } = {}) {
    const response = await apiClient.post(
      `/agents/approvals/${approvalId}/decision`,
      { decision },
      { signal },
    )
    return response.data
  },

  async getReports({ category, signal } = {}) {
    return fetchWithDemoFallback('/reports', {
      params: { category },
      signal,
      getFallback: () => REPORT_TEMPLATES,
    })
  },
}
