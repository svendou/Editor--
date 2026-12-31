import { renderMathToMathML } from './renderMath'
import { renderMermaidSvg } from './renderMermaid'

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

const MERMAID_KW = new Set([
  'flowchart','graph','sequenceDiagram','stateDiagram','stateDiagram-v2','classDiagram','erDiagram',
  'mindmap','pie','gantt','journey','gitGraph','timeline','quadrantChart','xychart-beta',
  'subgraph','end','direction','participant','actor','autonumber','Note','note','loop','alt','else',
  'opt','par','and','critical','break','rect','activate','deactivate','state','classDef','class',
  'style','linkStyle','click','title','showData','section','dateFormat','axisFormat',
  'TD','TB','BT','LR','RL','as','over','left','right','of'
])

function highlightCodeBlock(code: string, rawLang: string): string {
  const lang = rawLang.toLowerCase()
  if (!lang || lang === 'text' || lang === 'txt' || lang === 'plain') {
    return escapeHtml(code)
  }

  // Mermaid DSL
  if (lang === 'mermaid' || lang === 'mmd') {
    const re = /(%%[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\|[^|\n]*\|)|(<-\.+->|<==+>|<--+>|-\.+->|-\.+-|==+>|===+|--+[ox>]|---+|-->>|->>|->|--[x)]|-[x)]|~~~+)|(\b[A-Za-z_][A-Za-z0-9_-]*)(?=\s*(?:\[|\(|\{|:::))|(\b[A-Za-z_][A-Za-z0-9_-]*\b)/g
    let out = ''
    let last = 0
    for (const m of code.matchAll(re)) {
      const idx = m.index ?? 0
      if (idx > last) out += escapeHtml(code.slice(last, idx))
      const raw = m[0]
      const tok = escapeHtml(raw)
      if (m[1]) out += `<span class="hl-com">${tok}</span>`
      else if (m[2]) out += `<span class="hl-str">${tok}</span>`
      else if (m[3]) out += `<span class="hl-prop">${tok}</span>`
      else if (m[4]) out += `<span class="hl-sel">${tok}</span>`
      else if (m[5]) out += MERMAID_KW.has(raw) ? `<span class="hl-kw">${tok}</span>` : `<span class="hl-fn">${tok}</span>`
      else if (m[6]) out += MERMAID_KW.has(raw) ? `<span class="hl-kw">${tok}</span>` : tok
      else out += tok
      last = idx + raw.length
    }
    return out + escapeHtml(code.slice(last))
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

  // SQL / Lua / Haskell (languages where '--' is a single-line comment)
  const useDashComment =
    lang === 'sql' ||
    lang === 'pgsql' ||
    lang === 'postgres' ||
    lang === 'mysql' ||
    lang === 'sqlite' ||
    lang === 'lua' ||
    lang === 'haskell' ||
    lang === 'hs'

  const re = useDashComment
    ? /(\/\*[\s\S]*?\*\/|--[^\n]*|#[^\n]*)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g
    : /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g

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
  // 1. Extract inline code spans from raw text BEFORE HTML comments, tags, math & HTML escaping
  const codes: string[] = []
  let s = raw.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codes.push(`<code>${escapeHtml(code)}</code>`) - 1
    return `\u0000CODE${idx}\u0000`
  })

  // Strip inline HTML comments <!-- ... -->
  s = s.replace(/<!--[\s\S]*?-->/g, '')

  // Extract safe inline HTML tags (<br>, <kbd>, <sup>, <sub>, <u>, <ins>, <mark>, <del>, <s>, <b>, <strong>, <i>, <em>, <code>, safe <img>)
  const htmlSnips: string[] = []
  s = s.replace(/<br\s*\/?>/gi, () => {
    const idx = htmlSnips.push('<br />') - 1
    return `\u0000HTML${idx}\u0000`
  })
  s = s.replace(/<code>([\s\S]*?)<\/code>/gi, (_m, inner: string) => {
    const idx = codes.push(`<code>${escapeHtml(inner)}</code>`) - 1
    return `\u0000CODE${idx}\u0000`
  })
  s = s.replace(/<img\b([^>]*?)\/?>/gi, (full, attrs: string) => {
    const srcM = /\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(attrs)
    if (!srcM) return full
    const src = (srcM[1] || srcM[2] || '').trim()
    if (!src || /^(?:javascript|vbscript|data:text\/html):/i.test(src)) return full
    const altM = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)
    const alt = escapeHtml((altM?.[1] ?? altM?.[2] ?? '').trim())
    const wM = /\bwidth\s*=\s*(?:"(\d+%?)"|'(\d+%?)'|(\d+))/i.exec(attrs)
    const widthVal = wM?.[1] || wM?.[2] || wM?.[3] || ''
    const wAttr = widthVal ? ` width="${escapeHtml(widthVal)}"` : ''
    const tag = /^https?:\/\//i.test(src)
      ? `<img src="${escapeHtml(src)}" alt="${alt}"${wAttr} loading="lazy" />`
      : `<img data-local-src="${escapeHtml(src)}" alt="${alt}"${wAttr} class="md-local-img" />`
    const idx = htmlSnips.push(tag) - 1
    return `\u0000HTML${idx}\u0000`
  })

  const SAFE_INLINE_MAP: Record<string, string> = {
    kbd: 'kbd',
    sup: 'sup',
    sub: 'sub',
    u: 'u',
    ins: 'u',
    mark: 'mark',
    del: 'del',
    s: 'del',
    b: 'strong',
    strong: 'strong',
    i: 'em',
    em: 'em',
  }
  // Up to 2 passes so nested safe inline tags like <kbd><b>Ctrl</b>+C</kbd> work
  for (let pass = 0; pass < 2; pass++) {
    const prev = s
    s = s.replace(/<(kbd|sup|sub|u|ins|mark|del|s|b|strong|i|em)>([^<]*?)<\/\1>/gi, (_m, rawTag: string, inner: string) => {
      const outTag = SAFE_INLINE_MAP[rawTag.toLowerCase()] ?? 'span'
      const cls = outTag === 'kbd' ? ' class="md-kbd"' : ''
      const renderedInner = renderInline(inner)
      const idx = htmlSnips.push(`<${outTag}${cls}>${renderedInner}</${outTag}>`) - 1
      return `\u0000HTML${idx}\u0000`
    })
    if (s === prev) break
  }

  // 2. Protect escaped \$ so it renders as literal '$' rather than opening math
  s = s.replace(/\\\$/g, '\u0000DOLLAR\u0000')

  // 3. Extract display math $$...$$ and \[...\] embedded inline
  const maths: string[] = []
  s = s.replace(/\$\$([^$]+?)\$\$/g, (_m, tex: string) => {
    const mml = renderMathToMathML(tex, true)
    const idx = maths.push(`<span class="md-math-display">${mml}</span>`) - 1
    return `\u0000MATH${idx}\u0000`
  })
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_m, tex: string) => {
    const mml = renderMathToMathML(tex, true)
    const idx = maths.push(`<span class="md-math-display">${mml}</span>`) - 1
    return `\u0000MATH${idx}\u0000`
  })

  // 4. Extract inline math \(...\) and $...$ (ignoring currency like $100)
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_m, tex: string) => {
    const mml = renderMathToMathML(tex, false)
    const idx = maths.push(`<span class="md-math-inline">${mml}</span>`) - 1
    return `\u0000MATH${idx}\u0000`
  })
  s = s.replace(/(^|[^\\$0-9A-Za-z])\$([^\s$](?:[^$\n]*[^\s$])?)\$(?![0-9])/g, (_m, pre: string, tex: string) => {
    const mml = renderMathToMathML(tex, false)
    const idx = maths.push(`<span class="md-math-inline">${mml}</span>`) - 1
    return `${pre}\u0000MATH${idx}\u0000`
  })

  // 5. Escape HTML on remaining prose and apply Markdown inline formatting
  s = escapeHtml(s)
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

  // 6. Restore placeholders (HTML snippets may themselves contain MATH/CODE placeholders)
  s = s.replace(/\u0000HTML(\d+)\u0000/g, (_m, i: string) => htmlSnips[Number(i)] ?? '')
  s = s.replace(/\u0000DOLLAR\u0000/g, '$')
  s = s.replace(/\u0000MATH(\d+)\u0000/g, (_m, i: string) => maths[Number(i)] ?? '')
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_m, i: string) => codes[Number(i)] ?? '')
  return s
}

function renderCodeOrDiagramBlock(rawCode: string, rawLang: string): string {
  const langLower = rawLang.toLowerCase()
  const lang = escapeHtml(rawLang)
  const label = lang || 'text'

  // Mermaid visual SVG card with Code/Diagram toggle & zoom controls
  if (langLower === 'mermaid' || langLower === 'mmd') {
    const rendered = renderMermaidSvg(rawCode)
    const highlighted = highlightCodeBlock(rawCode, rawLang)
    if (rendered) {
      return (
        `<div class="md-code-block md-mermaid-card" data-view="diagram" data-zoom="100">` +
        `<div class="md-code-head">` +
        `<span class="md-mermaid-badge">mermaid · ${rendered.kind}</span>` +
        `<div class="md-mermaid-actions">` +
        `<button type="button" class="md-copy-btn md-mm-zoom" data-mm-zoom="out" title="Zoom Out">−</button>` +
        `<button type="button" class="md-copy-btn md-mm-zoom md-mm-zoom-label" data-mm-zoom="reset" title="Reset Zoom">100%</button>` +
        `<button type="button" class="md-copy-btn md-mm-zoom" data-mm-zoom="in" title="Zoom In">+</button>` +
        `<button type="button" class="md-copy-btn md-mm-toggle" data-mm-toggle="1">Code</button>` +
        `<button type="button" class="md-copy-btn" data-copy-code="1">Copy</button>` +
        `</div>` +
        `</div>` +
        `<div class="md-mermaid-stage">${rendered.svg}</div>` +
        `<pre class="md-mermaid-src"><code class="lang-${lang}">${highlighted}</code></pre>` +
        `</div>`
      )
    }
    return `<div class="md-code-block"><div class="md-code-head"><span>${label}</span><button type="button" class="md-copy-btn" data-copy-code="1">Copy</button></div><pre><code class="lang-${lang}">${highlighted}</code></pre></div>`
  }

  // Fenced ```math / ```latex equation blocks
  if (
    (langLower === 'math' || langLower === 'latex' || langLower === 'tex' || langLower === 'katex') &&
    !/\\documentclass|\\begin\{document\}/.test(rawCode)
  ) {
    const mml = renderMathToMathML(rawCode, true)
    if (mml) {
      return `<div class="md-math-block">${mml}</div>`
    }
  }

  const highlighted = highlightCodeBlock(rawCode, rawLang)
  return `<div class="md-code-block"><div class="md-code-head"><span>${label}</span><button type="button" class="md-copy-btn" data-copy-code="1">Copy</button></div><pre><code class="lang-${lang}">${highlighted}</code></pre></div>`
}

function tryConsumeFencedBlock(lines: string[], startIndex: number): { html: string; nextIndex: number } | null {
  const fence = lines[startIndex].match(/^(\s*)(`{3,}|~{3,})([^\n]*)$/)
  if (!fence) return null
  const baseIndent = fence[1].replace(/\t/g, '  ').length
  const fenceChar = fence[2][0]
  const fenceLen = fence[2].length
  const rawLang = (fence[3] || '').trim().split(/\s+/)[0] || ''
  const closeRe = new RegExp(`^\\s*${fenceChar === '`' ? '`' : '~'}{${fenceLen},}\\s*$`)
  const buf: string[] = []
  let i = startIndex + 1
  while (i < lines.length && !closeRe.test(lines[i])) {
    const expanded = lines[i].replace(/^\t+/, (t) => '  '.repeat(t.length))
    let codeLine = expanded
    if (baseIndent > 0) {
      let strip = 0
      while (strip < baseIndent && strip < codeLine.length && codeLine[strip] === ' ') strip += 1
      codeLine = codeLine.slice(strip)
    }
    buf.push(codeLine)
    i += 1
  }
  if (i < lines.length) i += 1
  return {
    html: renderCodeOrDiagramBlock(buf.join('\n'), rawLang),
    nextIndex: i,
  }
}

function tryConsumeHtmlCommentBlock(lines: string[], startIndex: number): { html: string; nextIndex: number } | null {
  const trimmed = lines[startIndex].trim()
  if (!trimmed.startsWith('<!--')) return null
  if (trimmed.endsWith('-->')) {
    return { html: '', nextIndex: startIndex + 1 }
  }
  let i = startIndex + 1
  while (i < lines.length) {
    if (lines[i].indexOf('-->') !== -1) {
      return { html: '', nextIndex: i + 1 }
    }
    i += 1
  }
  return { html: '', nextIndex: lines.length }
}

function stripLeadingSpaces(line: string, count: number): string {
  if (count <= 0) return line
  const expanded = line.replace(/^\t+/, (t) => '  '.repeat(t.length))
  let strip = 0
  while (strip < count && strip < expanded.length && expanded[strip] === ' ') {
    strip += 1
  }
  return expanded.slice(strip)
}

function buildDetailsHtml(rawInner: string, isOpen: boolean): string {
  const trimmed = rawInner.trim()
  let summaryHtml = 'Details'
  let restMd = trimmed

  const sumMatch = /^<summary(?:\s[^>]*)?>([\s\S]*?)<\/summary>[ \t]*\n?/i.exec(trimmed)
  if (sumMatch) {
    const cleanSum = sumMatch[1].trim().replace(/\s*\n\s*/g, ' ')
    summaryHtml = cleanSum ? renderInline(cleanSum) : 'Details'
    restMd = trimmed.slice(sumMatch[0].length)
  }

  const bodyHtml = restMd.trim() ? renderMarkdown(restMd) : ''
  const openAttr = isOpen ? ' open' : ''
  return (
    `<details class="md-details"${openAttr}>` +
    `<summary class="md-summary">${summaryHtml}</summary>` +
    `<div class="md-details-body">${bodyHtml}</div>` +
    `</details>`
  )
}

function tryConsumeDetailsBlock(lines: string[], startIndex: number): { html: string; nextIndex: number } | null {
  const rawFirst = lines[startIndex]
  const baseIndent = getLineIndent(rawFirst)
  const trimmed = rawFirst.trim()
  const openMatch = /^<details(\s+open(?:=(?:"[^"]*"|'[^']*'|[^\s>]*))?)?(?:\s+[^>]*)?>/i.exec(trimmed)
  if (!openMatch) return null

  const isOpen = Boolean(openMatch[1])
  const afterOpen = trimmed.slice(openMatch[0].length)

  // Single-line <details><summary>...</summary>...</details>
  if (/<\/details>\s*$/i.test(afterOpen) && !/<details\b/i.test(afterOpen)) {
    const inner = afterOpen.replace(/<\/details>\s*$/i, '')
    return {
      html: buildDetailsHtml(inner, isOpen),
      nextIndex: startIndex + 1,
    }
  }

  const buf: string[] = []
  if (afterOpen.trim()) buf.push(afterOpen)

  let depth = 1
  let activeFence: { ch: string; len: number } | null = null
  let i = startIndex + 1

  while (i < lines.length) {
    const unindented = stripLeadingSpaces(lines[i], baseIndent)
    const curTrim = unindented.trim()

    // Track fenced code blocks so <details> / </details> inside code never interferes
    if (!activeFence) {
      const fm = /^\s*(`{3,}|~{3,})/.exec(unindented)
      if (fm) {
        activeFence = { ch: fm[1][0], len: fm[1].length }
        buf.push(unindented)
        i += 1
        continue
      }
    } else {
      const closeRe = new RegExp(`^\\s*${activeFence.ch === '`' ? '`' : '~'}{${activeFence.len},}\\s*$`)
      if (closeRe.test(unindented)) {
        activeFence = null
      }
      buf.push(unindented)
      i += 1
      continue
    }

    // Outside code fences: track nested <details> and closing </details>
    if (/^<details(?:\s|>)/i.test(curTrim)) {
      if (!/<\/details>\s*$/i.test(curTrim)) {
        depth += 1
      }
      buf.push(unindented)
      i += 1
      continue
    }

    if (/^<\/details>\s*$/i.test(curTrim)) {
      depth -= 1
      if (depth === 0) {
        i += 1
        break
      }
      buf.push(unindented)
      i += 1
      continue
    }

    if (/<\/details>\s*$/i.test(curTrim)) {
      depth -= 1
      if (depth === 0) {
        const beforeClose = unindented.replace(/<\/details>\s*$/i, '')
        if (beforeClose.trim()) buf.push(beforeClose)
        i += 1
        break
      }
    }

    buf.push(unindented)
    i += 1
  }

  return {
    html: buildDetailsHtml(buf.join('\n'), isOpen),
    nextIndex: i,
  }
}

function tryConsumeMathBlock(lines: string[], startIndex: number): { html: string; nextIndex: number } | null {
  const trimmed = lines[startIndex].trim()

  // 1. Single-line $$ ... $$
  if (trimmed.startsWith('$$') && trimmed.length > 4 && trimmed.endsWith('$$')) {
    const expr = trimmed.slice(2, -2).trim()
    if (expr) {
      return {
        html: `<div class="md-math-block">${renderMathToMathML(expr, true)}</div>`,
        nextIndex: startIndex + 1,
      }
    }
  }

  // 2. Multi-line $$ ... $$
  if (trimmed.startsWith('$$')) {
    const firstRest = trimmed.slice(2)
    const buf: string[] = []
    if (firstRest.trim()) buf.push(firstRest)
    let i = startIndex + 1
    let closed = false
    while (i < lines.length) {
      const cur = lines[i].trim()
      if (cur === '$$') {
        i += 1
        closed = true
        break
      }
      if (cur.endsWith('$$')) {
        const beforeClose = cur.slice(0, -2).trim()
        if (beforeClose) buf.push(beforeClose)
        i += 1
        closed = true
        break
      }
      buf.push(lines[i])
      i += 1
    }
    if (closed && buf.join('\n').trim()) {
      return {
        html: `<div class="md-math-block">${renderMathToMathML(buf.join('\n'), true)}</div>`,
        nextIndex: i,
      }
    }
  }

  // 3. Single-line or multi-line \[ ... \]
  if (trimmed.startsWith('\\[')) {
    if (trimmed.length > 4 && trimmed.endsWith('\\]')) {
      const expr = trimmed.slice(2, -2).trim()
      if (expr) {
        return {
          html: `<div class="md-math-block">${renderMathToMathML(expr, true)}</div>`,
          nextIndex: startIndex + 1,
        }
      }
    }
    const firstRest = trimmed.slice(2)
    const buf: string[] = []
    if (firstRest.trim()) buf.push(firstRest)
    let i = startIndex + 1
    let closed = false
    while (i < lines.length) {
      const cur = lines[i].trim()
      if (cur === '\\]') {
        i += 1
        closed = true
        break
      }
      if (cur.endsWith('\\]')) {
        const beforeClose = cur.slice(0, -2).trim()
        if (beforeClose) buf.push(beforeClose)
        i += 1
        closed = true
        break
      }
      buf.push(lines[i])
      i += 1
    }
    if (closed && buf.join('\n').trim()) {
      return {
        html: `<div class="md-math-block">${renderMathToMathML(buf.join('\n'), true)}</div>`,
        nextIndex: i,
      }
    }
  }

  return null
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
  orderNum: number
  text: string
}

function getLineIndent(line: string): number {
  const m = line.match(/^(\s*)/)
  return m ? m[1].replace(/\t/g, '  ').length : 0
}

function parseListLine(line: string): ListMatch | null {
  const ul = line.match(/^(\s*)[-*+]\s+(.*)$/)
  if (ul) {
    return { indent: ul[1].replace(/\t/g, '  ').length, ordered: false, orderNum: 1, text: ul[2] }
  }
  const ol = line.match(/^(\s*)(\d+)\.\s+(.*)$/)
  if (ol) {
    return {
      indent: ol[1].replace(/\t/g, '  ').length,
      ordered: true,
      orderNum: Number(ol[2]) || 1,
      text: ol[3],
    }
  }
  return null
}

function hasFollowingSiblingItem(lines: string[], fromIndex: number, baseIndent: number, ordered: boolean): boolean {
  let k = fromIndex
  while (k < lines.length) {
    const ln = lines[k]
    if (!ln.trim()) {
      k += 1
      continue
    }
    const ind = getLineIndent(ln)
    if (ind < baseIndent) return false
    const pl = parseListLine(ln)
    if (pl && pl.indent === baseIndent) {
      return pl.ordered === ordered
    }
    k += 1
  }
  return false
}

function appendToLastLi(items: string[], extraHtml: string): void {
  if (!extraHtml) return
  if (items.length === 0) {
    items.push(`<li>${extraHtml}</li>`)
    return
  }
  items[items.length - 1] = items[items.length - 1].replace(/<\/li>$/, `${extraHtml}</li>`)
}

function renderListBlock(lines: string[], startIndex: number): { html: string; nextIndex: number } {
  const first = parseListLine(lines[startIndex])!
  const baseIndent = first.indent
  const openTag =
    first.ordered && first.orderNum !== 1 ? `<ol start="${first.orderNum}">` : first.ordered ? '<ol>' : '<ul>'
  const closeTag = first.ordered ? '</ol>' : '</ul>'
  const items: string[] = []
  let i = startIndex

  while (i < lines.length) {
    const parsed = parseListLine(lines[i])
    if (!parsed) break
    if (parsed.indent < baseIndent) break
    if (parsed.indent > baseIndent) {
      const nested = renderListBlock(lines, i)
      appendToLastLi(items, nested.html)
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

    // Absorb nested sublists, indented math/code/details blocks, and continuation paragraphs
    while (i < lines.length) {
      const rawNext = lines[i]
      if (!rawNext.trim()) {
        let peek = i + 1
        while (peek < lines.length && !lines[peek].trim()) peek += 1
        if (peek >= lines.length) break
        const peekIndent = getLineIndent(lines[peek])
        const peekList = parseListLine(lines[peek])
        if (
          peekIndent > baseIndent ||
          (peekList && peekList.indent === baseIndent && peekList.ordered === first.ordered) ||
          (baseIndent > 0 && peekIndent === baseIndent && hasFollowingSiblingItem(lines, peek, baseIndent, first.ordered))
        ) {
          i = peek
          continue
        }
        break
      }

      const nextParsed = parseListLine(rawNext)
      if (nextParsed) {
        if (nextParsed.indent > baseIndent) {
          const nested = renderListBlock(lines, i)
          appendToLastLi(items, nested.html)
          i = nested.nextIndex
          continue
        }
        break
      }

      const lineIndent = getLineIndent(rawNext)
      const belongsToItem =
        lineIndent > baseIndent ||
        (baseIndent > 0 && lineIndent === baseIndent && hasFollowingSiblingItem(lines, i, baseIndent, first.ordered))
      if (!belongsToItem) break

      // Indented HTML comment
      const commentHit = tryConsumeHtmlCommentBlock(lines, i)
      if (commentHit) {
        i = commentHit.nextIndex
        continue
      }

      // Indented <details>...</details> block
      const detailsHit = tryConsumeDetailsBlock(lines, i)
      if (detailsHit) {
        appendToLastLi(items, detailsHit.html)
        i = detailsHit.nextIndex
        continue
      }

      // Indented fenced code / diagram block
      const fenceHit = tryConsumeFencedBlock(lines, i)
      if (fenceHit) {
        appendToLastLi(items, fenceHit.html)
        i = fenceHit.nextIndex
        continue
      }

      // Indented display math block ($$...$$ or \[...\])
      const mathHit = tryConsumeMathBlock(lines, i)
      if (mathHit) {
        appendToLastLi(items, mathHit.html)
        i = mathHit.nextIndex
        continue
      }

      // Indented continuation paragraph
      const contLines: string[] = []
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !parseListLine(lines[i]) &&
        !/^(?:#{1,6}\s|\s*(?:`{3,}|~{3,})|\s*(?:\$\$|\\\[)|\s*<details(?:\s|>)|\s*<!--|\s*(?:---|\*\*\*|___)\s*$)/i.test(lines[i])
      ) {
        const curInd = getLineIndent(lines[i])
        const ok =
          curInd > baseIndent ||
          (baseIndent > 0 && curInd === baseIndent && hasFollowingSiblingItem(lines, i, baseIndent, first.ordered))
        if (!ok) break
        contLines.push(renderInline(lines[i].trim()))
        i += 1
      }
      if (contLines.length > 0) {
        appendToLastLi(items, `<div class="md-li-cont">${contLines.join('<br />')}</div>`)
      } else {
        break
      }
    }
  }

  return { html: `${openTag}${items.join('')}${closeTag}`, nextIndex: i }
}

export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code / Mermaid / Math block
    const fenceHit = tryConsumeFencedBlock(lines, i)
    if (fenceHit) {
      out.push(fenceHit.html)
      i = fenceHit.nextIndex
      continue
    }

    // HTML comment block <!-- ... -->
    const commentHit = tryConsumeHtmlCommentBlock(lines, i)
    if (commentHit) {
      i = commentHit.nextIndex
      continue
    }

    // Collapsible <details><summary>...</summary>...</details> block
    const detailsHit = tryConsumeDetailsBlock(lines, i)
    if (detailsHit) {
      out.push(detailsHit.html)
      i = detailsHit.nextIndex
      continue
    }

    // Display Math block ($$...$$ or \[...\])
    const mathHit = tryConsumeMathBlock(lines, i)
    if (mathHit) {
      out.push(mathHit.html)
      i = mathHit.nextIndex
      continue
    }

    if (!line.trim()) {
      i += 1
      continue
    }

    // Horizontal rule (Markdown --- / *** / ___ or HTML <hr>)
    if (/^\s*(?:---|\*\*\*|___|<hr\s*\/?>)\s*$/i.test(line)) {
      out.push('<hr />')
      i += 1
      continue
    }

    // Headings
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      out.push(`<h${level}>${renderInline(heading[2].replace(/\s+#+\s*$/, ''))}</h${level}>`)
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
      !/^(#{1,6}\s|\s*(?:`{3,}|~{3,})|\s*(?:\$\$|\\\[)|\s*<details(?:\s|>)|\s*<!--|\s*>\s?|\s*(?:---|\*\*\*|___|<hr\s*\/?>)\s*$)/i.test(lines[i]) &&
      !parseListLine(lines[i])
    ) {
      pLines.push(renderInline(lines[i]))
      i += 1
    }
    if (pLines.length > 0) {
      out.push(`<p>${pLines.join('<br />')}</p>`)
    } else {
      // Defensive forward progress guarantee if a line starts with an unexpected pattern
      out.push(`<p>${renderInline(lines[i])}</p>`)
      i += 1
    }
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
