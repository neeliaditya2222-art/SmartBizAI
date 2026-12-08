import { Navigate, useLocation } from 'react-router-dom'
import { LoadingState } from '../components/ui/DataState'
import { useAuth } from '../hooks/useAuth'

export function ProtectedRoute({ children, allowedRoles = null }) {
  const { authRequired, isAuthenticated, initializing, hasRole } = useAuth()
  const location = useLocation()

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md">
          <LoadingState message="Verifying workspace session..." />
        </div>
      </div>
    )
  }

  if (authRequired && !isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (authRequired && allowedRoles && !hasRole(...allowedRoles)) {
    return <Navigate to="/" replace />
  }

  return children
}
