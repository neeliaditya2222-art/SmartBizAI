import { Navigate, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { ProtectedRoute } from './ProtectedRoute'
import { LandingPage } from '../pages/LandingPage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { OverviewPage } from '../pages/OverviewPage'
import { CommandCenterPage } from '../pages/CommandCenterPage'
import { AgentActivityPage } from '../pages/AgentActivityPage'
import { SalesAnalyticsPage } from '../pages/SalesAnalyticsPage'
import { InventoryManagementPage } from '../pages/InventoryManagementPage'
import { FinanceExpensesPage } from '../pages/FinanceExpensesPage'
import { CustomerInsightsPage } from '../pages/CustomerInsightsPage'
import { RecommendationsPage } from '../pages/RecommendationsPage'
import { ReportsPage } from '../pages/ReportsPage'
import { SettingsPage } from '../pages/SettingsPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/overview" element={<OverviewPage />} />
        <Route path="/command-center" element={<CommandCenterPage />} />
        <Route path="/agents" element={<AgentActivityPage />} />
        <Route path="/sales" element={<SalesAnalyticsPage />} />
        <Route path="/inventory" element={<InventoryManagementPage />} />
        <Route path="/finance" element={<FinanceExpensesPage />} />
        <Route path="/customers" element={<CustomerInsightsPage />} />
        <Route path="/recommendations" element={<RecommendationsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
