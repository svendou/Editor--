export interface DocHealthReport {
  lines: number
  chars: number
  nonWhitespaceChars: number
  cjkChars: number
  latinWords: number
  readingMinutes: number
  zeroWidthCount: number
  fullWidthSpaceCount: number
  trailingSpaceLines: number
  eolKind: 'LF' | 'CRLF' | 'Mixed' | 'None'
}

export function inspectDocumentHealth(content: string): DocHealthReport {
  const hasCrlf = content.includes('\r\n')
  const strippedCrlf = content.replace(/\r\n/g, '')
  const hasLf = strippedCrlf.includes('\n')
  const eolKind: DocHealthReport['eolKind'] =
    hasCrlf && hasLf ? 'Mixed' : hasCrlf ? 'CRLF' : hasLf ? 'LF' : 'None'

  const normLines = content.replace(/\r\n?/g, '\n').split('\n')
  const cjkChars = (content.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length
  const latinWords = (content.match(/[A-Za-z0-9_]+/g) || []).length
  const nonWhitespaceChars = content.replace(/\s/g, '').length
  const zeroWidthCount = (content.match(/[\u200B-\u200D\uFEFF]/g) || []).length
  const fullWidthSpaceCount = (content.match(/\u3000/g) || []).length
  const trailingSpaceLines = normLines.filter((ln) => /[ \t]+$/.test(ln)).length
  const readingMinutes = Math.max(1, Math.ceil((cjkChars / 320 + latinWords / 220)))

  return {
    lines: normLines.length,
    chars: content.length,
    nonWhitespaceChars,
    cjkChars,
    latinWords,
    readingMinutes,
    zeroWidthCount,
    fullWidthSpaceCount,
    trailingSpaceLines,
    eolKind,
  }
}

export function sanitizeHiddenChars(content: string): string {
  const eol = content.includes('\r\n') ? '\r\n' : '\n'
  return content
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u3000/g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((ln) => ln.replace(/[ \t]+$/, ''))
    .join(eol)
}

export function toggleMarkdownCheckboxAt(markdown: string, checkboxIndex: number): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n'
  let seen = 0
  let inFence = false
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m = /^(\s*[-*+]\s+\[)([ xX])(\])/.exec(lines[i])
    if (m) {
      if (seen === checkboxIndex) {
        const nextMark = m[2] === ' ' ? 'x' : ' '
        lines[i] = lines[i].replace(/^(\s*[-*+]\s+\[)([ xX])(\])/, `$1${nextMark}$3`)
        return lines.join(eol)
      }
      seen += 1
    }
  }
  return markdown
}
