import type { ExportRow } from '@core/types'

const HEADERS = ['ID', 'Name', 'Team', 'Month', 'Question', 'Actual', 'Actual B', 'Target', 'Achievement %', 'Overall %', 'State'] as const

function toTable(rows: ExportRow[]): (string | number | null)[][] {
  return rows.map((r) => [r.user_id, r.full_name, r.team_name, r.period_id, r.question, r.value, r.value_b, r.target, r.pct, r.overall, r.state])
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

export function exportCsv(rows: ExportRow[], name: string) {
  const esc = (v: string | number | null) => {
    if (v === null) return ''
    const s = typeof v === 'number' ? String(v) : safeText(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [HEADERS.join(','), ...toTable(rows).map((r) => r.map(esc).join(','))].join('\r\n')
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `${name}.csv`)
}

export async function exportXlsx(rows: ExportRow[], name: string) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const header = HEADERS.map((h) => ({ value: h, fontWeight: 'bold' as const }))
  const body = toTable(rows).map((r) => r.map((v) => (v === null ? null : typeof v === 'number' ? { value: v, type: Number } : { value: safeText(v), type: String })))
  const blob = await writeXlsxFile([header, ...body], { columns: HEADERS.map((h) => ({ width: Math.max(12, h.length + 4) })) }).toBlob()
  download(blob, `${name}.xlsx`)
}

/** PDF: the browser's print dialog ("Save as PDF"), styled by the print rules in index.css. */
export const printPage = () => window.print()
