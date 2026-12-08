import { CreditCard, DollarSign, PiggyBank, Receipt } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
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
import { formatCompactCurrency, formatCurrency } from '../utils/formatters'
import { Badge } from '../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { KpiCard } from '../components/ui/KpiCard'
import { PageHeader } from '../components/ui/PageHeader'

export function FinanceExpensesPage() {
  const { data, loading, error, reload } = useApiData(
    dataService.getFinanceData,
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Finance & Expenses"
          description="Clear separation of gross revenue, cost of goods sold, operating costs, and estimated net profit."
        />
        <LoadingState message="Loading financial overview..." />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Finance & Expenses" />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  const { kpis, monthlyPerformance = [], expenseCategories = [] } = data

  if (!kpis) {
    return (
      <div className="space-y-6">
        <PageHeader title="Finance & Expenses" />
        <EmptyState title="No financial records available" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & Expenses"
        description="Clear separation of gross revenue, cost of goods sold, operating costs, and estimated net profit."
      />

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Gross Revenue"
          value={formatCurrency(kpis.totalRevenue)}
          change={kpis.revenueGrowth}
          icon={DollarSign}
          tone="primary"
        />
        <KpiCard
          title="Total Expenses (COGS + OpEx)"
          value={formatCurrency(kpis.totalExpenses)}
          changeLabel="69.2% of gross revenue"
          icon={Receipt}
          tone="danger"
        />
        <KpiCard
          title="Operating Costs (Excl. COGS)"
          value={formatCurrency(kpis.operatingCosts)}
          changeLabel="Marketing, fulfillment, payroll & SaaS"
          icon={CreditCard}
          tone="warning"
        />
        <KpiCard
          title="Estimated Net Profit"
          value={formatCurrency(kpis.netProfit)}
          change={kpis.profitGrowth}
          icon={PiggyBank}
          tone="success"
        />
      </div>

      {/* Revenue vs Expenses vs Profit Chart */}
      <Card>
        <CardHeader>
          <CardTitle subtitle="Monthly comparison of Gross Revenue, Total Expenses, and Net Profit">
            Revenue, Costs & Profit Trends
          </CardTitle>
          <Badge variant="success">30.8% Net Profit Margin</Badge>
        </CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyPerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v) => formatCompactCurrency(v)}
                tick={{ fontSize: 12, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value, name) => [formatCurrency(value), name]}
                contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="revenue" name="Gross Revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Total Expenses" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="profit" name="Net Profit" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Expense Categories & Net Profit Margin Line */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle subtitle="Breakdown of $334,210 total annual expenses">
              Expense Categories
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 items-center gap-6 sm:grid-cols-2">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseCategories}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {expenseCategories.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Expense']}
                    contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3">
              {expenseCategories.map((cat) => (
                <div key={cat.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {cat.name}
                      </span>
                    </div>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(cat.amount)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${cat.share}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle subtitle="Monthly estimated net profit trajectory">
              Net Profit Trend
            </CardTitle>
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
                  dot={{ r: 3.5, fill: '#16A34A' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

