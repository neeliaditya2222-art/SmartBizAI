import { BarChart3, DollarSign, ShoppingBag, TrendingUp } from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApiData } from '../hooks/useApiData'
import { dataService } from '../services/dataService'
import { formatCompactCurrency, formatCurrency, formatNumber } from '../utils/formatters'
import { Badge } from '../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { KpiCard } from '../components/ui/KpiCard'
import { PageHeader } from '../components/ui/PageHeader'

export function SalesAnalyticsPage() {
  const { data, loading, error, reload } = useApiData(
    dataService.getSalesData,
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Sales Analytics"
          description="Revenue velocity, order volume trends, category mix, and SKU-level sales performance."
        />
        <LoadingState message="Loading sales analytics..." />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Sales Analytics" />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  const { kpis, monthlyPerformance = [], categoryPerformance = [], topProducts = [] } = data

  if (!kpis) {
    return (
      <div className="space-y-6">
        <PageHeader title="Sales Analytics" />
        <EmptyState title="No sales data available" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Analytics"
        description="Revenue velocity, order volume trends, category mix, and SKU-level sales performance."
      />

      {/* Sales Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Gross Revenue (FY 2026)"
          value={formatCurrency(kpis.totalRevenue)}
          change={kpis.revenueGrowth}
          icon={DollarSign}
          tone="primary"
        />
        <KpiCard
          title="Completed Orders"
          value={formatNumber(kpis.totalOrders)}
          change={kpis.ordersGrowth}
          icon={ShoppingBag}
          tone="success"
        />
        <KpiCard
          title="Average Order Value"
          value={formatCurrency(kpis.averageOrderValue, 2)}
          change={kpis.aovGrowth}
          icon={TrendingUp}
          tone="primary"
        />
        <KpiCard
          title="Top Category"
          value="Peripherals"
          changeLabel="$145,020 revenue Â· 1,080 orders"
          icon={BarChart3}
          tone="neutral"
        />
      </div>

      {/* Revenue & Order Trends */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle subtitle="Monthly revenue trajectory across 2026">
              Revenue Chart
            </CardTitle>
            <Badge variant="primary">Peak: Dec ($53.5k)</Badge>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyPerformance}>
                <defs>
                  <linearGradient id="salesRevGrad" x1="0" y1="0" x2="0" y2="1">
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
                  fill="url(#salesRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle subtitle="Monthly order count progression">
              Order Trends
            </CardTitle>
            <Badge variant="success">+58.8% Jan â†’ Dec</Badge>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [formatNumber(value), 'Orders']}
                  contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="orders"
                  stroke="#16A34A"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#16A34A' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Category Performance & Product Performance Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle subtitle="Revenue contribution by product category">
              Category Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryPerformance} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => formatCompactCurrency(v)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={86}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Revenue']}
                    contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                  />
                  <Bar dataKey="revenue" radius={[0, 6, 6, 0]}>
                    {categoryPerformance.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              {categoryPerformance.map((cat) => (
                <div key={cat.category} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {cat.category}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {formatCurrency(cat.revenue)} Â· {cat.margin}% margin
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle subtitle="All 10 SKUs ranked by generated revenue">
              Product Performance
            </CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">Unit Price</th>
                  <th className="px-5 py-3 text-right">Units Sold</th>
                  <th className="px-5 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {topProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="h-9 w-9 shrink-0 rounded-lg border border-slate-200/80 dark:border-slate-700"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {product.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {product.sku}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Badge>{product.category}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-300">
                      {formatCurrency(product.price, 2)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-700 dark:text-slate-200">
                      {formatNumber(Math.round(product.unitsSold))}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(product.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}

