import type { SearchMode } from '../components/FindDialog'

export interface MatchItem {
  from: number
  to: number
  line: number
  lineText: string
  text: string
}

export interface SearchResultEntry {
  tabId?: string
  path?: string
  name: string
  line: number
  from: number
  to: number
  lineText: string
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function unescapeExtended(text: string): string {
  return text.replace(/\\([nrt0\\])/g, (_m, ch: string) => {
    if (ch === 'n') return '\n'
    if (ch === 'r') return '\r'
    if (ch === 't') return '\t'
    if (ch === '0') return '\0'
    return '\\'
  })
}

export function buildSearchRegex(
  query: string,
  matchCase: boolean,
  wholeWord: boolean,
  mode: SearchMode,
  dotAll: boolean
): RegExp | null {
  if (!query) return null
  try {
    let flags = matchCase ? 'g' : 'gi'
    if (mode === 'regex' && dotAll) flags += 's'
    let pattern =
      mode === 'regex'
        ? query
        : escapeRegExp(mode === 'extended' ? unescapeExtended(query) : query)
    if (wholeWord) {
      pattern = `\\b(?:${pattern})\\b`
    }
    return new RegExp(pattern, flags)
  } catch {
    return null
  }
}

export function findMatches(
  content: string,
  query: string,
  matchCase: boolean,
  wholeWord: boolean,
  mode: SearchMode,
  dotAll: boolean,
  rangeLimit?: { from: number; to: number } | null
): MatchItem[] {
  const regex = buildSearchRegex(query, matchCase, wholeWord, mode, dotAll)
  if (!regex) return []
  const results: MatchItem[] = []
  let lineStarts: number[] | null = null
  const getLineInfo = (offset: number) => {
    if (!lineStarts) {
      lineStarts = [0]
      for (let i = 0; i < content.length; i++) {
        if (content.charCodeAt(i) === 10) lineStarts.push(i + 1)
      }
    }
    let lo = 0
    let hi = lineStarts.length - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (lineStarts[mid] <= offset) lo = mid + 1
      else hi = mid - 1
    }
    const lineIdx = Math.max(0, hi)
    const start = lineStarts[lineIdx]
    const nextStart = lineIdx + 1 < lineStarts.length ? lineStarts[lineIdx + 1] - 1 : content.length
    const lineText = content.slice(start, nextStart).replace(/\r$/, '').trim().slice(0, 140)
    return { line: lineIdx + 1, lineText }
  }

  let match: RegExpExecArray | null
  while ((match = regex.exec(content)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1
      continue
    }
    const mFrom = match.index
    const mTo = match.index + match[0].length
    if (rangeLimit && (mFrom < rangeLimit.from || mTo > rangeLimit.to)) {
      continue
    }
    const info = getLineInfo(mFrom)
    results.push({
      from: mFrom,
      to: mTo,
      line: info.line,
      lineText: info.lineText,
      text: match[0],
    })
    if (results.length >= 5000) break
  }
  return results
}
