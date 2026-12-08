import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseCsv } from './csvParser.js'
import { buildDryRunReport, transformAndValidateTheLook } from './theLookTransform.js'

const DEFAULT_DATA_DIR = path.resolve('database/mongodb/data/thelook')

async function readCsvIfExists(filePath) {
  try {
    const content = await fs.readFile(filePath, 'utf8')
    return parseCsv(content)
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

export async function runTheLookDryRun(dataDir = DEFAULT_DATA_DIR) {
  const [distributionCenters, products, users, orders, orderItems, inventoryItems] =
    await Promise.all([
      readCsvIfExists(path.join(dataDir, 'distribution_centers.csv')),
      readCsvIfExists(path.join(dataDir, 'products.csv')),
      readCsvIfExists(path.join(dataDir, 'users.csv')),
      readCsvIfExists(path.join(dataDir, 'orders.csv')),
      readCsvIfExists(path.join(dataDir, 'order_items.csv')),
      readCsvIfExists(path.join(dataDir, 'inventory_items.csv')),
    ])

  if (!products || !users || !orders || !orderItems) {
    return {
      ok: false,
      reason: `Missing required CSV exports in ${dataDir}. See database/mongodb/etl/README.md for BigQuery export instructions.`,
    }
  }

  const transformed = transformAndValidateTheLook({
    distributionCenters: distributionCenters || [],
    products,
    users,
    orders,
    orderItems,
    inventoryItems: inventoryItems || [],
  })

  return {
    ok: true,
    report: buildDryRunReport(transformed),
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const result = await runTheLookDryRun()
  console.log(JSON.stringify(result, null, 2))
  if (!result.ok) process.exitCode = 1
}
