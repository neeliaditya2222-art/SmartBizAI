import {
  BarChart3,
  Package,
  Wallet,
  Users,
  Lightbulb,
} from 'lucide-react'
import { useApiData } from '../hooks/useApiData'
import { dataService } from '../services/dataService'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { PageHeader } from '../components/ui/PageHeader'

const BUSINESS_AREAS = [
  {
    agentId: 'agent-sales',
    title: 'Sales Performance',
    description: 'Understand revenue trends, order performance, product demand, and sales opportunities.',
    focus: 'Revenue and sales growth',
    icon: BarChart3,
    color: '#16A34A',
  },
  {
    agentId: 'agent-inventory',
    title: 'Inventory Health',
    description: 'Identify stock shortages, monitor product availability, and understand replenishment needs.',
    focus: 'Stock levels and product availability',
    icon: Package,
    color: '#D97706',
  },
  {
    agentId: 'agent-finance',
    title: 'Financial Performance',
    description: 'Understand expenses, profit margins, cash flow, and opportunities to improve profitability.',
    focus: 'Costs and profitability',
    icon: Wallet,
    color: '#7C3AED',
  },
  {
    agentId: 'agent-customer',
    title: 'Customer Insights',
    description: 'Discover customer preferences, purchasing patterns, retention opportunities, and customer trends.',
    focus: 'Customer behavior and retention',
    icon: Users,
    color: '#0891B2',
  },
  {
    agentId: 'agent-strategy',
    title: 'Business Recommendations',
    description: 'Explore practical opportunities to improve business performance and support better decisions.',
    focus: 'Growth opportunities and actions',
    icon: Lightbulb,
    color: '#2563EB',
  },
]

export function AgentActivityPage() {
  const { data, loading, error, reload } = useApiData(
    dataService.getAgentsData,
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Assistant Overview"
          description="Understand the key areas of your business with clear insights."
        />
        <LoadingState message="Preparing your business insights..." />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="AI Assistant Overview" />
        <ErrorState
          message={error || 'Unable to load business insights.'}
          onRetry={reload}
        />
      </div>
    )
  }

  const agents = data.agents || []
  const availableAreas = BUSINESS_AREAS.filter((area) =>
    agents.some((agent) => agent.id === area.agentId),
  )

  if (availableAreas.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Assistant Overview"
          description="Your business insights will appear here."
        />
        <EmptyState
          title="Business insights are not available"
          description="There are currently no business insights to display."
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant Overview"
        description="Get a clear picture of the key areas that shape your business performance."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {availableAreas.map((area) => {
          const Icon = area.icon

          return (
            <Card key={area.agentId} className="p-5">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: `${area.color}15`,
                      color: area.color,
                    }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <CardTitle>{area.title}</CardTitle>
                </div>
              </CardHeader>

              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {area.description}
                </p>

                <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-400">
                    KEY FOCUS
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {area.focus}
                  </p>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
