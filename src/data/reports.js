export const REPORT_TEMPLATES = [
  {
    id: 'RPT-SALES-Q4',
    title: 'Executive Sales & Revenue Performance Report',
    category: 'Sales',
    period: 'FY 2026 (Jan â€“ Dec)',
    generatedBy: 'Business Analytics',
    lastUpdated: '2026-12-06',
    summary: 'Comprehensive breakdown of $482,650 total revenue, 3,420 orders, category mix, and top 10 SKU velocity.',
    metrics: [
      { label: 'Total Revenue', value: '$482,650' },
      { label: 'Total Orders', value: '3,420' },
      { label: 'Average Order Value', value: '$141.13' },
    ],
  },
  {
    id: 'RPT-INV-AUDIT',
    title: 'Inventory Health & Reorder Risk Audit',
    category: 'Inventory',
    period: 'Current Snapshot (Dec 2026)',
    generatedBy: 'Inventory Analytics',
    lastUpdated: '2026-12-06',
    summary: 'SKU-by-SKU stock coverage across 10 active products, highlighting 1 out-of-stock item (PRD-1006) and 2 low-stock alerts.',
    metrics: [
      { label: 'Active SKUs', value: '10' },
      { label: 'Low / Out of Stock', value: '3 SKUs' },
      { label: 'Total Units On Hand', value: '397' },
    ],
  },
  {
    id: 'RPT-FIN-PNL',
    title: 'Profit & Loss and Operating Expense Statement',
    category: 'Financial',
    period: 'FY 2026 (Jan â€“ Dec)',
    generatedBy: 'Financial Analytics',
    lastUpdated: '2026-12-05',
    summary: 'Distinguishes $482,650 gross revenue, $218,400 COGS, $115,810 operating costs, and $148,440 net profit (30.8% margin).',
    metrics: [
      { label: 'Gross Revenue', value: '$482,650' },
      { label: 'Total Expenses', value: '$334,210' },
      { label: 'Net Profit', value: '$148,440' },
    ],
  },
  {
    id: 'RPT-CUST-COHORT',
    title: 'Customer Segmentation & Retention Cohort Report',
    category: 'Customer',
    period: 'FY 2026',
    generatedBy: 'Customer Analytics',
    lastUpdated: '2026-12-04',
    summary: 'Analyzes 1,840 total customers, 43.0% repeat purchase rate, VIP Champions revenue share, and 148 at-risk accounts.',
    metrics: [
      { label: 'Total Customers', value: '1,840' },
      { label: 'Repeat Rate', value: '43.0%' },
      { label: 'Avg Customer LTV', value: '$384' },
    ],
  },
]

