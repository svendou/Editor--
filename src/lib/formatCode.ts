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
