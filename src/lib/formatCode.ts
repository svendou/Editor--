export function formatSql(src: string): string {
  const cleaned = src.replace(/\s+/g, ' ').trim()
  if (!cleaned) return src

  const majorClauses = [
    'SELECT',
    'FROM',
    'LEFT OUTER JOIN',
    'RIGHT OUTER JOIN',
    'FULL OUTER JOIN',
    'LEFT JOIN',
    'RIGHT JOIN',
    'INNER JOIN',
    'CROSS JOIN',
    'JOIN',
    'WHERE',
    'GROUP BY',
    'HAVING',
    'ORDER BY',
    'LIMIT',
    'OFFSET',
    'UNION ALL',
    'UNION',
    'INSERT INTO',
    'VALUES',
    'UPDATE',
    'SET',
    'DELETE FROM',
    'ON',
  ]

  let out = cleaned
  for (const kw of majorClauses) {
    const re = new RegExp(`\\b(${kw.replace(/ /g, '\\s+')})\\b`, 'gi')
    out = out.replace(re, (m) => `\n${m.toUpperCase()}`)
  }
  out = out.replace(/\b(AND|OR)\b/gi, (m) => `\n  ${m.toUpperCase()}`)
  out = out.replace(/,\s*/g, ',\n  ')
  out = out.replace(/;\s*/g, ';\n\n')
  return out.replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').trim()
}

export function formatXmlHtml(src: string): string {
  const normalized = src
    .replace(/>\s+</g, '><')
    .trim()
  if (!normalized) return src

  const tokens = normalized.split(/(<[^>]+>)/g).filter((t) => t.length > 0)
  const lines: string[] = []
  let depth = 0
  const voidTags = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
  ])

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    if (!tok.startsWith('<')) {
      const text = tok.trim()
      if (text) lines.push('  '.repeat(depth) + text)
      continue
    }
    if (/^<\//.test(tok)) {
      depth = Math.max(0, depth - 1)
      lines.push('  '.repeat(depth) + tok)
      continue
    }
    const isCommentOrDecl = /^<!--|^<\?|^<!/i.test(tok)
    const isSelfClosing = /\/>$/.test(tok)
    const tagMatch = tok.match(/^<([a-zA-Z0-9:_-]+)/)
    const tagName = tagMatch ? tagMatch[1].toLowerCase() : ''
    const isVoid = voidTags.has(tagName)

    // Keep short inline <tag>text</tag> on one line
    const next = tokens[i + 1]
    const nextNext = tokens[i + 2]
    if (
      !isCommentOrDecl &&
      !isSelfClosing &&
      !isVoid &&
      next &&
      !next.startsWith('<') &&
      next.trim().length <= 60 &&
      nextNext &&
      nextNext.toLowerCase() === `</${tagName}>`
    ) {
      lines.push('  '.repeat(depth) + tok + next.trim() + nextNext)
      i += 2
      continue
    }

    lines.push('  '.repeat(depth) + tok)
    if (!isCommentOrDecl && !isSelfClosing && !isVoid) {
      depth += 1
    }
  }

  return lines.join('\n')
}

export function minifyXmlHtml(src: string): string {
  return src
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim()
}


export function detectIndentation(content: string): { kind: 'tabs' | 'spaces'; size: number } | null {
  const lines = content.split(/\r?\n/)
  let tabLines = 0
  let space2 = 0
  let space4 = 0
  let checked = 0

  for (let i = 0; i < lines.length && checked < 400; i += 1) {
    const line = lines[i]
    if (!line || line.trim().length === 0) continue
    checked += 1
    if (line.startsWith('\t')) {
      tabLines += 1
    } else {
      const m = line.match(/^( +)\S/)
      if (m) {
        const len = m[1].length
        if (len === 2 || (len % 2 === 0 && len % 4 !== 0)) space2 += 1
        else if (len % 4 === 0) space4 += 1
      }
    }
  }

  const total = tabLines + space2 + space4
  if (total < 3) return null
  if (tabLines > space2 + space4) return { kind: 'tabs', size: 4 }
  if (space2 >= space4) return { kind: 'spaces', size: 2 }
  return { kind: 'spaces', size: 4 }
}
