import type { ExportRow, MonthRef } from '@core/types'
import { monthValue, STATUS } from './format'

const HEADERS = ['Employee ID', 'Employee name', 'Department', 'Month', 'KPI', 'Target', 'Actual', 'Achievement %', 'Status', 'First submitted', 'Last updated'] as const

function toTable(rows: ExportRow[]): (string | number | null)[][] {
  return rows.map((r) => [
    r.employee_id,
    r.employee_name,
    r.department,
    monthValue(r),
    r.kpi_name,
    r.target,
    r.actual,
    r.achievement,
    STATUS[r.status].label,
    r.submission_date,
    r.updated_at,
  ])
}

/** Text that a spreadsheet would run as a formula is prefixed with a quote. */
const safeText = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s)

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportCsv(rows: ExportRow[], m: MonthRef) {
  const esc = (v: string | number | null) => {
    if (v === null) return ''
    const s = typeof v === 'number' ? String(v) : safeText(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [HEADERS.join(','), ...toTable(rows).map((r) => r.map(esc).join(','))].join('\r\n')
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `epts-${monthValue(m)}.csv`)
}

export async function exportXlsx(rows: ExportRow[], m: MonthRef) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const header = HEADERS.map((h) => ({ value: h, fontWeight: 'bold' as const }))
  const body = toTable(rows).map((r) =>
    r.map((v) => (v === null ? null : typeof v === 'number' ? { value: v, type: Number } : { value: safeText(v), type: String })),
  )
  const blob = await writeXlsxFile([header, ...body], { columns: HEADERS.map((h) => ({ width: Math.max(12, h.length + 4) })) }).toBlob()
  download(blob, `epts-${monthValue(m)}.xlsx`)
}
