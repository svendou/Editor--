export interface RegexMatchItem {
  index: number
  line: number
  match: string
  groups: string[]
}

export interface RegexLabResult {
  matches: RegexMatchItem[]
  truncated: boolean
  replacedPreview?: string
  error?: string
}

const MAX_MATCHES = 2000

function offsetToLine(text: string, offset: number): number {
  let line = 1
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line += 1
  }
  return line
}

export function runRegexLab(
  sample: string,
  pattern: string,
  flags: string,
  replacement?: string
): RegexLabResult {
  if (!pattern) {
    return { matches: [], truncated: false }
  }
  const cleanFlags = [...new Set(flags.replace(/[^gimsu]/g, '').split(''))].join('')
  let re: RegExp
  try {
    re = new RegExp(pattern, cleanFlags)
  } catch (e) {
    return {
      matches: [],
      truncated: false,
      error: e instanceof Error ? e.message : 'Invalid regular expression',
    }
  }

  const matches: RegexMatchItem[] = []
  let truncated = false

  if (cleanFlags.includes('g')) {
    let m: RegExpExecArray | null
    while ((m = re.exec(sample)) !== null) {
      if (matches.length >= MAX_MATCHES) {
        truncated = true
        break
      }
      matches.push({
        index: m.index,
        line: offsetToLine(sample, m.index),
        match: m[0],
        groups: m.slice(1).map((g) => (g === undefined ? '' : g)),
      })
      if (m[0].length === 0) {
        re.lastIndex += 1
        if (re.lastIndex > sample.length) break
      }
    }
  } else {
    const m = re.exec(sample)
    if (m) {
      matches.push({
        index: m.index,
        line: offsetToLine(sample, m.index),
        match: m[0],
        groups: m.slice(1).map((g) => (g === undefined ? '' : g)),
      })
    }
  }

  let replacedPreview: string | undefined
  if (replacement !== undefined) {
    try {
      const repRe = new RegExp(pattern, cleanFlags)
      replacedPreview = sample.replace(repRe, replacement)
    } catch {
      replacedPreview = undefined
    }
  }

  return { matches, truncated, replacedPreview }
}
