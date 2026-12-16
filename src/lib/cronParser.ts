export interface CronExplainResult {
  valid: boolean
  summaryZh: string
  summaryEn: string
  nextRuns: string[]
  error?: string
}

function parseField(expr: string, min: number, max: number): Set<number> | null {
  const out = new Set<number>()
  const parts = expr.split(',')
  for (const part of parts) {
    const stepSplit = part.split('/')
    if (stepSplit.length > 2) return null
    const step = stepSplit[1] ? Number(stepSplit[1]) : 1
    if (!Number.isInteger(step) || step <= 0) return null
    const range = stepSplit[0]
    let start = min
    let end = max
    if (range === '*') {
      start = min
      end = max
    } else if (range.includes('-')) {
      const [a, b] = range.split('-').map(Number)
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < min || b > max || a > b) return null
      start = a
      end = b
    } else {
      const n = Number(range)
      if (!Number.isInteger(n) || n < min || n > max) return null
      start = n
      end = stepSplit[1] ? max : n
    }
    for (let v = start; v <= end; v += step) out.add(v)
  }
  return out.size > 0 ? out : null
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function explainCron(expr: string, fromDate = new Date(), count = 5): CronExplainResult {
  const fields = expr.trim().split(/\s+/)
  if (fields.length !== 5) {
    return {
      valid: false,
      summaryZh: '',
      summaryEn: '',
      nextRuns: [],
      error: 'Standard cron requires exactly 5 fields: min hour day month weekday',
    }
  }
  const [fMin, fHour, fDom, fMon, fDow] = fields
  const mins = parseField(fMin, 0, 59)
  const hours = parseField(fHour, 0, 23)
  const doms = parseField(fDom, 1, 31)
  const mons = parseField(fMon, 1, 12)
  const dows = parseField(fDow, 0, 7)
  if (!mins || !hours || !doms || !mons || !dows) {
    return {
      valid: false,
      summaryZh: '',
      summaryEn: '',
      nextRuns: [],
      error: 'Invalid cron field value or range',
    }
  }
  if (dows.has(7)) dows.add(0)

  const summaryZh = `分(${fMin}) · 时(${fHour}) · 日(${fDom}) · 月(${fMon}) · 周(${fDow})`
  const summaryEn = `min(${fMin}) · hour(${fHour}) · dom(${fDom}) · mon(${fMon}) · dow(${fDow})`

  const nextRuns: string[] = []
  const cursor = new Date(fromDate.getTime())
  cursor.setSeconds(0, 0)
  cursor.setMinutes(cursor.getMinutes() + 1)

  const maxIter = 60 * 24 * 366
  for (let i = 0; i < maxIter && nextRuns.length < count; i++) {
    if (
      mons.has(cursor.getMonth() + 1) &&
      doms.has(cursor.getDate()) &&
      dows.has(cursor.getDay()) &&
      hours.has(cursor.getHours()) &&
      mins.has(cursor.getMinutes())
    ) {
      nextRuns.push(
        `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}-${pad2(cursor.getDate())} ${pad2(cursor.getHours())}:${pad2(cursor.getMinutes())}`
      )
    }
    cursor.setMinutes(cursor.getMinutes() + 1)
  }

  return { valid: true, summaryZh, summaryEn, nextRuns }
}
