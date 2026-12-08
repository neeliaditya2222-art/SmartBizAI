import { useCallback, useEffect, useState } from 'react'
import { dataService } from '../services/dataService'
import { authTokenStorage } from '../utils/apiClient'
import { AuthContext } from './useAuth'
import AppLoadingScreen from '../components/ui/AppLoadingScreen'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [dataSourceMode, setDataSourceMode] = useState('temporary_demo')
  const [initializing, setInitializing] = useState(true)
  const [sessionMessage, setSessionMessage] = useState(null)

  const logout = useCallback((message = null) => {
    authTokenStorage.clear()
    setUser(null)
    if (message) {
      setSessionMessage(message)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function bootstrapAuth() {
      let resolvedMode = 'temporary_demo'
      try {
        const health = await dataService.checkHealth({ signal: controller.signal })
        if (health?.source === 'api' && health?.data?.dataSourceMode) {
          resolvedMode = health.data.dataSourceMode
        }
      } catch {
        resolvedMode = 'temporary_demo'
      }

      if (!active) return
      setDataSourceMode(resolvedMode)

      const existingToken = authTokenStorage.get()
      if (resolvedMode === 'mongodb' && existingToken) {
        try {
          const profile = await dataService.getMe({ signal: controller.signal })
          if (active) {
            setUser(profile)
          }
        } catch (err) {
          if (active && err?.code !== 'REQUEST_ABORTED') {
            authTokenStorage.clear()
            setUser(null)
            setSessionMessage('Your session has expired. Please sign in again.')
          }
        }
      } else if (resolvedMode !== 'mongodb' && existingToken) {
        authTokenStorage.clear()
      }

      if (active) {
        setInitializing(false)
      }
    }

    bootstrapAuth()

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = (event) => {
      logout(event?.detail?.message || 'Session expired. Please sign in again.')
    }
    window.addEventListener('smartbiz:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('smartbiz:unauthorized', handleUnauthorized)
  }, [logout])

  const login = useCallback(async (credentials) => {
    const result = await dataService.login(credentials)
    authTokenStorage.set(result.token)
    setUser(result.user)
    setSessionMessage(null)
    return result.user
  }, [])

  const register = useCallback(async (payload) => {
    const result = await dataService.register(payload)
    authTokenStorage.set(result.token)
    setUser(result.user)
    setSessionMessage(null)
    return result.user
  }, [])

  const hasRole = useCallback(
    (...roles) => {
      if (dataSourceMode !== 'mongodb') return true
      if (!user?.role) return false
      return roles.includes(user.role)
    },
    [dataSourceMode, user],
  )

  const clearSessionMessage = useCallback(() => {
    setSessionMessage(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        authRequired: dataSourceMode === 'mongodb',
        dataSourceMode,
        initializing,
        sessionMessage,
        login,
        register,
        logout,
        hasRole,
        clearSessionMessage,
      }}
    >
      {initializing ? <AppLoadingScreen /> : children}
    </AuthContext.Provider>
  )
}
