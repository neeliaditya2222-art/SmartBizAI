import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { UploadDataModal } from '../components/ui/UploadDataModal'
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  DollarSign,
  Package,
  ShoppingBag,
  TrendingUp,
  Upload,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApiData } from '../hooks/useApiData'
import { dataService } from '../services/dataService'
import { formatCompactCurrency, formatCurrency, formatDate, formatNumber } from '../utils/formatters'
import { Badge } from '../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { KpiCard } from '../components/ui/KpiCard'
import { PageHeader } from '../components/ui/PageHeader'

const ORDER_STATUS_VARIANT = {
  Delivered: 'success',
  Shipped: 'primary',
  Processing: 'warning',
  Pending: 'default',
}

export function OverviewPage() {
  const { user } = useAuth()
  const isDemoUser = user?.role === 'demo' || user?.email === 'demo@smartbizai.com'
  const [uploadOpen, setUploadOpen] = useState(false)
  const { data, loading, error, reload } = useApiData(
    dataService.getOverviewData,
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Executive Overview"
          description="A clear view of your revenue, inventory, finances, and business performance."
        />
        <LoadingState message="Loading executive overview from SmartBiz AI API..." />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Executive Overview" />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  const {
    kpis,
    monthlyPerformance = [],
    categoryPerformance = [],
    recentOrders = [],
    topSellingProducts = [],
    lowStockProducts = [],
    recentInsights = [],
  } = data

  if (!kpis) {
    return (
      <div className="space-y-6">
        <PageHeader title="Executive Overview" />
        <EmptyState title="No overview metrics available" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        description="Key business metrics across revenue, orders, inventory, and profitability."
        actions={
          <>
            <Link
              to="/command-center"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              <Bot className="h-4 w-4" />
              Open AI Command Center
            </Link>
            {!isDemoUser && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-4 w-4" />
                Upload Data
              </button>
            )}
            <Link
              to="/reports"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Export Reports
            </Link>
          </>
        }
      />

      {isDemoUser && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-xs font-medium text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
          Demonstration Mode (Read-Only): Viewing the imported{' '}
          <span className="font-semibold">theLook Fictional Dataset</span> — not live retailer data.
        </div>
      )}

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          title="Total Revenue"
          value={formatCurrency(kpis.totalRevenue)}
          change={kpis.revenueGrowth}
          icon={DollarSign}
          tone="primary"
        />
        <KpiCard
          title="Total Orders"
          value={formatNumber(kpis.totalOrders)}
          change={kpis.ordersGrowth}
          icon={ShoppingBag}
          tone="success"
        />
        <KpiCard
          title="Net Profit"
          value={formatCurrency(kpis.netProfit)}
          change={kpis.profitGrowth}
          icon={TrendingUp}
          tone="success"
        />
        <KpiCard
          title="Average Order Value"
          value={formatCurrency(kpis.averageOrderValue, 2)}
          change={kpis.aovGrowth}
          icon={Package}
          tone="primary"
        />
        <KpiCard
          title="Low Stock Products"
          value={String(kpis.lowStockCount)}
          changeLabel="1 out of stock Â· 2 below reorder"
          icon={AlertTriangle}
          tone="warning"
        />
      </div>

      {/* Charts Row 1: Revenue Trends & Sales Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle subtitle="Monthly gross revenue across FY 2026">
              Revenue Trends
            </CardTitle>
            <Badge variant="primary">+14.8% YoY</Badge>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyPerformance}>
                <defs>
                  <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v)}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(value), 'Revenue']}
                  contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#revGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle subtitle="Monthly order volume progression">
              Sales Performance (Orders)
            </CardTitle>
            <Badge variant="success">3,420 Total Orders</Badge>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [formatNumber(value), 'Orders']}
                  contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                />
                <Bar dataKey="orders" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Orders by Category & Monthly Profit Trends */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle subtitle="Share of 3,420 orders across product categories">
              Orders by Category
            </CardTitle>
            <Link
              to="/sales"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryPerformance}
                    dataKey="orders"
                    nameKey="category"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {categoryPerformance.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [formatNumber(value), 'Orders']}
                    contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5">
              {categoryPerformance.map((item) => (
                <div key={item.category} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.category}
                    </span>
                  </div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatNumber(item.orders)} orders
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle subtitle="Monthly net profit after COGS & operating costs">
              Monthly Profit Trends
            </CardTitle>
            <Badge variant="success">30.8% Net Margin</Badge>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v)}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(value), 'Net Profit']}
                  contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  stroke="#16A34A"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#16A34A' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders & Top-Selling Products */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle subtitle="Latest customer transactions">Recent Orders</CardTitle>
            <Link
              to="/sales"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentOrders.slice(0, 6).map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {order.id}
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">
                      {order.customerName}
                    </td>
                    <td className="max-w-[200px] truncate px-5 py-3 text-slate-600 dark:text-slate-400">
                      {order.productName}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(order.date)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(order.total, 2)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={ORDER_STATUS_VARIANT[order.status] || 'default'}>
                        {order.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle subtitle="Ranked by FY 2026 revenue">Top-Selling Products</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {topSellingProducts.map((product) => (
              <div key={product.id} className="flex items-center gap-3">
                <img
                  src={product.image}
                  alt={product.name}
                  className="h-11 w-11 shrink-0 rounded-lg border border-slate-200/80 object-cover dark:border-slate-700"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {product.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatNumber(Math.round(product.unitsSold))} units Â· {product.category}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-slate-900 dark:text-white">
                  {formatCompactCurrency(product.revenue)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Low-Stock Alerts and Business Insights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle subtitle="SKUs at or below reorder threshold">
              Low-Stock Alerts
            </CardTitle>
            <Link
              to="/inventory"
              className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {lowStockProducts.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-9 w-9 shrink-0 rounded-md"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      SKU: {item.sku} Â· Reorder at {item.reorderLevel}
                    </p>
                  </div>
                </div>
                <Badge variant={item.stock === 0 ? 'danger' : 'warning'}>
                  {item.stock === 0 ? 'Out (0)' : `${item.stock} left`}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle subtitle="Actionable opportunities for your business">
              Business Insights
            </CardTitle>
            <Link
              to="/recommendations"
              className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentInsights.map((insight) => (
              <div
                key={insight.id}
                className="rounded-lg border border-slate-100 p-3 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={insight.priority === 'High' ? 'danger' : 'warning'}>
                    {insight.priority} Priority
                  </Badge>
                  <span className="text-[11px] text-slate-400">
                    Confidence: {insight.confidence}%
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {insight.title}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                  {insight.expectedImpact}
                </p>
              </div>
            ))}
          </CardContent>
        </Card></div>
      <UploadDataModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={reload}
      />
    </div>
  )
}



