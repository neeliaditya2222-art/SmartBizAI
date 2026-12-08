import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { NAV_ITEMS } from '../routes/navConfig'
import { PRODUCTS } from '../data/products'

const NOTIFICATIONS = [
  {
    id: 'n1',
    title: 'Out of Stock Alert: PRD-1006',
    detail: 'HyperLink 11-in-1 USB-C Hub reached 0 units.',
    time: '6m ago',
    path: '/inventory',
  },
  {
    id: 'n2',
    title: 'New Strategy Recommendation',
    detail: 'Remote Studio Bundle could lift average order value by $14–$19.',
    time: '18m ago',
    path: '/recommendations',
  },
  {
    id: 'n3',
    title: '148 At-Risk Customers Flagged',
    detail: 'No orders in 60+ days across growth cohorts.',
    time: '1h ago',
    path: '/customers',
  },
]

export function TopNav({ onOpenMobile }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const { user, isAuthenticated, logout } = useAuth()

  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const currentNav =
    NAV_ITEMS.find((item) => item.path === pathname) || NAV_ITEMS[0]

  const trimmed = searchQuery.trim().toLowerCase()
  const matchedPages = trimmed
    ? NAV_ITEMS.filter((item) =>
        item.label.toLowerCase().includes(trimmed),
      ).slice(0, 4)
    : []
  const matchedProducts = trimmed
    ? PRODUCTS.filter(
        (p) =>
          p.name.toLowerCase().includes(trimmed) ||
          p.sku.toLowerCase().includes(trimmed),
      ).slice(0, 4)
    : []

  const handleNavigate = (path) => {
    navigate(path)
    setSearchQuery('')
    setSearchOpen(false)
    setNotifOpen(false)
    setProfileOpen(false)
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
      {/* Left: Mobile menu + Breadcrumb / Page Title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open menu"
          className="inline-flex rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="hidden items-center gap-1.5 text-xs text-slate-400 sm:flex dark:text-slate-500">
            <span>SmartBiz AI</span>
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {currentNav.label}
            </span>
          </div>
          <h2 className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
            {currentNav.label}
          </h2>
        </div>
      </div>

      {/* Right: Global Search, Notifications, Theme Toggle, Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Global Search */}
        <div className="relative hidden md:block">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setSearchOpen(true)
              }}
              placeholder="Search pages, SKUs, products..."
              className="w-64 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none lg:w-72 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-900"
            />
          </div>

          {searchOpen && trimmed && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              {matchedPages.length === 0 && matchedProducts.length === 0 ? (
                <p className="px-3 py-2 text-xs text-slate-500">
                  No matching pages or products.
                </p>
              ) : (
                <>
                  {matchedPages.length > 0 && (
                    <div className="mb-1">
                      <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Pages
                      </p>
                      {matchedPages.map((page) => (
                        <button
                          key={page.path}
                          type="button"
                          onMouseDown={() => handleNavigate(page.path)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <span>{page.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {matchedProducts.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Products (Inventory)
                      </p>
                      {matchedProducts.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          onMouseDown={() => handleNavigate('/inventory')}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <span className="truncate pr-2">{product.name}</span>
                          <span className="shrink-0 font-mono text-xs text-slate-400">
                            {product.sku}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev)
              setProfileOpen(false)
            }}
            aria-label="Notifications"
            className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Bell className="h-4.5 w-4.5" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500" />
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Notifications
                </span>
                <span className="text-[11px] text-blue-600 dark:text-blue-400">
                  3 unread
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {NOTIFICATIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.path)}
                    className="w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-slate-400">{item.time}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.detail}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          {theme === 'dark' ? (
            <Sun className="h-4.5 w-4.5 text-amber-400" />
          ) : (
            <Moon className="h-4.5 w-4.5" />
          )}
        </button>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev)
              setNotifOpen(false)
            }}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-2 text-left transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
              <User className="h-3.5 w-3.5" />
            </div>
            <span className="hidden text-xs font-medium text-slate-700 sm:inline dark:text-slate-200">
              {user?.fullName || 'Alex Morgan'}
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  {user?.fullName || 'Alex Morgan'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {user?.business?.name || 'Your Business'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleNavigate('/settings')}
                className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Account & Business Settings
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('/reports')}
                className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Export Reports
              </button>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    logout()
                    handleNavigate('/login')
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavigate('/login')}
                  className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/30"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}


