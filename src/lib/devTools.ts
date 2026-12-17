export function base64EncodeUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

export function base64DecodeUtf8(text: string): string {
  const binary = atob(text.trim())
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
}

export function urlEncodeText(text: string): string {
  return encodeURIComponent(text)
}

export function urlDecodeText(text: string): string {
  return decodeURIComponent(text.trim())
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function convertTimestampOrDate(text: string): string {
  const trimmed = text.trim()
  if (/^\d{10}$/.test(trimmed)) {
    const d = new Date(Number(trimmed) * 1000)
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
  }
  if (/^\d{13}$/.test(trimmed)) {
    const d = new Date(Number(trimmed))
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`
  }
  const parsed = Date.parse(trimmed.replace(' ', 'T'))
  if (!Number.isNaN(parsed)) {
    return String(Math.floor(parsed / 1000))
  }
  throw new Error('Unrecognized timestamp or date')
}

export function linesToCommaList(text: string): string {
  return text
    .split(/\r\n|\r|\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join(', ')
}

export function linesToSqlIn(text: string): string {
  const items = text
    .split(/\r\n|\r|\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => `'${l.replace(/'/g, "''")}'`)
  return `(${items.join(', ')})`
}


export function unicodeEscape(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    if (code > 127) {
      out += '\\u' + code.toString(16).padStart(4, '0')
    } else {
      out += text[i]
    }
  }
  return out
}

export function unicodeUnescape(text: string): string {
  return text
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)))
}

export function jsonStringEscape(text: string): string {
  return JSON.stringify(text).slice(1, -1)
}

export function jsonStringUnescape(text: string): string {
  const trimmed = text.trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    const parsed = JSON.parse(trimmed)
    return typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2)
  }
  return JSON.parse('"' + text.replace(/(?<!\\)"/g, '\\"') + '"')
}

function decodeBase64UrlUtf8(seg: string): string {
  const norm = seg.replace(/-/g, '+').replace(/_/g, '/')
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4))
  return base64DecodeUtf8(norm + pad)
}

export function decodeJwtToken(text: string): string {
  const token = text.trim().replace(/^Bearer\s+/i, '')
  const parts = token.split('.')
  if (parts.length < 2) throw new Error('Invalid JWT')
  const header = JSON.parse(decodeBase64UrlUtf8(parts[0]))
  const payload = JSON.parse(decodeBase64UrlUtf8(parts[1])) as Record<string, unknown>
  const meta: Record<string, string> = {}
  for (const key of ['iat', 'exp', 'nbf']) {
    const v = payload[key]
    if (typeof v === 'number' && Number.isFinite(v)) {
      meta[key] = new Date(v * 1000).toISOString()
    }
  }
  return JSON.stringify(
    Object.keys(meta).length > 0 ? { header, payload, timestamps: meta } : { header, payload },
    null,
    2
  )
}

export function toggleCamelSnake(text: string): string {
  const hasUnderscore = /[a-z0-9]_[a-z]/i.test(text)
  if (hasUnderscore) {
    return text.replace(/_([a-zA-Z0-9])/g, (_m, ch: string) => ch.toUpperCase())
  }
  return text.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
}


export function stripAnsiCodes(text: string): string {
  // Strip CSI & OSC terminal escape sequences (colors, cursor codes, hyperlinks)
  return text
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '')
}


function displayWidth(s: string): number {
  let w = 0
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0
    w += cp > 0x2e7f ? 2 : 1
  }
  return w
}

function padDisplayEnd(s: string, target: number): string {
  const diff = target - displayWidth(s)
  return diff > 0 ? s + ' '.repeat(diff) : s
}

function parseDelimitedLine(line: string, delim: string): string[] {
  if (delim === '\t') return line.split('\t').map((c) => c.trim())
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delim) {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}

export function csvToMarkdownTable(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length === 0) throw new Error('Empty input')
  const delim = lines[0].includes('\t') ? '\t' : ','
  const rows = lines.map((l) => parseDelimitedLine(l, delim))
  const cols = Math.max(...rows.map((r) => r.length))
  const norm = rows.map((r) => Array.from({ length: cols }, (_v, i) => (r[i] ?? '').replace(/\|/g, '\\|')))
  const widths = Array.from({ length: cols }, (_v, c) =>
    Math.max(3, ...norm.map((r) => displayWidth(r[c])))
  )
  const formatRow = (r: string[]) =>
    '| ' + r.map((cell, c) => padDisplayEnd(cell, widths[c])).join(' | ') + ' |'
  const sep = '| ' + widths.map((w) => '-'.repeat(w)).join(' | ') + ' |'
  return [formatRow(norm[0]), sep, ...norm.slice(1).map(formatRow)].join('\n')
}

export function alignMarkdownTable(text: string): string {
  const rawLines = text.split(/\r?\n/)
  const out: string[] = []
  let i = 0
  while (i < rawLines.length) {
    if (
      rawLines[i].includes('|') &&
      i + 1 < rawLines.length &&
      /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(rawLines[i + 1])
    ) {
      const block: string[] = []
      while (i < rawLines.length && rawLines[i].includes('|') && rawLines[i].trim() !== '') {
        block.push(rawLines[i])
        i += 1
      }
      const splitRow = (line: string) =>
        line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const parsed = block.map(splitRow)
      const cols = Math.max(...parsed.map((r) => r.length))
      const aligns = parsed[1].map((cell) => {
        const left = cell.startsWith(':')
        const right = cell.endsWith(':')
        return left && right ? 'center' : right ? 'right' : left ? 'left' : 'none'
      })
      const widths = Array.from({ length: cols }, (_v, c) =>
        Math.max(
          3,
          ...parsed
            .filter((_r, idx) => idx !== 1)
            .map((r) => displayWidth(r[c] ?? ''))
        )
      )
      parsed.forEach((r, idx) => {
        if (idx === 1) {
          const sepCells = widths.map((w, c) => {
            const a = aligns[c] ?? 'none'
            if (a === 'center') return ':' + '-'.repeat(Math.max(1, w - 2)) + ':'
            if (a === 'right') return '-'.repeat(Math.max(2, w - 1)) + ':'
            if (a === 'left') return ':' + '-'.repeat(Math.max(2, w - 1))
            return '-'.repeat(w)
          })
          out.push('| ' + sepCells.join(' | ') + ' |')
        } else {
          const cells = widths.map((w, c) => padDisplayEnd(r[c] ?? '', w))
          out.push('| ' + cells.join(' | ') + ' |')
        }
      })
    } else {
      out.push(rawLines[i])
      i += 1
    }
  }
  return out.join('\n')
}

function sortObjectKeysDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortObjectKeysDeep)
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>
    const sorted: Record<string, unknown> = {}
    for (const k of Object.keys(obj).sort((a, b) => a.localeCompare(b))) {
      sorted[k] = sortObjectKeysDeep(obj[k])
    }
    return sorted
  }
  return val
}

export function sortJsonKeys(text: string): string {
  const parsed = JSON.parse(text)
  return JSON.stringify(sortObjectKeysDeep(parsed), null, 2)
}

export function countLineFrequencies(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
  const counts = new Map<string, number>()
  for (const line of lines) {
    counts.set(line, (counts.get(line) ?? 0) + 1)
  }
  const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const pad = String(entries[0]?.[1] ?? 1).length
  return entries.map(([line, count]) => `${String(count).padStart(pad, ' ')} × ${line}`).join('\n')
}


export function extractUniqueUrls(text: string): string {
  const matches = text.match(/https?:\/\/[^\s"'<>()\[\]{}]+/gi) || []
  const unique = Array.from(new Set(matches.map((u) => u.replace(/[.,;:!?]+$/, ''))))
  if (unique.length === 0) throw new Error('No URLs found')
  return unique.join('\n')
}

export function extractUniqueIps(text: string): string {
  const matches = text.match(/\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g) || []
  const unique = Array.from(new Set(matches))
  if (unique.length === 0) throw new Error('No IPs found')
  return unique.join('\n')
}

export function extractUniqueEmails(text: string): string {
  const matches = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []
  const unique = Array.from(new Set(matches))
  if (unique.length === 0) throw new Error('No emails found')
  return unique.join('\n')
}


export interface NumericStats {
  count: number
  sum: number
  avg: number
}

export function computeSelectionStats(text: string): NumericStats | null {
  if (!text || text.length > 50_000) return null
  const matches = text.match(/(?<![A-Za-z0-9_.])-?\d+(?:\.\d+)?(?![A-Za-z0-9_.])/g)
  if (!matches || matches.length < 2) return null
  let sum = 0
  let count = 0
  for (const m of matches) {
    const n = Number(m)
    if (Number.isFinite(n)) {
      sum += n
      count += 1
    }
  }
  if (count < 2) return null
  return {
    count,
    sum: Number(sum.toFixed(6)),
    avg: Number((sum / count).toFixed(4)),
  }
}

export function countExactOccurrences(content: string, needle: string, cap = 9999): number {
  const q = needle.trim()
  if (!q || q.length < 2 || q.length > 120 || q.includes('\n') || content.length > 2_000_000) {
    return 0
  }
  let count = 0
  let pos = 0
  while (count < cap) {
    const idx = content.indexOf(q, pos)
    if (idx === -1) break
    count += 1
    pos = idx + q.length
  }
  return count
}
