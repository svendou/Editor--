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
