import type { Response } from 'express'

const cell = (v: unknown): string => {
  if (v === null || v === undefined) return ''
  const s = String(v)
  // Quote when needed; also neutralise spreadsheet formula injection (=, +, -, @ at the start).
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const toCsv = (headers: string[], rows: unknown[][]): string =>
  [headers, ...rows].map(r => r.map(cell).join(',')).join('\r\n')

/** Sends a CSV download (UTF-8 BOM so Excel shows ₦ correctly). */
export const sendCsv = (res: Response, filename: string, headers: string[], rows: unknown[][]) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.send(`﻿${toCsv(headers, rows)}`)
}
