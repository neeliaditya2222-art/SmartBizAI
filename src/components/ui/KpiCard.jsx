import { TrendingDown, TrendingUp } from 'lucide-react'
import { Card } from './Card'

const ICON_TONES = {
  primary: 'bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400',
  success: 'bg-green-50 text-green-600 dark:bg-green-950/70 dark:text-green-400',
  warning: 'bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400',
  danger: 'bg-red-50 text-red-600 dark:bg-red-950/70 dark:text-red-400',
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
}

export function KpiCard({
  title,
  value,
  change,
  changeLabel = 'vs last period',
  icon: Icon,
  tone = 'primary',
}) {
  const isPositive = typeof change === 'number' && change >= 0
  const iconStyle = ICON_TONES[tone] || ICON_TONES.primary

  return (
    <Card className="p-5 hover:border-slate-300/90 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconStyle}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {typeof change === 'number' ? (
        <div className="mt-3 flex items-center gap-1.5 text-xs">
          <span
            className={`inline-flex items-center gap-0.5 font-semibold ${
              isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {isPositive ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" />
            )}
            {isPositive ? '+' : ''}
            {change.toFixed(1)}%
          </span>
          <span className="text-slate-500 dark:text-slate-400">{changeLabel}</span>
        </div>
      ) : changeLabel ? (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{changeLabel}</p>
      ) : null}
    </Card>
  )
}
