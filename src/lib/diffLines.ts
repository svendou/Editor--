export interface DiffLine {
  kind: 'equal' | 'add' | 'del'
  leftNum?: number
  rightNum?: number
  text: string
}

export interface DiffResult {
  lines: DiffLine[]
  added: number
  removed: number
}

export function computeLineDiff(leftText: string, rightText: string): DiffResult {
  const a = leftText.replace(/\r\n/g, '\n').split('\n')
  const b = rightText.replace(/\r\n/g, '\n').split('\n')
  const n = a.length
  const m = b.length

  // For very large files (> 2500 lines), use fast greedy sync diff to keep UI instant
  if (n * m > 4_000_000) {
    const out: DiffLine[] = []
    let added = 0
    let removed = 0
    const max = Math.max(n, m)
    for (let i = 0; i < max; i++) {
      if (i < n && i < m && a[i] === b[i]) {
        out.push({ kind: 'equal', leftNum: i + 1, rightNum: i + 1, text: a[i] })
      } else {
        if (i < n) {
          out.push({ kind: 'del', leftNum: i + 1, text: a[i] })
          removed += 1
        }
        if (i < m) {
          out.push({ kind: 'add', rightNum: i + 1, text: b[i] })
          added += 1
        }
      }
    }
    return { lines: out, added, removed }
  }

  // Standard LCS DP table
  const dp: Int32Array[] = Array.from({ length: n + 1 }, () => new Int32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
    }
  }

  const lines: DiffLine[] = []
  let i = 0
  let j = 0
  let added = 0
  let removed = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ kind: 'equal', leftNum: i + 1, rightNum: j + 1, text: a[i] })
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ kind: 'del', leftNum: i + 1, text: a[i] })
      removed += 1
      i += 1
    } else {
      lines.push({ kind: 'add', rightNum: j + 1, text: b[j] })
      added += 1
      j += 1
    }
  }
  while (i < n) {
    lines.push({ kind: 'del', leftNum: i + 1, text: a[i] })
    removed += 1
    i += 1
  }
  while (j < m) {
    lines.push({ kind: 'add', rightNum: j + 1, text: b[j] })
    added += 1
    j += 1
  }

  return { lines, added, removed }
}

export interface InlineSegment {
  text: string
  kind: 'equal' | 'del' | 'add'
}

export function computeInlineDiff(oldStr: string, newStr: string): {
  left: InlineSegment[]
  right: InlineSegment[]
} {
  if (oldStr === newStr) {
    return {
      left: [{ text: oldStr, kind: 'equal' }],
      right: [{ text: newStr, kind: 'equal' }],
    }
  }
  let pre = 0
  const minLen = Math.min(oldStr.length, newStr.length)
  while (pre < minLen && oldStr.charCodeAt(pre) === newStr.charCodeAt(pre)) {
    pre += 1
  }
  let suf = 0
  while (
    suf < minLen - pre &&
    oldStr.charCodeAt(oldStr.length - 1 - suf) === newStr.charCodeAt(newStr.length - 1 - suf)
  ) {
    suf += 1
  }
  const left: InlineSegment[] = []
  const right: InlineSegment[] = []
  if (pre > 0) {
    left.push({ text: oldStr.slice(0, pre), kind: 'equal' })
    right.push({ text: newStr.slice(0, pre), kind: 'equal' })
  }
  const midOld = oldStr.slice(pre, oldStr.length - suf)
  const midNew = newStr.slice(pre, newStr.length - suf)
  if (midOld) left.push({ text: midOld, kind: 'del' })
  if (midNew) right.push({ text: midNew, kind: 'add' })
  if (suf > 0) {
    left.push({ text: oldStr.slice(oldStr.length - suf), kind: 'equal' })
    right.push({ text: newStr.slice(newStr.length - suf), kind: 'equal' })
  }
  return { left, right }
}

function sortKeysDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortKeysDeep)
  if (val !== null && typeof val === 'object') {
    const out: Record<string, unknown> = {}
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      out[k] = sortKeysDeep((val as Record<string, unknown>)[k])
    }
    return out
  }
  return val
}

export function normalizeSemanticJson(text: string): string {
  try {
    const parsed = JSON.parse(text)
    return JSON.stringify(sortKeysDeep(parsed), null, 2)
  } catch {
    return text
  }
}
