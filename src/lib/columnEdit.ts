export interface ColumnEditOptions {
  mode: 'text' | 'number'
  prefix: string
  suffix: string
  skipEmpty: boolean
  // Number mode options
  start: number
  step: number
  padWidth: number
  radix: 10 | 16
  position: 'start' | 'end'
}

export function applyColumnEdit(text: string, opts: ColumnEditOptions): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  let seq = Number.isFinite(opts.start) ? opts.start : 1
  const step = Number.isFinite(opts.step) ? opts.step : 1
  const pad = Math.max(0, Math.min(12, Math.floor(opts.padWidth || 0)))

  const out = lines.map((line) => {
    if (opts.skipEmpty && line.trim() === '') return line
    if (opts.mode === 'text') {
      return `${opts.prefix}${line}${opts.suffix}`
    }
    const rawNum =
      opts.radix === 16
        ? (seq < 0 ? '-' : '') + Math.abs(Math.trunc(seq)).toString(16).toUpperCase()
        : String(seq)
    const formatted =
      pad > 0
        ? rawNum.startsWith('-')
          ? '-' + rawNum.slice(1).padStart(pad, '0')
          : rawNum.padStart(pad, '0')
        : rawNum
    const token = `${opts.prefix}${formatted}${opts.suffix}`
    seq = Number((seq + step).toFixed(6))
    return opts.position === 'end' ? `${line}${token}` : `${token}${line}`
  })

  return out.join(eol)
}
