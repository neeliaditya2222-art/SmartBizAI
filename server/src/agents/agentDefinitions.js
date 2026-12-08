export const AGENT_DEFINITIONS = [
  {
    agentKey: 'manager',
    name: 'Manager Agent',
    role: 'Orchestration & Delegation Lead',
    responsibility: 'Decompose business questions into execution plans, delegate to specialists, and coordinate final synthesis.',
    description:
      'Parses plain-language user goals, selects relevant specialist agents, tracks execution state, and coordinates the final evidence-based response.',
    allowedTools: ['getBusinessOverview'],
    status: 'idle',
  },
  {
    agentKey: 'sales',
    name: 'Sales Agent',
    role: 'Revenue & Order Performance Analyst',
    responsibility: 'Analyze 2024 order volume, revenue trends, category mix, and top-performing SKUs.',
    description:
      'Evaluates Delivered, Processing, and Cancelled order patterns and product revenue performance while disclosing 0 Shipped/Returned orders in the 2024 subset.',
    allowedTools: ['getSalesAnalytics', 'getProductPerformance'],
    status: 'idle',
  },
  {
    agentKey: 'inventory',
    name: 'Inventory Agent',
    role: 'Stock & Warehouse Snapshot Analyst',
    responsibility: 'Evaluate 2024-12-31 point-in-time inventory levels, warehouse distribution, and stockout risks.',
    description:
      'Monitors available quantities, reorder thresholds, and opening_balance stock across all 10 distribution centers as of 2024-12-31.',
    allowedTools: ['getInventoryStatus'],
    status: 'idle',
  },
  {
    agentKey: 'finance',
    name: 'Finance Agent',
    role: 'Profitability & Expense Analyst',
    responsibility: 'Analyze revenue, COGS, gross profit, and clearly separated synthetic operating expenses.',
    description:
      'Computes gross margin and profitability while explicitly distinguishing COGS from synthetic OpEx (SYNTH-OPEX-*, isSynthetic: true).',
    allowedTools: ['getFinancialSummary'],
    status: 'idle',
  },
  {
    agentKey: 'customer_insights',
    name: 'Customer Insights Agent',
    role: 'Customer Segmentation & Retention Analyst',
    responsibility: 'Analyze customer segments, repeat purchase behavior, and cohort distribution.',
    description:
      'Evaluates VIP Champions, Loyal Repeat, and Growth Potential segments across the 418 customers with surviving 2024 orders.',
    allowedTools: ['getCustomerInsights'],
    status: 'idle',
  },
  {
    agentKey: 'strategy',
    name: 'Strategy Agent',
    role: 'Executive Recommendation & Risk Advisor',
    responsibility: 'Synthesize specialist findings into actionable recommendations and flag risky actions for human approval.',
    description:
      'Combines verified outputs from specialist agents into prioritized business recommendations, gating any irreversible or state-changing action behind human approval.',
    allowedTools: [],
    status: 'idle',
  },
]

export function buildAgentSeedDocuments(now = new Date()) {
  return AGENT_DEFINITIONS.map(({ agentKey, name, role, responsibility, description, status }) => ({
    agentKey,
    name,
    role,
    responsibility,
    description,
    status,
    updatedAt: now,
  }))
}
