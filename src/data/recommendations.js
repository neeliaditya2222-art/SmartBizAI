export const AI_RECOMMENDATIONS = [
  {
    id: 'REC-01',
    title: 'Urgent Restock: HyperLink 11-in-1 USB-C Hub & PulseFit Smartwatch',
    category: 'Inventory & Supply Chain',
    priority: 'High',
    status: 'Pending Review',
    sourceAgents: ['Inventory Agent', 'Sales Agent', 'Finance Agent'],
    problemIdentified:
      'PRD-1006 (HyperLink 11-in-1 USB-C Hub) is currently at 0 units (Out of Stock), while PRD-1003 (PulseFit Titanium Smartwatch) has only 6 units left against a reorder level of 15, and PRD-1008 (ClearView 4K Webcam) has 9 units left against a reorder level of 20.',
    supportingData: [
      'PRD-1006 averages 35.8 units/month ($3,189/mo revenue) and is losing ~$106/day while out of stock.',
      'PRD-1003 carries a $117 gross profit per unit (51.1% margin) and will stock out within ~5 days at current pace.',
    ],
    suggestedAction:
      'Issue expedited purchase orders for 80 units of PRD-1006, 50 units of PRD-1003, and 45 units of PRD-1008, and temporarily pause paid ad spend on PRD-1006 until inbound stock arrives.',
    expectedImpact: '+$8,400 – $11,200 protected monthly revenue; prevents ~$1,400 wasted ad spend.',
    confidence: 92,
    uncertaintyNote:
      'Demonstration example — supplier lead times (assumed 7–10 business days) and Q1 post-holiday demand elasticity are estimated.',
  },
  {
    id: 'REC-02',
    title: 'Launch Workspace Audio + Stand Cross-Sell Bundle',
    category: 'Sales & Merchandising',
    priority: 'High',
    status: 'Pending Review',
    sourceAgents: ['Sales Agent', 'Strategy Agent', 'Finance Agent'],
    problemIdentified:
      'Average Order Value ($141.13) has plateaued over the past 60 days despite strong traffic on Audio (PRD-1001) and Accessories (PRD-1004).',
    supportingData: [
      'PRD-1001 ($189) and PRD-1004 ($68) are the #1 and #4 revenue drivers, with 55.5% and 64.7% gross margins respectively.',
      '43% of repeat customers buy an accessory within 30 days of purchasing headphones or keyboards.',
    ],
    suggestedAction:
      'Create a "Remote Studio Bundle" pairing StudioPro ANC Headphones (PRD-1001) with AeroLift Laptop Stand (PRD-1004) at $235 (save $22), keeping blended gross margin above 54%.',
    expectedImpact: '+$14 – $19 lift in AOV on bundled checkouts; +$4,800 est. monthly incremental profit.',
    confidence: 84,
    uncertaintyNote:
      'Demonstration example — assumes 12%–15% bundle attach rate based on historical accessory affinity.',
  },
  {
    id: 'REC-03',
    title: 'Re-engage 148 At-Risk Repeat Customers Before 90-Day Churn Window',
    category: 'Customer Retention',
    priority: 'Medium',
    status: 'In Progress',
    sourceAgents: ['Customer Insights Agent', 'Strategy Agent'],
    problemIdentified:
      '148 customers in the At-Risk segment (including accounts like CUST-2008) have not placed an order in over 60 days.',
    supportingData: [
      'Repeat customers represent 43.0% of total buyers (792 of 1,840) and generate 74% of total revenue across VIP Champions and Loyal Repeat cohorts.',
      'Acquiring a new customer costs 3.4x more than reactivating a past 2+ order buyer.',
    ],
    suggestedAction:
      'Trigger a personalized win-back email sequence featuring a $15 credit on Peripherals or Lighting upgrades (excluding out-of-stock SKUs).',
    expectedImpact: '18%–24% reactivation rate (~27–35 orders, +$4,100 recovered revenue).',
    confidence: 78,
    uncertaintyNote:
      'Demonstration example — email open and conversion rates depend on seasonal inbox competition.',
  },
  {
    id: 'REC-04',
    title: 'Renegotiate Tiered Fulfillment Rates to Trim Shipping Cost Ratio',
    category: 'Finance & Operations',
    priority: 'Medium',
    status: 'Pending Review',
    sourceAgents: ['Finance Agent', 'Manager Agent'],
    problemIdentified:
      'Shipping & Fulfillment costs reached $36,810 (11.0% of total expenses / 7.6% of revenue), growing slightly faster than order volume in Q4.',
    supportingData: [
      'Monthly order volume scaled from 228 orders (Jan) to 362 orders (Dec) — a 58.8% increase — qualifying the store for mid-tier carrier volume discounts.',
    ],
    suggestedAction:
      'Consolidate regional parcel volume with primary carrier under a 350+ monthly shipment tier and set free-shipping threshold at $125.',
    expectedImpact: 'Save $420 – $610/month (~$5,800 annualized operating cost reduction).',
    confidence: 81,
    uncertaintyNote:
      'Demonstration example — actual savings depend on carrier zone mix and dimensional weight.',
  },
]
