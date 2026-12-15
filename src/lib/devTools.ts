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
