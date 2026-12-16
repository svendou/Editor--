export interface BaseConversionResult {
  valid: boolean
  dec: string
  hex: string
  bin: string
  oct: string
  error?: string
}

export function convertNumberBase(raw: string, radix: 2 | 8 | 10 | 16): BaseConversionResult {
  const s = raw.trim().replace(/[\s_]/g, '')
  if (!s) return { valid: false, dec: '', hex: '', bin: '', oct: '' }
  try {
    const neg = s.startsWith('-')
    const body = (neg ? s.slice(1) : s).replace(/^0[xXbBoO]/, '')
    let val: bigint
    if (radix === 16) val = BigInt('0x' + body)
    else if (radix === 2) val = BigInt('0b' + body)
    else if (radix === 8) val = BigInt('0o' + body)
    else val = BigInt(body)
    if (neg) val = -val
    const sign = val < 0n ? '-' : ''
    const abs = val < 0n ? -val : val
    return {
      valid: true,
      dec: `${sign}${abs.toString(10)}`,
      hex: `${sign}0x${abs.toString(16).toUpperCase()}`,
      bin: `${sign}0b${abs.toString(2)}`,
      oct: `${sign}0o${abs.toString(8)}`,
    }
  } catch {
    return { valid: false, dec: '', hex: '', bin: '', oct: '', error: 'Invalid integer for selected base' }
  }
}

export function textToUtf8Hex(text: string): string {
  const bytes = new TextEncoder().encode(text)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')
}
