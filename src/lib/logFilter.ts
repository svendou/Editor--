export interface LogFilterOptions {
  isRegex: boolean
  matchCase: boolean
  invert: boolean
  contextLines: number
}

export interface LogFilterLine {
  lineNumber: number
  text: string
  isMatch: boolean
}

export interface HighlightRule {
  term: string
  color: string
}

export const LOG_PALETTE = [
  '#f87171', // red
  '#fbbf24', // amber
  '#38bdf8', // sky
  '#34d399', // emerald
  '#c084fc', // violet
  '#f472b6', // pink
]

export function parseHighlightRules(raw: string): HighlightRule[] {
  const parts = raw
    .split(/[,，\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const seen = new Set<string>()
  const rules: HighlightRule[] = []
  for (const term of parts) {
    const k = term.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    rules.push({
      term,
      color: LOG_PALETTE[rules.length % LOG_PALETTE.length],
    })
  }
  return rules
}

export function filterLogLines(
  content: string,
  query: string,
  opts: LogFilterOptions
): { lines: LogFilterLine[]; totalLines: number; matchCount: number; error?: string } {
  const rawLines = content.replace(/\r\n?/g, '\n').split('\n')
  const totalLines = rawLines.length
  const q = query.trim()

  if (!q) {
    return {
      lines: rawLines.map((text, i) => ({ lineNumber: i + 1, text, isMatch: true })),
      totalLines,
      matchCount: totalLines,
    }
  }

  let tester: (line: string) => boolean
  if (opts.isRegex) {
    try {
      const re = new RegExp(q, opts.matchCase ? '' : 'i')
      tester = (line) => re.test(line)
    } catch (e) {
      return {
        lines: [],
        totalLines,
        matchCount: 0,
        error: e instanceof Error ? e.message : 'Invalid regex',
      }
    }
  } else {
    const needle = opts.matchCase ? q : q.toLowerCase()
    tester = (line) => (opts.matchCase ? line.includes(needle) : line.toLowerCase().includes(needle))
  }

  const matchedIdx = new Set<number>()
  for (let i = 0; i < totalLines; i++) {
    const hit = tester(rawLines[i])
    if (opts.invert ? !hit : hit) {
      matchedIdx.add(i)
    }
  }

  const ctx = Math.max(0, Math.min(5, Math.floor(opts.contextLines || 0)))
  const included = new Set<number>()
  for (const idx of matchedIdx) {
    const start = Math.max(0, idx - ctx)
    const end = Math.min(totalLines - 1, idx + ctx)
    for (let k = start; k <= end; k++) included.add(k)
  }

  const sorted = [...included].sort((a, b) => a - b)
  const lines: LogFilterLine[] = sorted.map((idx) => ({
    lineNumber: idx + 1,
    text: rawLines[idx],
    isMatch: matchedIdx.has(idx),
  }))

  return { lines, totalLines, matchCount: matchedIdx.size }
}
