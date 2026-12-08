import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  DollarSign,
  Lightbulb,
  Sparkles,
  Users,
} from 'lucide-react'

const FEATURES = [
  {
    title: 'Sales Analytics',
    description: 'Track revenue trends, order volume, and top-performing products in one place.',
    points: [
      'Monthly revenue and order volume trends',
      'Category and SKU-level sales breakdown',
      'Clear view of delivered, processing, and cancelled orders',
    ],
    icon: BarChart3,
  },
  {
    title: 'Inventory Management',
    description: 'Monitor stock quantities, reorder thresholds, and warehouse availability at a glance.',
    points: [
      'Instant low-stock and out-of-stock alerts',
      'Warehouse-by-warehouse stock visibility',
      'Search and filter products by category or stock status',
    ],
    icon: Boxes,
  },
  {
    title: 'Financial Insights',
    description: 'Understand gross profit, cost of goods sold, and operating expenses clearly.',
    points: [
      'Revenue, COGS, and gross margin side by side',
      'Operating expenses separated from product costs',
      'Monthly expense breakdown across key categories',
    ],
    icon: DollarSign,
  },
  {
    title: 'Customer Insights',
    description: 'Identify repeat buyers, customer segments, and retention opportunities.',
    points: [
      'Segment customers by purchase frequency',
      'Spot loyal repeat buyers and growth cohorts',
      'Track average order value and customer activity',
    ],
    icon: Users,
  },
  {
    title: 'AI Business Recommendations',
    description: 'Ask plain-language questions and receive practical, evidence-backed next steps.',
    points: [
      'Ask questions like "Why are my profits decreasing?"',
      'Get prioritized recommendations with clear reasons',
      'Approve or reject suggested actions with full control',
    ],
    icon: Lightbulb,
  },
]

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create Your Workspace',
    description:
      'Sign up in seconds to organize your products, orders, expenses, and customers in one clean dashboard.',
  },
  {
    step: '02',
    title: 'Ask Questions in Plain English',
    description:
      'Use the AI Business Assistant to analyze sales, stock levels, profitability, and customer behavior together.',
  },
  {
    step: '03',
    title: 'Review & Approve Next Steps',
    description:
      'Every recommendation includes supporting numbers and requires your explicit approval before any action is taken.',
  },
]

const TEAM_BENEFITS = [
  {
    role: 'Business Owners',
    quote: 'See revenue, profit, and priority actions in one clear view without digging through spreadsheets.',
  },
  {
    role: 'Operations & Inventory',
    quote: 'Spot low-stock items early and keep warehouse stock aligned with customer demand.',
  },
  {
    role: 'Finance & Growth',
    quote: 'Separate product costs from operating expenses and focus on what drives sustainable margin.',
  },
]

const SAMPLE_QUESTIONS = [
  'Why are my profits decreasing, and what should I do to improve them?',
  'Which products are running low on stock across my warehouses?',
  'Who are my highest-value repeat customers this year?',
  'Which product categories generate the strongest gross margin?',
]

const FAQS = [
  {
    q: 'Do I need technical skills to use SmartBiz AI?',
    a: 'No. Everything is presented in plain business language with simple charts, tables, and a natural-language assistant.',
  },
  {
    q: 'Does the AI change my inventory or prices automatically?',
    a: 'Never. SmartBiz AI only suggests actions with supporting numbers—you always review and approve or reject them first.',
  },
  {
    q: 'Can I export my business reports?',
    a: 'Yes. You can download structured CSV or JSON reports anytime from the Reports page.',
  },
]

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>SmartBiz AI</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <a href="#how-it-works" className="hover:text-blue-600 dark:hover:text-blue-400">
              How It Works
            </a>
            <a href="#features" className="hover:text-blue-600 dark:hover:text-blue-400">
              Features
            </a>
            <a href="#teams" className="hover:text-blue-600 dark:hover:text-blue-400">
              Who It&apos;s For
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 lg:py-24">
        <div className="mx-auto max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Business Intelligence
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
            Run Your Business Smarter with AI.
          </h1>
          <p className="mt-6 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            SmartBiz AI brings your sales, inventory, finance, and customer data together in one
            workspace—helping you spot opportunities, prevent stockouts, and make confident
            decisions faster.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/register"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:w-auto"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-t border-slate-200/80 py-16 sm:py-20 dark:border-slate-800"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              How SmartBiz AI works
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base dark:text-slate-400">
              From raw store numbers to clear, actionable decisions in three steps.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section
        id="features"
        className="border-t border-slate-200/80 bg-slate-50/70 py-16 sm:py-20 dark:border-slate-800 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Everything you need to run your business clearly
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base dark:text-slate-400">
              Built-in analytics and AI-assisted insights across every core area of your store.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {feature.description}
                  </p>
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    {feature.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Team Perspectives Section (Non-fabricated) */}
      <section id="teams" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Designed for modern business teams
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {TEAM_BENEFITS.map((item) => (
              <div
                key={item.role}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  “{item.quote}”
                </p>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {item.role}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Example Questions & FAQ */}
      <section className="border-t border-slate-200/80 bg-slate-50/70 py-16 sm:py-20 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Questions you can ask</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Ask in plain English and get answers grounded in your store&apos;s data.
            </p>
            <div className="mt-6 space-y-3">
              {SAMPLE_QUESTIONS.map((q) => (
                <div
                  key={q}
                  className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-medium text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  “{q}”
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight">Frequently asked questions</h2>
            <div className="mt-6 space-y-4">
              {FAQS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.q}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-slate-200/80 bg-blue-600 py-14 text-white dark:border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Ready to simplify your business decisions?
            </h2>
            <p className="mt-1 text-sm text-blue-100">
              Create your workspace or sign in to explore your dashboard.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/register"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-50"
            >
              Get Started
            </Link>
            <Link
              to="/login"
              className="rounded-xl border border-blue-300 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-slate-50 py-8 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <span>© {new Date().getFullYear()} SmartBiz AI. Business Intelligence Platform.</span>
          <div className="flex items-center gap-4">
            <Link to="/register" className="hover:text-blue-600 dark:hover:text-blue-400">
              Get Started
            </Link>
            <Link to="/login" className="hover:text-blue-600 dark:hover:text-blue-400">
              Sign In
            </Link>
            <Link to="/overview" className="hover:text-blue-600 dark:hover:text-blue-400">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
