export interface ParsedTable {
  headers: string[]
  rows: string[][]
  delimiter: ',' | '\t'
  totalRows: number
}

export interface ColumnStats {
  count: number
  sum: number
  avg: number
  min: number
  max: number
}

export function detectDelimiter(content: string, fileName?: string): ',' | '\t' {
  if (fileName && /\.tsv$/i.test(fileName)) return '\t'
  const firstLine = content.replace(/\r\n?/g, '\n').split('\n')[0] || ''
  const tabs = (firstLine.match(/\t/g) || []).length
  const commas = (firstLine.match(/,/g) || []).length
  return tabs > commas ? '\t' : ','
}

export function parseDelimitedTable(content: string, delimiter?: ',' | '\t', fileName?: string): ParsedTable {
  const delim = delimiter ?? detectDelimiter(content, fileName)
  const src = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const allRows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        cell += ch
      }
    } else {
      if (ch === '"' && cell.length === 0) {
        inQuotes = true
      } else if (ch === delim) {
        row.push(cell)
        cell = ''
      } else if (ch === '\n') {
        row.push(cell)
        if (row.length > 1 || row[0] !== '') {
          allRows.push(row)
        }
        row = []
        cell = ''
      } else {
        cell += ch
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    if (row.length > 1 || row[0] !== '') {
      allRows.push(row)
    }
  }

  if (allRows.length === 0) {
    return { headers: [], rows: [], delimiter: delim, totalRows: 0 }
  }

  const maxCols = allRows.reduce((m, r) => Math.max(m, r.length), 0)
  const headers = Array.from({ length: maxCols }, (_, i) => allRows[0][i] ?? `Col ${i + 1}`)
  const rows = allRows.slice(1).map((r) => {
    if (r.length === maxCols) return r
    return Array.from({ length: maxCols }, (_, i) => r[i] ?? '')
  })

  return { headers, rows, delimiter: delim, totalRows: rows.length }
}

export function sortTableRows(rows: string[][], colIndex: number, dir: 'asc' | 'desc'): string[][] {
  const mul = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const va = (a[colIndex] ?? '').trim()
    const vb = (b[colIndex] ?? '').trim()
    const na = va !== '' ? Number(va.replace(/,/g, '')) : NaN
    const nb = vb !== '' ? Number(vb.replace(/,/g, '')) : NaN
    if (!Number.isNaN(na) && !Number.isNaN(nb)) {
      return (na - nb) * mul
    }
    return va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' }) * mul
  })
}

export function computeColumnStats(rows: string[][], colIndex: number): ColumnStats | null {
  let count = 0
  let sum = 0
  let min = Infinity
  let max = -Infinity
  for (const r of rows) {
    const raw = (r[colIndex] ?? '').trim().replace(/,/g, '')
    if (!raw) continue
    const n = Number(raw)
    if (Number.isFinite(n)) {
      count += 1
      sum += n
      if (n < min) min = n
      if (n > max) max = n
    }
  }
  if (count === 0) return null
  return {
    count,
    sum: Number(sum.toFixed(6)),
    avg: Number((sum / count).toFixed(4)),
    min,
    max,
  }
}
