import { useState } from 'react'
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react'
import { apiClient } from '../../utils/apiClient'

const DATA_TYPES = [
  {
    id: 'products',
    label: 'Products & Inventory',
    hint: 'Updates Overview, Sales, and Inventory pages',
    sample:
      'name,sku,category,price,cost,stock,reorderLevel\nWireless Mouse,SKU-WM-01,Electronics,29.99,14.00,45,10\nErgonomic Keyboard,SKU-EK-02,Electronics,79.99,38.00,8,12',
  },
  {
    id: 'orders',
    label: 'Orders & Sales',
    hint: 'Updates Overview, Sales, and Finance pages',
    sample:
      'orderNumber,customerName,category,totalAmount,profit,status,orderDate\nORD-9001,Acme Corp,Electronics,450.00,160.00,Completed,2026-12-01\nORD-9002,Northwind,Apparel,220.00,75.00,Completed,2026-12-02',
  },
  {
    id: 'customers',
    label: 'Customers',
    hint: 'Updates Customer Insights page',
    sample:
      'name,email,segment,totalSpent,ordersCount\nPriya Sharma,priya@example.com,VIP,1850.00,12\nRahul Verma,rahul@example.com,Regular,420.00,3',
  },
  {
    id: 'expenses',
    label: 'Expenses',
    hint: 'Updates Overview and Finance & Expenses pages',
    sample:
      'title,category,amount,expenseDate\nCloud Hosting,Infrastructure,120.00,2026-12-01\nOffice Supplies,Operations,65.50,2026-12-03',
  },
]

function parseCsvText(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return []

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''))
  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''))
    const row = {}
    headers.forEach((h, i) => {
      if (h) row[h] = values[i] ?? ''
    })
    return row
  })
}

export function UploadDataModal({ open, onClose, onSuccess }) {
  const [selectedType, setSelectedType] = useState('products')
  const [rows, setRows] = useState([])
  const [fileName, setFileName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  if (!open) return null

  const activeConfig = DATA_TYPES.find((t) => t.id === selectedType) || DATA_TYPES[0]

  const handleFileChange = async (e) => {
    setError('')
    setSuccessMsg('')
    const file = e.target.files?.[0]
    if (!file) return

    setFileName(file.name)
    try {
      const text = await file.text()
      let parsed = []
      if (file.name.toLowerCase().endsWith('.json')) {
        const json = JSON.parse(text)
        parsed = Array.isArray(json) ? json : json.rows || []
      } else {
        parsed = parseCsvText(text)
      }
      if (!parsed.length) {
        setError('No valid data rows found in the file.')
        setRows([])
        return
      }
      setRows(parsed)
    } catch {
      setError('Could not read file. Please upload a valid CSV or JSON file.')
      setRows([])
    }
  }

  const handleDownloadSample = () => {
    const blob = new Blob([activeConfig.sample], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sample-${selectedType}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleUpload = async () => {
    if (!rows.length) {
      setError('Please select a CSV or JSON file first.')
      return
    }
    setSubmitting(true)
    setError('')
    setSuccessMsg('')
    try {
      const res = await apiClient.post('/data/upload', {
        type: selectedType,
        rows,
      })
      setSuccessMsg(res?.message || `Uploaded ${rows.length} records successfully.`)
      setRows([])
      setFileName('')
      if (onSuccess) onSuccess()
    } catch (err) {
      setError(err?.message || 'Upload failed. Please check your file and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Upload Business Data
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Import CSV or JSON records to update your dashboard and respective pages.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1. Select Data Type
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {DATA_TYPES.map((dt) => (
                <button
                  key={dt.id}
                  type="button"
                  onClick={() => {
                    setSelectedType(dt.id)
                    setError('')
                    setSuccessMsg('')
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                    selectedType === dt.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="font-medium">{dt.label}</p>
                  <p className="mt-0.5 text-[11px] opacity-75">{dt.hint}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Choose CSV or JSON File
              </label>
              <button
                type="button"
                onClick={handleDownloadSample}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                <Download className="h-3.5 w-3.5" />
                Sample CSV
              </button>
            </div>

            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-blue-500">
              <FileSpreadsheet className="h-7 w-7 text-blue-600 dark:text-blue-400" />
              <span className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                {fileName || 'Click to select a .csv or .json file'}
              </span>
              <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {rows.length > 0
                  ? `${rows.length} row${rows.length === 1 ? '' : 's'} ready to upload`
                  : 'Up to 500 rows per upload'}
              </span>
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              {successMsg}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={submitting || rows.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {submitting ? 'Uploading...' : 'Upload Data'}
          </button>
        </div>
      </div>
    </div>
  )
}
