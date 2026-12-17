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

function escapeDelimitedCell(val: string, delim: ',' | '\t'): string {
  if (val.includes(delim) || val.includes('"') || val.includes('\n') || val.includes('\r')) {
    return `"${val.replace(/"/g, '""')}"`
  }
  return val
}

export function serializeDelimitedTable(headers: string[], rows: string[][], delimiter: ',' | '\t' = ','): string {
  const lines = [
    headers.map((h) => escapeDelimitedCell(h, delimiter)).join(delimiter),
    ...rows.map((r) => r.map((c) => escapeDelimitedCell(c, delimiter)).join(delimiter)),
  ]
  return lines.join('\n')
}

export function tableToMarkdown(headers: string[], rows: string[][]): string {
  const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
  const head = `| ${headers.map(esc).join(' | ')} |`
  const sep = `| ${headers.map(() => '---').join(' | ')} |`
  const body = rows.map((r) => `| ${headers.map((_, i) => esc(r[i] ?? '')).join(' | ')} |`)
  return [head, sep, ...body].join('\n')
}

export function tableToJson(headers: string[], rows: string[][]): string {
  const objs = rows.map((r) => {
    const o: Record<string, string> = {}
    headers.forEach((h, i) => {
      o[h || `col_${i + 1}`] = r[i] ?? ''
    })
    return o
  })
  return JSON.stringify(objs, null, 2)
}

export function tableToSqlInsert(headers: string[], rows: string[][], tableName = 'imported_table'): string {
  const safeTable = tableName.replace(/[^A-Za-z0-9_]/g, '_') || 'imported_table'
  const cols = headers.map((h, i) => `\`${(h || `col_${i + 1}`).replace(/`/g, '``')}\``).join(', ')
  return rows
    .map((r) => {
      const vals = headers
        .map((_, i) => {
          const v = r[i] ?? ''
          if (v === '') return 'NULL'
          if (/^-?\d+(?:\.\d+)?$/.test(v) && !(v.length > 1 && v.startsWith('0') && !v.startsWith('0.'))) {
            return v
          }
          return `'${v.replace(/'/g, "''")}'`
        })
        .join(', ')
      return `INSERT INTO \`${safeTable}\` (${cols}) VALUES (${vals});`
    })
    .join('\n')
}

export function parseJsonLinesTable(content: string): ParsedTable {
  const lines = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const keyOrder: string[] = []
  const keySet = new Set<string>()
  const records: Array<Record<string, string>> = []

  for (const ln of lines) {
    try {
      const parsed = JSON.parse(ln)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const rec: Record<string, string> = {}
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (!keySet.has(k) && keyOrder.length < 60) {
            keySet.add(k)
            keyOrder.push(k)
          }
          rec[k] = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
        }
        records.push(rec)
      }
    } catch {
      // skip non-JSON lines
    }
  }

  const rows = records.map((rec) => keyOrder.map((k) => rec[k] ?? ''))
  return { headers: keyOrder, rows, delimiter: ',', totalRows: rows.length }
}
