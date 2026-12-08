import { useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Lightbulb, Sparkles } from 'lucide-react'
import { useApiData } from '../hooks/useApiData'
import { dataService } from '../services/dataService'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { PageHeader } from '../components/ui/PageHeader'

const PRIORITY_BADGE = {
  High: 'danger',
  Medium: 'warning',
  Low: 'default',
}

export function RecommendationsPage() {
  const { data, loading, error, reload } = useApiData(
    dataService.getRecommendations,
  )
  const [priorityFilter, setPriorityFilter] = useState('All')

  const recommendations = useMemo(() => data || [], [data])

  const filtered = useMemo(() => {
    if (priorityFilter === 'All') return recommendations
    return recommendations.filter((r) => r.priority === priorityFilter)
  }, [recommendations, priorityFilter])

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Recommendations"
          description="Practical business recommendations backed by your business data."
        />
        <LoadingState message="Loading recommendations..." />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="AI Recommendations" />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Recommendations"
        description="Actionable recommendations based on your business data."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'High', 'Medium'].map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setPriorityFilter(level)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  priorityFilter === level
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {level === 'All' ? 'All Priorities' : `${level} Priority`}
              </button>
            ))}
          </div>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No recommendations found"
          description="No recommendations match the selected priority filter."
        />
      ) : (
        <div className="space-y-5">
          {filtered.map((rec) => (
            <Card key={rec.id} className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={PRIORITY_BADGE[rec.priority] || 'default'}>
                      {rec.priority} Priority
                    </Badge>
                    <Badge variant="primary">{rec.category}</Badge>
                    
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {rec.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                  <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Confidence
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {rec.confidence}%
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Problem Identified
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {rec.problemIdentified}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Supporting Data
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {rec.supportingData.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-900/50 dark:bg-blue-950/20">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Suggested Action
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {rec.suggestedAction}
                    </p>
                  </div>

                  <div className="rounded-xl border border-green-100 bg-green-50/50 p-4 dark:border-green-900/50 dark:bg-green-950/20">
                    <p className="text-xs font-semibold uppercase tracking-wider text-green-700 dark:text-green-300">
                      Expected Impact
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {rec.expectedImpact}
                    </p>
                  </div>

                  <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>{rec.uncertaintyNote}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Status: {rec.status}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}



