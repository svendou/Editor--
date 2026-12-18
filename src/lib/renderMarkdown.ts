function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}


const KW_SET = new Set([
  'abstract','as','async','await','bool','break','case','catch','char','class','const','continue',
  'crate','def','default','delete','do','elif','else','enum','except','export','extends','extern',
  'false','finally','fn','for','from','func','function','go','if','impl','import','in','int',
  'interface','is','lambda','let','loop','match','mod','mut','new','nil','None','not','null',
  'number','or','package','pass','private','protected','pub','public','raise','readonly','ref',
  'return','self','Self','static','str','string','struct','super','switch','this','throw','trait',
  'true','True','False','try','type','typeof','undefined','use','var','void','where','while',
  'with','yield','SELECT','FROM','WHERE','INSERT','INTO','VALUES','UPDATE','SET','DELETE','JOIN',
  'LEFT','RIGHT','INNER','ON','GROUP','ORDER','BY','LIMIT','AS','AND','OR','NOT','NULL','CREATE',
  'TABLE','INDEX','DROP','ALTER','ECHO','echo','fi','then','elif','done','esac','local','export'
])

function highlightCodeBlock(code: string, rawLang: string): string {
  const lang = rawLang.toLowerCase()
  if (!lang || lang === 'text' || lang === 'txt' || lang === 'plain') {
    return escapeHtml(code)
  }

  // CSS / SCSS / Less
  if (lang === 'css' || lang === 'scss' || lang === 'less') {
    const re = /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|((?:--|[a-zA-Z-])+)(?=\s*:)|(\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|ms|s|deg|fr)?\b|#[0-9a-fA-F]{3,8}\b)|(\b[a-zA-Z_-]+(?=\())|([.#][a-zA-Z_-][a-zA-Z0-9_-]*|:[a-zA-Z-]+|\[[^\]]+\])|(@[a-zA-Z-]+)/g
    let out = ''
    let last = 0
    for (const m of code.matchAll(re)) {
      const idx = m.index ?? 0
      if (idx > last) out += escapeHtml(code.slice(last, idx))
      const tok = escapeHtml(m[0])
      if (m[1]) out += `<span class="hl-com">${tok}</span>`
      else if (m[2]) out += `<span class="hl-str">${tok}</span>`
      else if (m[3]) out += `<span class="hl-prop">${tok}</span>`
      else if (m[4]) out += `<span class="hl-num">${tok}</span>`
      else if (m[5]) out += `<span class="hl-fn">${tok}</span>`
      else if (m[6]) out += `<span class="hl-sel">${tok}</span>`
      else if (m[7]) out += `<span class="hl-kw">${tok}</span>`
      else out += tok
      last = idx + m[0].length
    }
    return out + escapeHtml(code.slice(last))
  }

  // HTML / XML / SVG
  if (lang === 'html' || lang === 'xml' || lang === 'svg') {
    const re = /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][a-zA-Z0-9:-]*)|(\s+[a-zA-Z_:][a-zA-Z0-9_.:-]*)(?==)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\/?>)/g
    let out = ''
    let last = 0
    for (const m of code.matchAll(re)) {
      const idx = m.index ?? 0
      if (idx > last) out += escapeHtml(code.slice(last, idx))
      const tok = escapeHtml(m[0])
      if (m[1]) out += `<span class="hl-com">${tok}</span>`
      else if (m[2] || m[5]) out += `<span class="hl-tag">${tok}</span>`
      else if (m[3]) out += `<span class="hl-prop">${tok}</span>`
      else if (m[4]) out += `<span class="hl-str">${tok}</span>`
      else out += tok
      last = idx + m[0].length
    }
    return out + escapeHtml(code.slice(last))
  }

  // JSON / YAML
  if (lang === 'json' || lang === 'jsonc' || lang === 'yaml' || lang === 'yml') {
    const re = /(\/\/[^\n]*|#[^\n]*)|("(?:\\.|[^"\\])*")(?=\s*:)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|^([ \t]*[a-zA-Z0-9_.-]+)(?=\s*:)|(\b(?:true|false|null)\b)|(\b-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/gm
    let out = ''
    let last = 0
    for (const m of code.matchAll(re)) {
      const idx = m.index ?? 0
      if (idx > last) out += escapeHtml(code.slice(last, idx))
      const tok = escapeHtml(m[0])
      if (m[1]) out += `<span class="hl-com">${tok}</span>`
      else if (m[2] || m[4]) out += `<span class="hl-prop">${tok}</span>`
      else if (m[3]) out += `<span class="hl-str">${tok}</span>`
      else if (m[5]) out += `<span class="hl-kw">${tok}</span>`
      else if (m[6]) out += `<span class="hl-num">${tok}</span>`
      else out += tok
      last = idx + m[0].length
    }
    return out + escapeHtml(code.slice(last))
  }

  // General programming languages (JS/TS/Python/Rust/Go/Java/C/C++/SQL/Shell)
  const re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|--[^\n]*)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g
  let out = ''
  let last = 0
  for (const m of code.matchAll(re)) {
    const idx = m.index ?? 0
    if (idx > last) out += escapeHtml(code.slice(last, idx))
    const raw = m[0]
    const tok = escapeHtml(raw)
    if (m[1]) out += `<span class="hl-com">${tok}</span>`
    else if (m[2]) out += `<span class="hl-str">${tok}</span>`
    else if (m[3]) out += `<span class="hl-num">${tok}</span>`
    else if (m[4]) out += KW_SET.has(raw) ? `<span class="hl-kw">${tok}</span>` : `<span class="hl-fn">${tok}</span>`
    else if (m[5]) out += KW_SET.has(raw) ? `<span class="hl-kw">${tok}</span>` : tok
    else out += tok
    last = idx + raw.length
  }
  return out + escapeHtml(code.slice(last))
}

function renderInline(raw: string): string {
  let s = escapeHtml(raw)
  const codes: string[] = []
  s = s.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codes.push(`<code>${code}</code>`) - 1
    return `\u0000CODE${idx}\u0000`
  })
  // Images: remote URLs or local relative paths (hydrated via Tauri readImageDataUrl)
  s = s.replace(
    /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g,
    '<img src="$2" alt="$1" loading="lazy" />'
  )
  s = s.replace(
    /!\[([^\]]*)\]\(([^\s)]+)\)/g,
    '<img data-local-src="$2" alt="$1" class="md-local-img" />'
  )
  s = s.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  )
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>')
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>')
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>')
  s = s.replace(/==([^=]+)==/g, '<mark>$1</mark>')
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_m, i: string) => codes[Number(i)] ?? '')
  return s
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

interface ListMatch {
  indent: number
  ordered: boolean
  text: string
}

function parseListLine(line: string): ListMatch | null {
  const ul = line.match(/^(\s*)[-*+]\s+(.*)$/)
  if (ul) {
    return { indent: ul[1].replace(/\t/g, '  ').length, ordered: false, text: ul[2] }
  }
  const ol = line.match(/^(\s*)\d+\.\s+(.*)$/)
  if (ol) {
    return { indent: ol[1].replace(/\t/g, '  ').length, ordered: true, text: ol[2] }
  }
  return null
}

function renderListBlock(lines: string[], startIndex: number): { html: string; nextIndex: number } {
  const first = parseListLine(lines[startIndex])!
  const baseIndent = first.indent
  const tag = first.ordered ? 'ol' : 'ul'
  const items: string[] = []
  let i = startIndex

  while (i < lines.length) {
    const parsed = parseListLine(lines[i])
    if (!parsed) break
    if (parsed.indent < baseIndent) break
    if (parsed.indent > baseIndent) {
      // Attach nested list to previous <li>
      const nested = renderListBlock(lines, i)
      if (items.length > 0) {
        items[items.length - 1] = items[items.length - 1].replace(/<\/li>$/, `${nested.html}</li>`)
      } else {
        items.push(`<li>${nested.html}</li>`)
      }
      i = nested.nextIndex
      continue
    }
    if (parsed.ordered !== first.ordered) break

    const task = !parsed.ordered ? parsed.text.match(/^\[([ xX])\]\s+(.*)$/) : null
    if (task) {
      const checked = task[1].toLowerCase() === 'x' ? 'checked' : ''
      items.push(`<li class="task"><input type="checkbox" ${checked} /> ${renderInline(task[2])}</li>`)
    } else {
      items.push(`<li>${renderInline(parsed.text)}</li>`)
    }
    i += 1

    // Absorb continuation lines or immediately nested sublists
    while (i < lines.length) {
      const nextParsed = parseListLine(lines[i])
      if (nextParsed && nextParsed.indent > baseIndent) {
        const nested = renderListBlock(lines, i)
        items[items.length - 1] = items[items.length - 1].replace(/<\/li>$/, `${nested.html}</li>`)
        i = nested.nextIndex
      } else {
        break
      }
    }
  }

  return { html: `<${tag}>${items.join('')}</${tag}>`, nextIndex: i }
}

export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block (supports leading indent inside lists, ``` / ~~~, 3+ fence chars, c++/c#/info strings)
    const fence = line.match(/^(\s*)(`{3,}|~{3,})([^\n]*)$/)
    if (fence) {
      const baseIndent = fence[1].replace(/\t/g, '  ').length
      const fenceChar = fence[2][0]
      const fenceLen = fence[2].length
      const rawLang = (fence[3] || '').trim().split(/\s+/)[0] || ''
      const lang = escapeHtml(rawLang)
      const label = lang || 'text'
      const closeRe = new RegExp(`^\\s*${fenceChar === '`' ? '`' : '~'}{${fenceLen},}\\s*$`)
      const buf: string[] = []
      i += 1
      while (i < lines.length && !closeRe.test(lines[i])) {
        let codeLine = lines[i]
        if (baseIndent > 0) {
          let strip = 0
          while (strip < baseIndent && strip < codeLine.length && codeLine[strip] === ' ') strip += 1
          codeLine = codeLine.slice(strip)
        }
        buf.push(codeLine)
        i += 1
      }
      i += 1
      const highlighted = highlightCodeBlock(buf.join('\n'), rawLang)
      out.push(
        `<div class="md-code-block"><div class="md-code-head"><span>${label}</span><button type="button" class="md-copy-btn" data-copy-code="1">Copy</button></div><pre><code class="lang-${lang}">${highlighted}</code></pre></div>`
      )
      continue
    }

    if (!line.trim()) {
      i += 1
      continue
    }

    // Horizontal rule
    if (/^\s*(?:---|\*\*\*|___)\s*$/.test(line)) {
      out.push('<hr />')
      i += 1
      continue
    }

    // Headings
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`)
      i += 1
      continue
    }

    // GFM Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const headers = splitTableRow(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]))
        i += 1
      }
      const th = headers.map((h) => `<th>${renderInline(h)}</th>`).join('')
      const tb = rows
        .map((r) => `<tr>${headers.map((_h, idx) => `<td>${renderInline(r[idx] ?? '')}</td>`).join('')}</tr>`)
        .join('')
      out.push(`<div class="md-table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table></div>`)
      continue
    }

    // Blockquote & GitHub Callout Alerts (> [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION])
    if (/^\s*>\s?/.test(line)) {
      const rawQ: string[] = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        rawQ.push(lines[i].replace(/^\s*>\s?/, ''))
        i += 1
      }
      const alertMatch = rawQ[0]?.trim().match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]$/i)
      if (alertMatch) {
        const kind = alertMatch[1].toLowerCase()
        const labelMap: Record<string, string> = {
          note: 'NOTE',
          tip: 'TIP',
          important: 'IMPORTANT',
          warning: 'WARNING',
          caution: 'CAUTION',
        }
        const body = rawQ.slice(1).map((l) => renderInline(l)).join('<br />')
        out.push(
          `<div class="md-alert md-alert-${kind}"><div class="md-alert-title">${labelMap[kind] ?? kind.toUpperCase()}</div><div class="md-alert-body">${body}</div></div>`
        )
      } else {
        const qLines = rawQ.map((l) => renderInline(l))
        out.push(`<blockquote>${qLines.join('<br />')}</blockquote>`)
      }
      continue
    }

    // Nested unordered / ordered lists
    if (parseListLine(line)) {
      const list = renderListBlock(lines, i)
      out.push(list.html)
      i = list.nextIndex
      continue
    }

    // Paragraph
    const pLines: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6}\s|\s*(?:`{3,}|~{3,})|\s*>\s?|\s*(?:---|\*\*\*|___)\s*$)/.test(lines[i]) &&
      !parseListLine(lines[i])
    ) {
      pLines.push(renderInline(lines[i]))
      i += 1
    }
    out.push(`<p>${pLines.join('<br />')}</p>`)
  }

  return out.join('\n')
}


export function estimateMarkdownReading(md: string): { words: number; minutes: number } {
  const plain = md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/[#>*_~\-\[\]()|]/g, ' ')
  const cjk = (plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length
  const latin = (plain.replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length
  const words = cjk + latin
  const minutes = Math.max(1, Math.round(cjk / 350 + latin / 220))
  return { words, minutes }
}
