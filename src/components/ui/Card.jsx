export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      {children}
    </div>
  )
}

export function CardHeader({ children, className = '' }) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800/80 ${className}`}
    >
      {children}
    </div>
  )
}

export function CardTitle({ children, subtitle, className = '' }) {
  return (
    <div className={className}>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {children}
      </h3>
      {subtitle && (
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>
      )}
    </div>
  )
}

export function CardContent({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>
}
