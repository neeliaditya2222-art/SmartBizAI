import { useState } from 'react'
import { Bell, Building2, Check, Moon, Sun, User } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'
import { Badge } from '../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [savedNotice, setSavedNotice] = useState(false)

  const [businessProfile, setBusinessProfile] = useState({
    storeName: 'Apex Commerce Studio',
    industry: 'Consumer Electronics & Workspace Gear',
    currency: 'USD ($)',
    timezone: 'America/Los_Angeles (PST)',
  })

  const [account, setAccount] = useState({
    fullName: 'Alex Morgan',
    email: 'alex.morgan@apexcommerce.io',
    role: 'Business Owner / Admin',
  })

  const [notifications, setNotifications] = useState({
    lowStockAlerts: true,
    dailyAgentDigest: true,
    financeVarianceAlerts: true,
    customerChurnAlerts: false,
  })

  const handleSave = (e) => {
    e.preventDefault()
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  const toggleNotif = (key) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your business profile, account details, notification preferences, and appearance."
        actions={
          <div className="flex items-center gap-3">
            {savedNotice && (
              <Badge variant="success">
                <Check className="h-3.5 w-3.5" />
                Preferences saved
              </Badge>
            )}
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              Save Changes
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Business Profile */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Business details used across your workspace">
              <span className="inline-flex items-center gap-2">
                <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Business Profile
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Business Name
              </label>
              <input
                type="text"
                value={businessProfile.storeName}
                onChange={(e) =>
                  setBusinessProfile((prev) => ({ ...prev, storeName: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Industry / Vertical
              </label>
              <input
                type="text"
                value={businessProfile.industry}
                onChange={(e) =>
                  setBusinessProfile((prev) => ({ ...prev, industry: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reporting Currency
                </label>
                <select
                  value={businessProfile.currency}
                  onChange={(e) =>
                    setBusinessProfile((prev) => ({ ...prev, currency: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option>USD ($)</option>
                  <option>EUR (â‚¬)</option>
                  <option>GBP (Â£)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Timezone
                </label>
                <select
                  value={businessProfile.timezone}
                  onChange={(e) =>
                    setBusinessProfile((prev) => ({ ...prev, timezone: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option>America/Los_Angeles (PST)</option>
                  <option>America/New_York (EST)</option>
                  <option>UTC</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Account Settings */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Your account information">
              <span className="inline-flex items-center gap-2">
                <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Account Settings
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                value={account.fullName}
                onChange={(e) =>
                  setAccount((prev) => ({ ...prev, fullName: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                value={account.email}
                onChange={(e) =>
                  setAccount((prev) => ({ ...prev, email: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Workspace Role
              </label>
              <input
                type="text"
                value={account.role}
                disabled
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400"
              />
            </div>
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Choose which business updates you receive">
              <span className="inline-flex items-center gap-2">
                <Bell className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Notification Preferences
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                key: 'lowStockAlerts',
                title: 'Low-Stock & Stockout Alerts',
                desc: 'Notify when any SKU drops at or below its reorder level.',
              },
              {
                key: 'dailyAgentDigest',
                title: 'Daily Business Summary',
                desc: 'Receive a daily summary of important business activity.',
              },
              {
                key: 'financeVarianceAlerts',
                title: 'Margin & Expense Variance Alerts',
                desc: 'Flag unexpected shifts in shipping or acquisition costs.',
              },
              {
                key: 'customerChurnAlerts',
                title: 'Customer Churn Risk Digest',
                desc: 'Weekly update on repeat buyers crossing 60 days inactive.',
              },
            ].map((item) => {
              const enabled = notifications[item.key]
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleNotif(item.key)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      enabled ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              )
            })}
          </CardContent>
        </Card>

        {/* Theme Settings */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Light theme is the default; switch to dark mode anytime">
              Theme Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all ${
                theme === 'light'
                  ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600 dark:bg-blue-950/30'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-amber-500 shadow-xs">
                <Sun className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Light Theme (Default)
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                A clean, bright appearance for your workspace.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all ${
                theme === 'dark'
                  ? 'border-blue-500 bg-blue-950/30 ring-1 ring-blue-500'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-blue-400 shadow-xs">
                <Moon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Dark Theme
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Low-glare slate palette for evening sessions.
              </p>
            </button>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}

