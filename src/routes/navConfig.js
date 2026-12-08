import {
  Activity,
  BarChart3,
  Bot,
  DollarSign,
  FileText,
  LayoutDashboard,
  Lightbulb,
  Package,
  Settings,
  Users,
} from 'lucide-react'

export const NAV_ITEMS = [
  { path: '/overview', label: 'Overview', icon: LayoutDashboard },
  { path: '/command-center', label: 'AI Assistant', icon: Bot },
  { path: '/agents', label: 'AI Assistant Overview', icon: Activity },
  { path: '/sales', label: 'Sales', icon: BarChart3 },
  { path: '/inventory', label: 'Inventory', icon: Package },
  { path: '/finance', label: 'Finance', icon: DollarSign },
  { path: '/customers', label: 'Customers', icon: Users },
  { path: '/recommendations', label: 'Recommendations', icon: Lightbulb },
  { path: '/reports', label: 'Reports', icon: FileText },
  { path: '/settings', label: 'Settings', icon: Settings },
]
