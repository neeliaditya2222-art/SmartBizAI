import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'
import { Card } from './Card'

export function LoadingState({ message = 'Loading live business intelligence...' }) {
  return (
    <Card className="flex flex-col items-center justify-center p-12 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
      <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
        {message}
      </p>
    </Card>
  )
}

export function ErrorState({ message = 'Failed to load data.', onRetry }) {
  return (
    <Card className="flex flex-col items-center justify-center border-red-200 p-10 text-center dark:border-red-900/60">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
        Unable to load data
      </h3>
      <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </Card>
  )
}

export function EmptyState({ title = 'No records found', description = 'There are no items matching the current view.' }) {
  return (
    <Card className="flex flex-col items-center justify-center p-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </Card>
  )
}

export function DemoFallbackBanner() {
  return null
}
