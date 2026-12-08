import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Package, Search, XCircle } from 'lucide-react'
import { useApiData } from '../hooks/useApiData'
import { dataService } from '../services/dataService'
import { formatCurrency } from '../utils/formatters'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { KpiCard } from '../components/ui/KpiCard'
import { PageHeader } from '../components/ui/PageHeader'

const STATUS_VARIANTS = {
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'danger',
}

export function InventoryManagementPage() {
  const { data, loading, error, reload } = useApiData(
    dataService.getInventoryData,
  )
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')

  const products = useMemo(() => data?.items || [], [data])

  const categories = useMemo(
    () => ['All', ...new Set(products.map((p) => p.category))],
    [products],
  )

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((product) => {
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.id.toLowerCase().includes(q)
      const matchesCategory =
        categoryFilter === 'All' || product.category === categoryFilter
      const matchesStatus =
        statusFilter === 'All' || product.stockStatus === statusFilter
      return matchesSearch && matchesCategory && matchesStatus
    })
  }, [products, search, categoryFilter, statusFilter])

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Inventory Management"
          description="Monitor SKU availability, reorder thresholds, and stock health across your catalog."
        />
        <LoadingState message="Loading inventory levels..." />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Management" />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory Management" />
        <EmptyState title="No inventory items found" />
      </div>
    )
  }

  const summary = data.summary || {
    totalSkus: products.length,
    inStockCount: products.filter((p) => p.stockStatus === 'In Stock').length,
    lowStockCount: products.filter((p) => p.stockStatus === 'Low Stock').length,
    outOfStockCount: products.filter((p) => p.stockStatus === 'Out of Stock').length,
    totalUnitsOnHand: products.reduce((acc, p) => acc + p.stock, 0),
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Management"
        description="Monitor SKU availability, reorder thresholds, and stock health across your catalog."
      />

      {/* Inventory Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Active SKUs"
          value={String(summary.totalSkus)}
          changeLabel={`${summary.totalUnitsOnHand} total units on hand`}
          icon={Package}
          tone="primary"
        />
        <KpiCard
          title="Healthy Stock"
          value={String(summary.inStockCount)}
          changeLabel="Above reorder threshold"
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          title="Low Stock Alerts"
          value={String(summary.lowStockCount)}
          changeLabel="At or below reorder level"
          icon={AlertTriangle}
          tone="warning"
        />
        <KpiCard
          title="Out of Stock"
          value={String(summary.outOfStockCount)}
          changeLabel="Immediate restock required"
          icon={XCircle}
          tone="danger"
        />
      </div>

      {/* Search & Filter Toolbar + Table */}
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, SKU, or ID..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by stock status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="All">All Stock Statuses</option>
              <option value="In Stock">In Stock</option>
              <option value="Low Stock">Low Stock</option>
              <option value="Out of Stock">Out of Stock</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">SKU</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3 text-right">Unit Price</th>
                <th className="px-5 py-3 text-right">Available Qty</th>
                <th className="px-5 py-3 text-right">Reorder Level</th>
                <th className="px-5 py-3">Stock Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-500">
                    No inventory items match your current search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-slate-200/80 dark:border-slate-700"
                        />
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {product.name}
                          </p>
                          <p className="text-xs text-slate-400">{product.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {product.sku}
                    </td>
                    <td className="px-5 py-3">
                      <Badge>{product.category}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-slate-700 dark:text-slate-200">
                      {formatCurrency(product.price, 2)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-900 dark:text-white">
                      {product.stock}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-500 dark:text-slate-400">
                      {product.reorderLevel}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={STATUS_VARIANTS[product.stockStatus] || 'default'}>
                        {product.stockStatus}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

