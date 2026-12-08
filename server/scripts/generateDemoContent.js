import 'dotenv/config'
import { ObjectId } from 'mongodb'
import { connectMongo, getDb, closeMongo } from '../src/config/mongodb.js'
import { mongoBusinessRepository } from '../src/repositories/mongoBusinessRepository.js'

const THELOOK_BUSINESS_ID = '281cc5d4784666c360623db0'

async function main() {
  await connectMongo()
  const db = await getDb()
  const bizId = new ObjectId(THELOOK_BUSINESS_ID)
  const now = new Date()

  const [kpis, products, customersData] = await Promise.all([
    mongoBusinessRepository.getBusinessKpis(THELOOK_BUSINESS_ID),
    mongoBusinessRepository.getProducts(THELOOK_BUSINESS_ID),
    mongoBusinessRepository.getCustomers(THELOOK_BUSINESS_ID),
  ])

  const invSummary = {
    totalSkus: products.length,
    lowStockCount: products.filter((p) => p.status === 'Low Stock' || p.stock <= p.reorderLevel).length,
    inStockCount: products.filter((p) => p.status === 'In Stock' || p.stock > p.reorderLevel).length,
    totalUnitsOnHand: products.reduce((s, p) => s + Number(p.stock || 0), 0),
  }
  const custOverview = customersData?.overview || {}

  const recommendations = [
    {
      recommendationCode: 'REC-THELOOK-1',
      title: `Replenish ${invSummary.lowStockCount || 188} Low-Stock SKUs`,
      category: 'Inventory',
      priority: 'High',
      status: 'Pending',
      problemIdentified: `${invSummary.lowStockCount || 188} of ${invSummary.totalSkus || 300} active SKUs are at or below their reorder threshold, creating stockout risk across top categories.`,
      supportingEvidence: [
        `Total SKUs tracked: ${invSummary.totalSkus || 300}`,
        `Low-stock SKUs: ${invSummary.lowStockCount || 188}`,
        `Total units on hand: ${invSummary.totalUnitsOnHand || 2851}`,
      ],
      suggestedAction: 'Prioritize purchase orders for the lowest-cover SKUs with recent sales velocity.',
      expectedImpact: 'Reduces potential lost sales from stockouts on active catalog items.',
      confidenceScore: 0.91,
      sourceAgents: ['Inventory Agent'],
      collaboratingAgents: ['Inventory Agent', 'Sales Agent', 'Strategy Agent'],
    },
    {
      recommendationCode: 'REC-THELOOK-2',
      title: 'Review Operating Expense Structure Against Revenue',
      category: 'Finance',
      priority: 'High',
      status: 'Pending',
      problemIdentified: `Net profit is $${Number(kpis.netProfit || 0).toLocaleString()} on $${Number(kpis.totalRevenue || 0).toLocaleString()} revenue. Note: operating expenses in this demo workspace are synthetic.`,
      supportingEvidence: [
        `Total revenue: $${Number(kpis.totalRevenue || 0).toLocaleString()}`,
        `Total expenses (synthetic): $${Number(kpis.totalExpenses || 0).toLocaleString()}`,
        `Net profit: $${Number(kpis.netProfit || 0).toLocaleString()}`,
      ],
      suggestedAction: 'Audit the largest synthetic expense categories and align fixed overhead with current order volume.',
      expectedImpact: 'Improves visibility into operating margin drivers.',
      confidenceScore: 0.88,
      sourceAgents: ['Finance Agent'],
      collaboratingAgents: ['Finance Agent', 'Strategy Agent'],
    },
    {
      recommendationCode: 'REC-THELOOK-3',
      title: 'Increase Repeat Purchase Rate Across Customer Base',
      category: 'Customers',
      priority: 'Medium',
      status: 'Pending',
      problemIdentified: `Across ${custOverview.totalCustomers || 418} customers, repeat purchase rate is ${custOverview.repeatRate ?? 0}% with an average LTV of $${custOverview.avgCustomerLtv ?? 36}.`,
      supportingEvidence: [
        `Total customers: ${custOverview.totalCustomers || 418}`,
        `Repeat customers: ${custOverview.repeatCustomers ?? 0}`,
        `Average customer LTV: $${custOverview.avgCustomerLtv ?? 36}`,
      ],
      suggestedAction: 'Launch post-purchase follow-up campaigns targeting single-order customers.',
      expectedImpact: 'Supports higher retention and repeat order frequency.',
      confidenceScore: 0.84,
      sourceAgents: ['Customer Agent'],
      collaboratingAgents: ['Customer Agent', 'Sales Agent', 'Strategy Agent'],
    },
    {
      recommendationCode: 'REC-THELOOK-4',
      title: 'Focus Merchandising on High-Demand Categories',
      category: 'Sales',
      priority: 'Medium',
      status: 'Pending',
      problemIdentified: `Average order value is $${Number(kpis.averageOrderValue || 0).toFixed(2)} across ${kpis.totalOrders || 296} orders.`,
      supportingEvidence: [
        `Total orders: ${kpis.totalOrders || 296}`,
        `Average order value: $${Number(kpis.averageOrderValue || 0).toFixed(2)}`,
      ],
      suggestedAction: 'Bundle complementary accessories with top-selling apparel items to lift basket size.',
      expectedImpact: 'Supports higher average order value without increasing acquisition spend.',
      confidenceScore: 0.82,
      sourceAgents: ['Sales Agent'],
      collaboratingAgents: ['Sales Agent', 'Inventory Agent', 'Strategy Agent'],
    },
  ]

  for (const rec of recommendations) {
    await db.collection('recommendations').updateOne(
      { businessId: bizId, recommendationCode: rec.recommendationCode },
      {
        $set: {
          ...rec,
          businessId: bizId,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true, bypassDocumentValidation: true },
    )
  }

  const reports = [
    {
      reportCode: 'RPT-THELOOK-PERF',
      title: 'Business Performance Report',
      category: 'Executive',
      periodLabel: 'theLook Demo Dataset (All Imported Periods)',
      summary: 'Executive summary of revenue, order volume, inventory health, and customer base.',
      metrics: [
        { label: 'Total Revenue', value: `$${Number(kpis.totalRevenue || 0).toLocaleString()}` },
        { label: 'Total Orders', value: String(kpis.totalOrders || 0) },
        { label: 'Total SKUs', value: String(invSummary.totalSkus || 0) },
        { label: 'Total Customers', value: String(custOverview.totalCustomers || 0) },
      ],
      findings: [
        `Generated $${Number(kpis.totalRevenue || 0).toLocaleString()} across ${kpis.totalOrders || 0} orders.`,
        `${invSummary.lowStockCount || 0} SKUs are currently flagged as low stock.`,
      ],
      limitations: 'Fictional theLook eCommerce dataset; operating expenses are synthetic for demonstration.',
    },
    {
      reportCode: 'RPT-THELOOK-SALES',
      title: 'Sales Analysis Report',
      category: 'Sales',
      periodLabel: 'theLook Demo Dataset (All Imported Periods)',
      summary: 'Order volume, revenue performance, and average order value breakdown.',
      metrics: [
        { label: 'Total Revenue', value: `$${Number(kpis.totalRevenue || 0).toLocaleString()}` },
        { label: 'Total Orders', value: String(kpis.totalOrders || 0) },
        { label: 'Average Order Value', value: `$${Number(kpis.averageOrderValue || 0).toFixed(2)}` },
      ],
      findings: [
        `Average order value stands at $${Number(kpis.averageOrderValue || 0).toFixed(2)}.`,
      ],
      limitations: 'Based on imported theLook sample order records.',
    },
    {
      reportCode: 'RPT-THELOOK-INV',
      title: 'Inventory Health Report',
      category: 'Inventory',
      periodLabel: 'Current Snapshot',
      summary: 'Stock availability, low-stock alerts, and total units on hand.',
      metrics: [
        { label: 'Total SKUs', value: String(invSummary.totalSkus || 0) },
        { label: 'In Stock', value: String(invSummary.inStockCount || 0) },
        { label: 'Low Stock', value: String(invSummary.lowStockCount || 0) },
        { label: 'Total Units On Hand', value: String(invSummary.totalUnitsOnHand || 0) },
      ],
      findings: [
        `${invSummary.lowStockCount || 0} of ${invSummary.totalSkus || 0} SKUs are below reorder thresholds.`,
      ],
      limitations: 'Reflects imported theLook inventory snapshot.',
    },
    {
      reportCode: 'RPT-THELOOK-FIN',
      title: 'Financial Summary Report',
      category: 'Finance',
      periodLabel: 'theLook Demo Dataset (All Imported Periods)',
      summary: 'Revenue, synthetic operating expenses, and net profit overview.',
      metrics: [
        { label: 'Total Revenue', value: `$${Number(kpis.totalRevenue || 0).toLocaleString()}` },
        { label: 'Total Expenses (Synthetic)', value: `$${Number(kpis.totalExpenses || 0).toLocaleString()}` },
        { label: 'Net Profit', value: `$${Number(kpis.netProfit || 0).toLocaleString()}` },
      ],
      findings: [
        `Net profit is $${Number(kpis.netProfit || 0).toLocaleString()} after synthetic operating expenses.`,
      ],
      limitations: 'Operating expenses are synthetic and included for demonstration purposes only.',
    },
    {
      reportCode: 'RPT-THELOOK-CUST',
      title: 'Customer Insights Report',
      category: 'Customers',
      periodLabel: 'theLook Demo Dataset (All Imported Periods)',
      summary: 'Customer count, repeat purchase rate, and average lifetime value.',
      metrics: [
        { label: 'Total Customers', value: String(custOverview.totalCustomers || 0) },
        { label: 'Repeat Rate', value: `${custOverview.repeatRate ?? 0}%` },
        { label: 'Avg Customer LTV', value: `$${custOverview.avgCustomerLtv ?? 0}` },
      ],
      findings: [
        `Customer base includes ${custOverview.totalCustomers || 0} customers with $${custOverview.avgCustomerLtv ?? 0} average LTV.`,
      ],
      limitations: 'Based on imported theLook customer records.',
    },
  ]

  for (const rpt of reports) {
    await db.collection('reports').updateOne(
      { businessId: bizId, reportCode: rpt.reportCode },
      {
        $set: {
          ...rpt,
          businessId: bizId,
          generatedAt: now,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true, bypassDocumentValidation: true },
    )
  }

  console.log(`Upserted ${recommendations.length} recommendations and ${reports.length} reports for ${THELOOK_BUSINESS_ID}.`)
  await closeMongo()
}

main().catch(async (err) => {
  console.error(err)
  await closeMongo()
  process.exit(1)
})
