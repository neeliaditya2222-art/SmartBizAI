import { getActiveRepository } from '../repositories/repositoryFactory.js'
import { AppError } from '../utils/AppError.js'

function computeStockStatus(product) {
  if (product.stock === 0) return 'Out of Stock'
  if (product.stock <= product.reorderLevel) return 'Low Stock'
  return 'In Stock'
}

export function createBusinessService(getRepo = getActiveRepository) {
  return {
    async getDashboardOverview({ businessId } = {}) {
      const repo = getRepo()
      const [
        kpis,
        monthlyPerformance,
        categoryPerformance,
        recentOrders,
        products,
        recommendations,
        agents,
      ] = await Promise.all([
        repo.getBusinessKpis(businessId),
        repo.getMonthlyPerformance(businessId),
        repo.getCategoryPerformance(businessId),
        repo.getOrders(businessId),
        repo.getProducts(businessId),
        repo.getRecommendations(businessId),
        repo.getAgents(),
      ])

      const lowStockProducts = products.filter((p) => p.stock <= p.reorderLevel)
      const topSellingProducts = [...products]
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5)

      return {
        kpis: {
          ...kpis,
          lowStockCount: lowStockProducts.length,
        },
        monthlyPerformance,
        categoryPerformance,
        recentOrders,
        topSellingProducts,
        lowStockProducts,
        recentInsights: recommendations.slice(0, 3),
        agents,
      }
    },

    async getSalesOverview({ businessId } = {}) {
      const repo = getRepo()
      const [kpis, monthlyPerformance, categoryPerformance, products, recentOrders] =
        await Promise.all([
          repo.getBusinessKpis(businessId),
          repo.getMonthlyPerformance(businessId),
          repo.getCategoryPerformance(businessId),
          repo.getProducts(businessId),
          repo.getOrders(businessId),
        ])

      return {
        kpis,
        monthlyPerformance,
        categoryPerformance,
        topProducts: [...products].sort((a, b) => b.revenue - a.revenue),
        recentOrders,
      }
    },

    async getProducts({ businessId, category, search } = {}) {
      const repo = getRepo()
      const products = await repo.getProducts(businessId)
      const q = search?.toLowerCase()

      return products
        .map((p) => ({ ...p, stockStatus: computeStockStatus(p) }))
        .filter((p) => {
          const matchesCat =
            !category || category === 'All' || p.category.toLowerCase() === category.toLowerCase()
          const matchesSearch =
            !q ||
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q)
          return matchesCat && matchesSearch
        })
    },

    async getProductById(id, { businessId } = {}) {
      const repo = getRepo()
      const product = await repo.getProductById(id, businessId)
      if (!product) {
        throw new AppError(`Product not found: ${id}`, 404, 'PRODUCT_NOT_FOUND')
      }
      return { ...product, stockStatus: computeStockStatus(product) }
    },

    async getInventory({ businessId, category, status, search } = {}) {
      const items = await this.getProducts({ businessId, category, search })
      const filtered = items.filter((item) => {
        if (!status || status === 'All') return true
        return item.stockStatus === status
      })

      return {
        summary: {
          totalSkus: items.length,
          inStockCount: items.filter((i) => i.stockStatus === 'In Stock').length,
          lowStockCount: items.filter((i) => i.stockStatus === 'Low Stock').length,
          outOfStockCount: items.filter((i) => i.stockStatus === 'Out of Stock').length,
          totalUnitsOnHand: items.reduce((acc, i) => acc + i.stock, 0),
        },
        items: filtered,
      }
    },

    async getOrders({ businessId, status, category } = {}) {
      const repo = getRepo()
      const orders = await repo.getOrders(businessId)
      return orders.filter((order) => {
        const matchesStatus = !status || status === 'All' || order.status === status
        const matchesCategory =
          !category || category === 'All' || order.category.toLowerCase() === category.toLowerCase()
        return matchesStatus && matchesCategory
      })
    },

    async getOrderById(id, { businessId } = {}) {
      const repo = getRepo()
      const order = await repo.getOrderById(id, businessId)
      if (!order) {
        throw new AppError(`Order not found: ${id}`, 404, 'ORDER_NOT_FOUND')
      }
      return order
    },

    async getCustomers({ businessId, segment, search } = {}) {
      const repo = getRepo()
      const [overview, segments, purchasePatterns, customers] = await Promise.all([
        repo.getCustomerOverview(businessId),
        repo.getCustomerSegments(businessId),
        repo.getPurchasePatterns(businessId),
        repo.getCustomers(businessId),
      ])

      const q = search?.toLowerCase()
      const filteredCustomers = customers.filter((c) => {
        const matchesSegment = !segment || segment === 'All' || c.segment === segment
        const matchesSearch =
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
        return matchesSegment && matchesSearch
      })

      return {
        overview,
        segments,
        purchasePatterns,
        customers: filteredCustomers,
      }
    },

    async getCustomerById(id, { businessId } = {}) {
      const repo = getRepo()
      const customer = await repo.getCustomerById(id, businessId)
      if (!customer) {
        throw new AppError(`Customer not found: ${id}`, 404, 'CUSTOMER_NOT_FOUND')
      }
      return customer
    },

    async getFinanceOverview({ businessId } = {}) {
      const repo = getRepo()
      const [kpis, monthlyPerformance, expenseCategories] = await Promise.all([
        repo.getBusinessKpis(businessId),
        repo.getMonthlyPerformance(businessId),
        repo.getExpenseCategories(businessId),
      ])

      return {
        kpis,
        monthlyPerformance,
        expenseCategories,
      }
    },

    async getReports({ businessId, category } = {}) {
      const repo = getRepo()
      const reports = await repo.getReports(businessId)
      if (!category || category === 'All') return reports
      return reports.filter((r) => r.category.toLowerCase() === category.toLowerCase())
    },
  }
}

export const businessService = createBusinessService()
