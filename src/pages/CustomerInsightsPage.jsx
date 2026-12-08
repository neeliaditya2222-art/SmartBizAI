import { Repeat, ShieldAlert, UserCheck, Users } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApiData } from '../hooks/useApiData'
import { dataService } from '../services/dataService'
import { formatCurrency, formatDate, formatNumber } from '../utils/formatters'
import { Badge } from '../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { KpiCard } from '../components/ui/KpiCard'
import { PageHeader } from '../components/ui/PageHeader'

const SEGMENT_BADGE = {
  'VIP Champions': 'primary',
  'Loyal Repeat': 'success',
  'Growth Potential': 'warning',
  'At-Risk': 'danger',
}

export function CustomerInsightsPage() {
  const { data, loading, error, reload } = useApiData(
    dataService.getCustomerData,
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Customer Insights"
          description="Cohort retention, repeat purchase behavior, RFM segmentation, and top customer accounts."
        />
        <LoadingState message="Loading customer insights..." />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Customer Insights" />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  const { overview, segments = [], purchasePatterns = [], customers = [] } = data

  if (!overview) {
    return (
      <div className="space-y-6">
        <PageHeader title="Customer Insights" />
        <EmptyState title="No customer analytics available" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Insights"
        description="Cohort retention, repeat purchase behavior, RFM segmentation, and top customer accounts."
      />

      {/* Customer Overview KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Customers"
          value={formatNumber(overview.totalCustomers)}
          changeLabel="Active buyer profiles"
          icon={Users}
          tone="primary"
        />
        <KpiCard
          title="Repeat Customers"
          value={formatNumber(overview.repeatCustomers)}
          changeLabel={`${overview.repeatRate}% repeat purchase rate`}
          icon={Repeat}
          tone="success"
        />
        <KpiCard
          title="Avg Customer LTV"
          value={formatCurrency(overview.avgCustomerLtv)}
          changeLabel="12-month trailing average"
          icon={UserCheck}
          tone="primary"
        />
        <KpiCard
          title="At-Risk Accounts"
          value={formatNumber(overview.churnRiskCount)}
          changeLabel="No purchase in 60+ days"
          icon={ShieldAlert}
          tone="danger"
        />
      </div>

      {/* Purchase Patterns & Segmentation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle subtitle="New customer acquisitions vs. repeat orders (H2 2026)">
              Customer Purchase Patterns
            </CardTitle>
            <Badge variant="success">Repeat Orders Leading</Badge>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={purchasePatterns}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="newCustomers" name="New Customers" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="repeatOrders" name="Repeat Orders" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle subtitle="Distribution across 1,840 customers">
              Customer Segmentation
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={segments}
                    dataKey="customers"
                    nameKey="segment"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {segments.map((entry) => (
                      <Cell key={entry.segment} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [formatNumber(value), 'Customers']}
                    contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3">
              {segments.map((seg) => (
                <div key={seg.segment} className="rounded-lg border border-slate-100 p-2.5 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {seg.segment}
                      </span>
                    </div>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatNumber(seg.customers)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {seg.revenueShare}% of revenue Â· Avg spend {formatCurrency(seg.avgSpend)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Customers Table */}
      <Card>
        <CardHeader>
          <CardTitle subtitle="Consistent customer IDs linked across order history">
            Top & Notable Customers
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Segment</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Preferred Category</th>
                <th className="px-5 py-3 text-right">Orders</th>
                <th className="px-5 py-3 text-right">Total Spent</th>
                <th className="px-5 py-3">Last Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {customers.map((customer) => (
                <tr key={customer.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {customer.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {customer.id} Â· {customer.email}
                    </p>
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={SEGMENT_BADGE[customer.segment] || 'default'}>
                      {customer.segment}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                    {customer.location}
                  </td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                    {customer.preferredCategory}
                  </td>
                  <td className="px-5 py-3 text-right font-medium text-slate-900 dark:text-white">
                    {customer.ordersCount}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-slate-900 dark:text-white">
                    {formatCurrency(customer.totalSpent)}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(customer.lastOrderDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

