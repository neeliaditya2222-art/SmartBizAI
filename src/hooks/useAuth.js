import { createContext, useContext } from 'react'

export const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  authRequired: false,
  dataSourceMode: 'temporary_demo',
  initializing: true,
  sessionMessage: null,
  login: async () => {},
  register: async () => {},
  logout: () => {},
  hasRole: () => false,
  clearSessionMessage: () => {},
})

export function useAuth() {
  return useContext(AuthContext)
}
