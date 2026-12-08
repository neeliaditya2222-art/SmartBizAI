const VARIANTS = {
  default: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  primary: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  success: 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  danger: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  purple: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
}

export function Badge({ children, variant = 'default', className = '' }) {
  const styles = VARIANTS[variant] || VARIANTS.default
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles} ${className}`}
    >
      {children}
    </span>
  )
}
