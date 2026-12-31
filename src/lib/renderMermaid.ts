function escSvg(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function shortHash(input: string): string {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return 'mm' + (h >>> 0).toString(36)
}

function unescapeLabel(raw: string): string {
  let s = raw.trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1)
  }
  return s
    .replace(/#quot;/g, '"')
    .replace(/&quot;/g, '"')
    .replace(/#39;/g, "'")
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\n/g, '\n')
}

function isWideChar(code: number): boolean {
  return (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe30 && code <= 0xfe4f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0x3040 && code <= 0x30ff)
  )
}

function charPx(ch: string, fontSize = 13): number {
  const code = ch.charCodeAt(0)
  if (isWideChar(code)) return fontSize * 1.04
  if (ch === ' ') return fontSize * 0.34
  if (/[A-Z@MW%]/.test(ch)) return fontSize * 0.66
  if (/[il1|!.,;:'"`]/.test(ch)) return fontSize * 0.36
  return fontSize * 0.57
}

function measureTextPx(line: string, fontSize = 13): number {
  let w = 0
  for (let i = 0; i < line.length; i++) {
    w += charPx(line[i], fontSize)
  }
  return w
}

function wrapLabelLines(text: string, maxPx: number, fontSize = 13): string[] {
  const rawLines = text.split('\n')
  const result: string[] = []

  for (const raw of rawLines) {
    const trimmed = raw.trim()
    if (!trimmed) {
      result.push('')
      continue
    }
    if (measureTextPx(trimmed, fontSize) <= maxPx) {
      result.push(trimmed)
      continue
    }

    // Prefer splitting once right before '(' if "prefix (suffix)" exceeds maxPx
    const parenIdx = trimmed.indexOf(' (')
    if (parenIdx > 1) {
      const head = trimmed.slice(0, parenIdx).trim()
      const tail = trimmed.slice(parenIdx + 1).trim()
      if (head && tail && measureTextPx(head, fontSize) <= maxPx) {
        result.push(head)
        for (const sub of wrapSingleParagraph(tail, maxPx, fontSize)) {
          result.push(sub)
        }
        continue
      }
    }

    for (const sub of wrapSingleParagraph(trimmed, maxPx, fontSize)) {
      result.push(sub)
    }
  }

  return result.length > 0 ? result : ['']
}

function wrapSingleParagraph(line: string, maxPx: number, fontSize: number): string[] {
  if (measureTextPx(line, fontSize) <= maxPx) return [line]

  // Tokenize into breakable chunks (keep ASCII words together, allow break after spaces, '/', '+', ',', '、', '：', ':')
  const tokens: string[] = []
  let cur = ''
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    const wide = isWideChar(ch.charCodeAt(0))
    if (wide) {
      if (cur) {
        tokens.push(cur)
        cur = ''
      }
      tokens.push(ch)
    } else if (ch === ' ') {
      if (cur) {
        tokens.push(cur)
        cur = ''
      }
      tokens.push(' ')
    } else if (ch === '/' || ch === '+' || ch === ',' || ch === ':') {
      cur += ch
      tokens.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur) tokens.push(cur)

  const lines: string[] = []
  let buf = ''
  let bufPx = 0

  for (const tok of tokens) {
    if (!buf && tok === ' ') continue
    const tpx = measureTextPx(tok, fontSize)
    if (buf && bufPx + tpx > maxPx) {
      lines.push(buf.trim())
      if (tok === ' ') {
        buf = ''
        bufPx = 0
      } else {
        buf = tok
        bufPx = tpx
      }
    } else {
      buf += tok
      bufPx += tpx
    }
  }
  if (buf.trim()) lines.push(buf.trim())
  return lines.length > 0 ? lines : [line]
}

export type MermaidDiagramKind =
  | 'flowchart'
  | 'sequence'
  | 'state'
  | 'class'
  | 'er'
  | 'mindmap'
  | 'pie'

export interface MermaidRenderResult {
  kind: MermaidDiagramKind
  svg: string
}

type NodeShape =
  | 'rect'
  | 'round'
  | 'stadium'
  | 'subroutine'
  | 'cylinder'
  | 'circle'
  | 'diamond'
  | 'hexagon'
  | 'parallelogram'
  | 'trapezoid'
  | 'asymmetric'
  | 'start'
  | 'end'
  | 'classBox'

interface CustomNodeStyle {
  fill?: string
  stroke?: string
  color?: string
  strokeDasharray?: string
}

interface FlowNode {
  id: string
  label: string
  shape: NodeShape
  explicit: boolean
  order: number
  className?: string
  style?: CustomNodeStyle
  details?: string[]
  // Computed layout metrics
  lines: string[]
  w: number
  h: number
  rank: number
  x: number
  y: number
  dummy?: boolean
}

type EdgeLineStyle = 'solid' | 'dotted' | 'thick' | 'invisible'
type ArrowHead = 'arrow' | 'none' | 'circle' | 'cross' | 'open' | 'inherit' | 'diamond'

interface FlowEdge {
  from: string
  to: string
  label: string
  lineStyle: EdgeLineStyle
  startHead: ArrowHead
  endHead: ArrowHead
  reversed?: boolean
}

interface SubgraphBox {
  id: string
  title: string
  nodeIds: string[]
  childSubgraphs: SubgraphBox[]
}

type Direction = 'TD' | 'TB' | 'BT' | 'LR' | 'RL'

function stripCommentsAndDirectives(raw: string): string[] {
  let cleaned = raw.replace(/\r\n?/g, '\n').trim()
  // Strip YAML frontmatter --- ... ---
  if (cleaned.startsWith('---\n')) {
    const endFm = cleaned.indexOf('\n---\n', 4)
    if (endFm !== -1) cleaned = cleaned.slice(endFm + 5)
  }
  // Strip %%{init: ...}%% directives
  cleaned = cleaned.replace(/%%\{[\s\S]*?\}%%/g, '')

  const out: string[] = []
  for (const rawLine of cleaned.split('\n')) {
    // Strip %% comment outside quotes
    let inQuote: string | null = null
    let cut = rawLine.length
    for (let i = 0; i < rawLine.length; i++) {
      const c = rawLine[i]
      if ((c === '"' || c === "'") && rawLine[i - 1] !== '\\') {
        if (inQuote === c) inQuote = null
        else if (!inQuote) inQuote = c
      } else if (!inQuote && c === '%' && rawLine[i + 1] === '%') {
        cut = i
        break
      }
    }
    const line = rawLine.slice(0, cut).trim()
    if (line) out.push(line)
  }
  return out
}

function splitSemicolonStatements(line: string): string[] {
  const parts: string[] = []
  let inQuote: string | null = null
  let depth = 0
  let last = 0
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if ((c === '"' || c === "'") && line[i - 1] !== '\\') {
      if (inQuote === c) inQuote = null
      else if (!inQuote) inQuote = c
      continue
    }
    if (inQuote) continue
    if (c === '[' || c === '(' || c === '{') depth += 1
    else if ((c === ']' || c === ')' || c === '}') && depth > 0) depth -= 1
    else if (c === ';' && depth === 0) {
      const seg = line.slice(last, i).trim()
      if (seg) parts.push(seg)
      last = i + 1
    }
  }
  const tail = line.slice(last).trim()
  if (tail) parts.push(tail)
  return parts
}

function parseStyleProps(spec: string): CustomNodeStyle {
  const st: CustomNodeStyle = {}
  for (const part of spec.split(',')) {
    const kv = part.split(':')
    if (kv.length < 2) continue
    const k = kv[0].trim().toLowerCase()
    const v = kv.slice(1).join(':').trim()
    if (!v) continue
    if (k === 'fill') st.fill = v
    else if (k === 'stroke') st.stroke = v
    else if (k === 'color') st.color = v
    else if (k === 'stroke-dasharray') st.strokeDasharray = v
  }
  return st
}

// ============================================================================
// FLOWCHART LEXER & PARSER
// ============================================================================

interface ParsedNodeToken {
  id: string
  label?: string
  shape?: NodeShape
  className?: string
  nextPos: number
}

interface ParsedEdgeOp {
  lineStyle: EdgeLineStyle
  startHead: ArrowHead
  endHead: ArrowHead
  label: string
  nextPos: number
}

function isEdgeStartAt(s: string, pos: number): boolean {
  const rem = s.slice(pos)
  return /^(?:<--|<-\.|<==|-->|---|-\.->|-\.-|==>|===|--[ox]|--[^-\s]|-\.\s|==\s|~~~|[ox]--)/.test(rem)
}

function scanBalancedBracket(s: string, pos: number, openSeq: string, closeSeq: string): { content: string; endPos: number } | null {
  if (!s.startsWith(openSeq, pos)) return null
  let i = pos + openSeq.length
  let inQuote: string | null = null
  const openCh = openSeq[openSeq.length - 1]
  const closeCh = closeSeq[0]
  let nested = 0

  while (i < s.length) {
    const c = s[i]
    if ((c === '"' || c === "'") && s[i - 1] !== '\\') {
      if (inQuote === c) inQuote = null
      else if (!inQuote) inQuote = c
      i += 1
      continue
    }
    if (!inQuote) {
      if (nested === 0 && s.startsWith(closeSeq, i)) {
        return {
          content: s.slice(pos + openSeq.length, i),
          endPos: i + closeSeq.length,
        }
      }
      if (c === openCh && openCh !== closeCh) {
        nested += 1
      } else if (c === closeCh && nested > 0) {
        nested -= 1
      }
    }
    i += 1
  }
  return null
}

function parseNodeToken(s: string, startPos: number): ParsedNodeToken | null {
  let i = startPos
  while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i += 1
  if (i >= s.length) return null

  // Read node ID
  const idStart = i
  while (i < s.length) {
    const c = s[i]
    if (
      c === ' ' ||
      c === '\t' ||
      c === '[' ||
      c === '(' ||
      c === '{' ||
      c === '>' ||
      c === '&' ||
      c === ';' ||
      (c === ':' && s.startsWith(':::', i))
    ) {
      break
    }
    if (i > idStart && isEdgeStartAt(s, i)) {
      break
    }
    i += 1
  }

  const id = s.slice(idStart, i).trim()
  if (!id || /^(?:end|subgraph|direction|classDef|class|style|linkStyle|click)$/i.test(id)) {
    return null
  }

  let shape: NodeShape | undefined
  let label: string | undefined

  const shapeSpecs: Array<{ open: string; close: string; shape: NodeShape }> = [
    { open: '(((', close: ')))', shape: 'circle' },
    { open: '([', close: '])', shape: 'stadium' },
    { open: '[[', close: ']]', shape: 'subroutine' },
    { open: '[(', close: ')]', shape: 'cylinder' },
    { open: '((', close: '))', shape: 'circle' },
    { open: '{{', close: '}}', shape: 'hexagon' },
    { open: '[/', close: '/]', shape: 'parallelogram' },
    { open: '[\\', close: '\\]', shape: 'parallelogram' },
    { open: '[/', close: '\\]', shape: 'trapezoid' },
    { open: '[\\', close: '/]', shape: 'trapezoid' },
    { open: '[', close: ']', shape: 'rect' },
    { open: '(', close: ')', shape: 'round' },
    { open: '{', close: '}', shape: 'diamond' },
    { open: '>', close: ']', shape: 'asymmetric' },
  ]

  for (const sp of shapeSpecs) {
    if (s.startsWith(sp.open, i)) {
      const hit = scanBalancedBracket(s, i, sp.open, sp.close)
      if (hit) {
        shape = sp.shape
        label = unescapeLabel(hit.content)
        i = hit.endPos
        break
      }
    }
  }

  let className: string | undefined
  if (s.startsWith(':::', i)) {
    i += 3
    const cs = i
    while (i < s.length && /[A-Za-z0-9_-]/.test(s[i])) i += 1
    className = s.slice(cs, i) || undefined
  }

  return { id, label, shape, className, nextPos: i }
}

function parseNodeGroup(s: string, startPos: number): { nodes: ParsedNodeToken[]; nextPos: number } | null {
  const first = parseNodeToken(s, startPos)
  if (!first) return null
  const nodes: ParsedNodeToken[] = [first]
  let i = first.nextPos
  while (i < s.length) {
    let j = i
    while (j < s.length && (s[j] === ' ' || s[j] === '\t')) j += 1
    if (s[j] !== '&') break
    const nxt = parseNodeToken(s, j + 1)
    if (!nxt) break
    nodes.push(nxt)
    i = nxt.nextPos
  }
  return { nodes, nextPos: i }
}

function readPipeLabel(s: string, pos: number): { label: string; nextPos: number } {
  let i = pos
  while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i += 1
  if (s[i] !== '|') return { label: '', nextPos: pos }
  i += 1
  const start = i
  let inQuote: string | null = null
  while (i < s.length) {
    const c = s[i]
    if ((c === '"' || c === "'") && s[i - 1] !== '\\') {
      if (inQuote === c) inQuote = null
      else if (!inQuote) inQuote = c
      i += 1
      continue
    }
    if (!inQuote && c === '|') {
      const raw = s.slice(start, i)
      return { label: unescapeLabel(raw), nextPos: i + 1 }
    }
    i += 1
  }
  return { label: unescapeLabel(s.slice(start)), nextPos: s.length }
}

function scanInlineEdgeLabel(s: string, startPos: number, closers: string[]): { label: string; closer: string; nextPos: number } | null {
  let i = startPos
  let inQuote: string | null = null
  while (i < s.length) {
    const c = s[i]
    if ((c === '"' || c === "'") && s[i - 1] !== '\\') {
      if (inQuote === c) inQuote = null
      else if (!inQuote) inQuote = c
      i += 1
      continue
    }
    if (!inQuote) {
      for (const cl of closers) {
        if (s.startsWith(cl, i)) {
          return {
            label: unescapeLabel(s.slice(startPos, i)),
            closer: cl,
            nextPos: i + cl.length,
          }
        }
      }
    }
    i += 1
  }
  return null
}

function parseEdgeOperator(s: string, startPos: number): ParsedEdgeOp | null {
  let i = startPos
  while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i += 1
  if (i >= s.length) return null
  const rem = s.slice(i)

  // 1. Direct arrow operators (optionally followed by |label|)
  const directPatterns: Array<{
    re: RegExp
    lineStyle: EdgeLineStyle
    startHead: ArrowHead
    endHead: ArrowHead
  }> = [
    { re: /^<-\.+->/, lineStyle: 'dotted', startHead: 'arrow', endHead: 'arrow' },
    { re: /^<==+>/, lineStyle: 'thick', startHead: 'arrow', endHead: 'arrow' },
    { re: /^<--+>/, lineStyle: 'solid', startHead: 'arrow', endHead: 'arrow' },
    { re: /^-\.+->/, lineStyle: 'dotted', startHead: 'none', endHead: 'arrow' },
    { re: /^-\.+-/, lineStyle: 'dotted', startHead: 'none', endHead: 'none' },
    { re: /^==+>/, lineStyle: 'thick', startHead: 'none', endHead: 'arrow' },
    { re: /^===+/, lineStyle: 'thick', startHead: 'none', endHead: 'none' },
    { re: /^~~~+/, lineStyle: 'invisible', startHead: 'none', endHead: 'none' },
    { re: /^o--+o/, lineStyle: 'solid', startHead: 'circle', endHead: 'circle' },
    { re: /^x--+x/, lineStyle: 'solid', startHead: 'cross', endHead: 'cross' },
    { re: /^--+o/, lineStyle: 'solid', startHead: 'none', endHead: 'circle' },
    { re: /^--+x/, lineStyle: 'solid', startHead: 'none', endHead: 'cross' },
    { re: /^--+>/, lineStyle: 'solid', startHead: 'none', endHead: 'arrow' },
    { re: /^---+/, lineStyle: 'solid', startHead: 'none', endHead: 'none' },
  ]

  for (const pat of directPatterns) {
    const m = pat.re.exec(rem)
    if (m) {
      const afterOp = i + m[0].length
      const pipe = readPipeLabel(s, afterOp)
      return {
        lineStyle: pat.lineStyle,
        startHead: pat.startHead,
        endHead: pat.endHead,
        label: pipe.label,
        nextPos: pipe.nextPos,
      }
    }
  }

  // 2. Inline labeled edges:
  //    -- label --> / -- label --- / -. label .-> / -. label .- / == label ==> / == label ===
  if (rem.startsWith('-.')) {
    const hit = scanInlineEdgeLabel(s, i + 2, ['.->', '.-'])
    if (hit && hit.label) {
      return {
        lineStyle: 'dotted',
        startHead: 'none',
        endHead: hit.closer.endsWith('>') ? 'arrow' : 'none',
        label: hit.label,
        nextPos: hit.nextPos,
      }
    }
  }
  if (rem.startsWith('==')) {
    const hit = scanInlineEdgeLabel(s, i + 2, ['==>', '==='])
    if (hit && hit.label) {
      return {
        lineStyle: 'thick',
        startHead: 'none',
        endHead: hit.closer.endsWith('>') ? 'arrow' : 'none',
        label: hit.label,
        nextPos: hit.nextPos,
      }
    }
  }
  if (rem.startsWith('--')) {
    const hit = scanInlineEdgeLabel(s, i + 2, ['--->', '-->', '---', '--o', '--x'])
    if (hit && hit.label) {
      let endHead: ArrowHead = 'none'
      if (hit.closer.endsWith('>')) endHead = 'arrow'
      else if (hit.closer.endsWith('o')) endHead = 'circle'
      else if (hit.closer.endsWith('x')) endHead = 'cross'
      return {
        lineStyle: 'solid',
        startHead: 'none',
        endHead,
        label: hit.label,
        nextPos: hit.nextPos,
      }
    }
  }

  return null
}

// ============================================================================
// SUGIYAMA LAYERED GRAPH LAYOUT + SVG RENDERER
// ============================================================================

function computeNodeDimensions(node: FlowNode): void {
  if (node.dummy) {
    node.lines = []
    node.w = 24
    node.h = 10
    return
  }
  if (node.shape === 'start') {
    node.lines = []
    node.w = 22
    node.h = 22
    return
  }
  if (node.shape === 'end') {
    node.lines = []
    node.w = 26
    node.h = 26
    return
  }
  if (node.shape === 'classBox') {
    const titleLines = wrapLabelLines(node.label, 240, 13)
    const detailLines = (node.details ?? []).map((d) => d.trim()).filter(Boolean)
    node.lines = titleLines
    let maxW = 110
    for (const l of titleLines) maxW = Math.max(maxW, measureTextPx(l, 13))
    for (const d of detailLines) maxW = Math.max(maxW, measureTextPx(d, 11.5))
    node.w = Math.ceil(maxW + 34)
    const headerH = titleLines.length * 19 + 16
    const bodyH = detailLines.length > 0 ? detailLines.length * 17 + 14 : 0
    node.h = headerH + bodyH
    return
  }

  const maxLinePx =
    node.shape === 'diamond' || node.shape === 'circle' || node.shape === 'hexagon' ? 185 : 265
  const lines = wrapLabelLines(node.label || node.id, maxLinePx, 13)
  node.lines = lines

  let textW = 36
  for (const ln of lines) {
    textW = Math.max(textW, measureTextPx(ln, 13))
  }
  const lineH = 19
  const textH = lines.length * lineH

  switch (node.shape) {
    case 'diamond': {
      // Exact inscribed-rectangle guarantee: (textW/2)/(W/2) + (textH/2)/(H/2) < 1
      node.w = Math.ceil(textW * 1.56 + 46)
      node.h = Math.ceil(textH * 1.72 + 34)
      break
    }
    case 'hexagon': {
      node.w = Math.ceil(textW + 52)
      node.h = Math.ceil(textH + 26)
      break
    }
    case 'circle': {
      const d = Math.ceil(Math.max(textW + 30, textH + 26, 48))
      node.w = d
      node.h = Math.min(d, Math.ceil(textH + 34))
      break
    }
    case 'cylinder': {
      node.w = Math.ceil(textW + 36)
      node.h = Math.ceil(textH + 34)
      break
    }
    case 'subroutine': {
      node.w = Math.ceil(textW + 44)
      node.h = Math.ceil(textH + 24)
      break
    }
    case 'parallelogram':
    case 'trapezoid':
    case 'asymmetric': {
      node.w = Math.ceil(textW + 48)
      node.h = Math.ceil(textH + 24)
      break
    }
    case 'stadium': {
      node.w = Math.ceil(textW + 40)
      node.h = Math.ceil(textH + 24)
      break
    }
    default: {
      node.w = Math.ceil(textW + 34)
      node.h = Math.ceil(textH + 24)
      break
    }
  }
}

function solveLayerVpsc(sizes: number[], targets: number[], weights: number[], gap: number): number[] {
  const n = sizes.length
  if (n === 0) return []
  if (n === 1) return [targets[0]]

  interface Block {
    indices: number[]
    offsets: number[]
    weightSum: number
    weightedPosSum: number
    pos: number
  }

  const stack: Block[] = []
  for (let i = 0; i < n; i++) {
    const w = Math.max(0.1, weights[i])
    let cur: Block = {
      indices: [i],
      offsets: [0],
      weightSum: w,
      weightedPosSum: w * targets[i],
      pos: targets[i],
    }
    stack.push(cur)

    while (stack.length >= 2) {
      const top = stack[stack.length - 1]
      const prev = stack[stack.length - 2]
      const prevLastIdx = prev.indices[prev.indices.length - 1]
      const prevLastOff = prev.offsets[prev.offsets.length - 1]
      const topFirstIdx = top.indices[0]
      const minSep = (sizes[prevLastIdx] + sizes[topFirstIdx]) / 2 + gap
      const prevRight = prev.pos + prevLastOff
      const topLeft = top.pos
      if (prevRight + minSep <= topLeft + 0.01) {
        break
      }
      // Merge top into prev
      stack.pop()
      const shift = prevLastOff + minSep
      for (let k = 0; k < top.indices.length; k++) {
        const idx = top.indices[k]
        const off = shift + top.offsets[k]
        const wk = Math.max(0.1, weights[idx])
        prev.indices.push(idx)
        prev.offsets.push(off)
        prev.weightSum += wk
        prev.weightedPosSum += wk * (targets[idx] - off)
      }
      prev.pos = prev.weightedPosSum / prev.weightSum
    }
  }

  const out = new Array<number>(n).fill(0)
  for (const blk of stack) {
    for (let k = 0; k < blk.indices.length; k++) {
      out[blk.indices[k]] = blk.pos + blk.offsets[k]
    }
  }
  return out
}

function intersectShapePerimeter(
  node: FlowNode,
  tx: number,
  ty: number,
  portOffsetCross = 0,
  horizontalFlow = false
): { x: number; y: number } {
  const cx = node.x + (horizontalFlow ? 0 : portOffsetCross)
  const cy = node.y + (horizontalFlow ? portOffsetCross : 0)
  const dx = tx - cx
  const dy = ty - cy
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
    return { x: node.x, y: node.y }
  }

  const hw = Math.max(4, node.w / 2)
  const hh = Math.max(4, node.h / 2)

  if (node.shape === 'diamond') {
    const rx = tx - node.x
    const ry = ty - node.y
    const denom = Math.abs(rx) / hw + Math.abs(ry) / hh
    const t = denom > 0 ? 1 / denom : 0
    return { x: node.x + rx * t, y: node.y + ry * t }
  }

  if (node.shape === 'circle' || node.shape === 'start' || node.shape === 'end') {
    const rx = tx - node.x
    const ry = ty - node.y
    const denom = Math.hypot(rx / hw, ry / hh)
    const t = denom > 0 ? 1 / denom : 0
    return { x: node.x + rx * t, y: node.y + ry * t }
  }

  // Rect / round / stadium / hexagon / subroutine / cylinder
  const offX = cx - node.x
  const offY = cy - node.y
  const remW = Math.max(4, hw - Math.abs(offX))
  const remH = Math.max(4, hh - Math.abs(offY))
  const sx = Math.abs(dx) > 0.001 ? remW / Math.abs(dx) : 1e6
  const sy = Math.abs(dy) > 0.001 ? remH / Math.abs(dy) : 1e6
  const t = Math.min(sx, sy)
  return { x: cx + dx * t, y: cy + dy * t }
}

function layoutAndRenderGraph(
  nodesMap: Map<string, FlowNode>,
  edges: FlowEdge[],
  subgraphs: SubgraphBox[],
  direction: Direction,
  uid: string
): string {
  const realNodes = Array.from(nodesMap.values()).sort((a, b) => a.order - b.order)
  if (realNodes.length === 0) return ''

  for (const n of realNodes) {
    computeNodeDimensions(n)
  }

  const horizontal = direction === 'LR' || direction === 'RL'
  const reverseRank = direction === 'BT' || direction === 'RL'

  // 1. Cycle breaking via DFS in declaration order
  const adj = new Map<string, number[]>()
  for (const n of realNodes) adj.set(n.id, [])
  edges.forEach((e, idx) => {
    if (e.from !== e.to) {
      adj.get(e.from)?.push(idx)
    }
  })

  const state = new Map<string, number>() // 0 unvisited, 1 visiting, 2 done
  function dfsCycle(u: string): void {
    state.set(u, 1)
    const outIdx = adj.get(u) ?? []
    for (const ei of outIdx) {
      const v = edges[ei].to
      const st = state.get(v) ?? 0
      if (st === 1) {
        edges[ei].reversed = true
      } else if (st === 0) {
        dfsCycle(v)
      }
    }
    state.set(u, 2)
  }
  for (const n of realNodes) {
    if ((state.get(n.id) ?? 0) === 0) dfsCycle(n.id)
  }

  // Build DAG adjacency
  const dagOut = new Map<string, string[]>()
  const dagIn = new Map<string, string[]>()
  for (const n of realNodes) {
    dagOut.set(n.id, [])
    dagIn.set(n.id, [])
  }
  for (const e of edges) {
    if (e.from === e.to) continue
    const u = e.reversed ? e.to : e.from
    const v = e.reversed ? e.from : e.to
    dagOut.get(u)?.push(v)
    dagIn.get(v)?.push(u)
  }

  // 2. Longest-path rank assignment via Kahn topological order
  const inDeg = new Map<string, number>()
  for (const n of realNodes) {
    inDeg.set(n.id, (dagIn.get(n.id) ?? []).length)
    n.rank = 0
  }
  const queue: string[] = []
  for (const n of realNodes) {
    if ((inDeg.get(n.id) ?? 0) === 0) queue.push(n.id)
  }
  const topo: string[] = []
  while (queue.length > 0) {
    const u = queue.shift()!
    topo.push(u)
    const uRank = nodesMap.get(u)!.rank
    for (const v of dagOut.get(u) ?? []) {
      const vn = nodesMap.get(v)!
      if (uRank + 1 > vn.rank) vn.rank = uRank + 1
      const nextDeg = (inDeg.get(v) ?? 1) - 1
      inDeg.set(v, nextDeg)
      if (nextDeg === 0) queue.push(v)
    }
  }
  // Safety fallback for any unreached node
  for (const n of realNodes) {
    if (topo.indexOf(n.id) === -1) topo.push(n.id)
  }

  // Tighten floating source nodes closer to their children
  for (let idx = topo.length - 1; idx >= 0; idx--) {
    const u = topo[idx]
    const preds = dagIn.get(u) ?? []
    const succs = dagOut.get(u) ?? []
    if (preds.length === 0 && succs.length > 0) {
      let minChildRank = Infinity
      for (const v of succs) {
        minChildRank = Math.min(minChildRank, nodesMap.get(v)!.rank)
      }
      if (Number.isFinite(minChildRank) && minChildRank > 1) {
        nodesMap.get(u)!.rank = minChildRank - 1
      }
    }
  }

  // Normalize min rank to 0
  let minRank = Infinity
  let maxRank = 0
  for (const n of realNodes) {
    minRank = Math.min(minRank, n.rank)
  }
  if (!Number.isFinite(minRank)) minRank = 0
  for (const n of realNodes) {
    n.rank -= minRank
    maxRank = Math.max(maxRank, n.rank)
  }

  // 3. Insert dummy waypoints for edges spanning > 1 rank
  const allNodes = new Map<string, FlowNode>()
  for (const n of realNodes) allNodes.set(n.id, n)

  interface RoutedEdge {
    edge: FlowEdge
    chain: string[] // from DAG u -> dummy1 -> ... -> DAG v
    hasLabelAtGap: number
  }

  const routedEdges: RoutedEdge[] = []
  const rankGapHasLabel = new Set<number>()
  let dummySeq = 0

  for (const e of edges) {
    if (e.from === e.to) {
      routedEdges.push({ edge: e, chain: [e.from, e.to], hasLabelAtGap: -1 })
      continue
    }
    const u = e.reversed ? e.to : e.from
    const v = e.reversed ? e.from : e.to
    const ru = allNodes.get(u)!.rank
    const rv = allNodes.get(v)!.rank
    const chain = [u]
    for (let r = ru + 1; r < rv; r++) {
      const did = `__dummy_${dummySeq++}`
      const dn: FlowNode = {
        id: did,
        label: '',
        shape: 'rect',
        explicit: false,
        order: 10000 + dummySeq,
        lines: [],
        w: e.label && r === ru + 1 ? Math.ceil(measureTextPx(e.label, 11.5) + 22) : 22,
        h: 10,
        rank: r,
        x: 0,
        y: 0,
        dummy: true,
      }
      allNodes.set(did, dn)
      chain.push(did)
    }
    chain.push(v)
    const labelGap = e.label ? ru : -1
    if (labelGap >= 0) rankGapHasLabel.add(labelGap)
    routedEdges.push({ edge: e, chain, hasLabelAtGap: labelGap })
  }

  // Build layer lists & layer-to-layer adjacency
  const layers: FlowNode[][] = Array.from({ length: maxRank + 1 }, () => [])
  for (const n of allNodes.values()) {
    layers[n.rank].push(n)
  }
  for (const layer of layers) {
    layer.sort((a, b) => a.order - b.order)
  }

  const stepPreds = new Map<string, string[]>()
  const stepSuccs = new Map<string, string[]>()
  for (const id of allNodes.keys()) {
    stepPreds.set(id, [])
    stepSuccs.set(id, [])
  }
  for (const re of routedEdges) {
    if (re.edge.from === re.edge.to) continue
    for (let k = 0; k + 1 < re.chain.length; k++) {
      const a = re.chain[k]
      const b = re.chain[k + 1]
      stepSuccs.get(a)!.push(b)
      stepPreds.get(b)!.push(a)
    }
  }

  // 4. Barycenter crossing minimization (4 bidirectional sweeps, preserving declaration order on ties)
  for (let pass = 0; pass < 4; pass++) {
    // Downward
    for (let r = 1; r <= maxRank; r++) {
      const prevPos = new Map<string, number>()
      layers[r - 1].forEach((n, idx) => prevPos.set(n.id, idx))
      const bary = new Map<string, number>()
      layers[r].forEach((n, idx) => {
        const ps = stepPreds.get(n.id) ?? []
        if (ps.length === 0) {
          bary.set(n.id, idx)
        } else {
          let sum = 0
          for (const p of ps) sum += prevPos.get(p) ?? 0
          bary.set(n.id, sum / ps.length)
        }
      })
      layers[r].sort((a, b) => {
        const diff = (bary.get(a.id) ?? 0) - (bary.get(b.id) ?? 0)
        return Math.abs(diff) > 1e-4 ? diff : a.order - b.order
      })
    }
    // Upward
    for (let r = maxRank - 1; r >= 0; r--) {
      const nextPos = new Map<string, number>()
      layers[r + 1].forEach((n, idx) => nextPos.set(n.id, idx))
      const bary = new Map<string, number>()
      layers[r].forEach((n, idx) => {
        const ss = stepSuccs.get(n.id) ?? []
        if (ss.length === 0) {
          bary.set(n.id, idx)
        } else {
          let sum = 0
          for (const s of ss) sum += nextPos.get(s) ?? 0
          bary.set(n.id, sum / ss.length)
        }
      })
      layers[r].sort((a, b) => {
        const diff = (bary.get(a.id) ?? 0) - (bary.get(b.id) ?? 0)
        return Math.abs(diff) > 1e-4 ? diff : a.order - b.order
      })
    }
  }

  // 5. Cross-axis coordinate assignment via symmetric 1D VPSC solver
  const crossGap = horizontal ? 32 : 40
  const crossPos = new Map<string, number>()

  for (let r = 0; r <= maxRank; r++) {
    const layer = layers[r]
    const sizes = layer.map((n) => (horizontal ? n.h : n.w))
    let total = 0
    for (let i = 0; i < sizes.length; i++) {
      total += sizes[i] + (i > 0 ? crossGap : 0)
    }
    let cursor = -total / 2
    for (let i = 0; i < layer.length; i++) {
      const center = cursor + sizes[i] / 2
      crossPos.set(layer[i].id, center)
      cursor += sizes[i] + crossGap
    }
  }

  for (let iter = 0; iter < 6; iter++) {
    // Top-down alignment to parents
    for (let r = 1; r <= maxRank; r++) {
      const layer = layers[r]
      const sizes = layer.map((n) => (horizontal ? n.h : n.w))
      const targets: number[] = []
      const weights: number[] = []
      for (const n of layer) {
        const ps = stepPreds.get(n.id) ?? []
        const cur = crossPos.get(n.id) ?? 0
        if (ps.length > 0) {
          let sum = 0
          for (const p of ps) sum += crossPos.get(p) ?? 0
          const pMean = sum / ps.length
          targets.push(iter === 0 ? pMean : cur * 0.25 + pMean * 0.75)
          weights.push(n.dummy ? 2.5 : 1 + ps.length * 0.4)
        } else {
          targets.push(cur)
          weights.push(0.5)
        }
      }
      const solved = solveLayerVpsc(sizes, targets, weights, crossGap)
      layer.forEach((n, idx) => crossPos.set(n.id, solved[idx]))
    }

    // Bottom-up alignment blending parents and children
    for (let r = maxRank - 1; r >= 0; r--) {
      const layer = layers[r]
      const sizes = layer.map((n) => (horizontal ? n.h : n.w))
      const targets: number[] = []
      const weights: number[] = []
      for (const n of layer) {
        const ps = stepPreds.get(n.id) ?? []
        const ss = stepSuccs.get(n.id) ?? []
        const cur = crossPos.get(n.id) ?? 0
        if (ss.length > 0 && ps.length > 0) {
          let pSum = 0
          for (const p of ps) pSum += crossPos.get(p) ?? 0
          let sSum = 0
          for (const s of ss) sSum += crossPos.get(s) ?? 0
          const blend = (pSum / ps.length) * 0.55 + (sSum / ss.length) * 0.45
          targets.push(cur * 0.3 + blend * 0.7)
          weights.push(n.dummy ? 2.5 : 1.4)
        } else if (ss.length > 0) {
          let sSum = 0
          for (const s of ss) sSum += crossPos.get(s) ?? 0
          targets.push(sSum / ss.length)
          weights.push(1.2)
        } else {
          targets.push(cur)
          weights.push(0.8)
        }
      }
      const solved = solveLayerVpsc(sizes, targets, weights, crossGap)
      layer.forEach((n, idx) => crossPos.set(n.id, solved[idx]))
    }
  }

  // 6. Rank-axis coordinate assignment
  const layerRankExtent: number[] = layers.map((layer) => {
    let m = 24
    for (const n of layer) {
      if (!n.dummy) m = Math.max(m, horizontal ? n.w : n.h)
    }
    return m
  })

  const layerRankCenter: number[] = new Array(maxRank + 1).fill(0)
  let rankCursor = 0
  for (let idx = 0; idx <= maxRank; idx++) {
    const r = reverseRank ? maxRank - idx : idx
    const half = layerRankExtent[r] / 2
    rankCursor += half
    layerRankCenter[r] = rankCursor
    const gapKey = reverseRank ? r - 1 : r
    const baseGap = horizontal ? 62 : 48
    const extraLabelGap = rankGapHasLabel.has(gapKey) ? (horizontal ? 46 : 24) : 0
    rankCursor += half + baseGap + extraLabelGap
  }

  for (const n of allNodes.values()) {
    const cPos = crossPos.get(n.id) ?? 0
    const rPos = layerRankCenter[n.rank]
    if (horizontal) {
      n.x = rPos
      n.y = cPos
    } else {
      n.x = cPos
      n.y = rPos
    }
  }

  // 7. Compute subgraph bounding boxes (bottom-up for nested subgraphs)
  interface RenderedSubgraph {
    title: string
    x: number
    y: number
    w: number
    h: number
    depth: number
  }
  const renderedSubgraphs: RenderedSubgraph[] = []

  function measureSubgraph(sg: SubgraphBox, depth: number): { minX: number; minY: number; maxX: number; maxY: number } | null {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity

    for (const nid of sg.nodeIds) {
      const n = nodesMap.get(nid)
      if (!n) continue
      minX = Math.min(minX, n.x - n.w / 2)
      maxX = Math.max(maxX, n.x + n.w / 2)
      minY = Math.min(minY, n.y - n.h / 2)
      maxY = Math.max(maxY, n.y + n.h / 2)
    }

    for (const child of sg.childSubgraphs) {
      const cb = measureSubgraph(child, depth + 1)
      if (cb) {
        minX = Math.min(minX, cb.minX)
        maxX = Math.max(maxX, cb.maxX)
        minY = Math.min(minY, cb.minY)
        maxY = Math.max(maxY, cb.maxY)
      }
    }

    if (!Number.isFinite(minX)) return null

    const titleW = sg.title ? measureTextPx(sg.title, 12) + 32 : 0
    const padX = 20
    const padTop = sg.title ? 34 : 18
    const padBot = 18

    let boxMinX = minX - padX
    let boxMaxX = maxX + padX
    if (boxMaxX - boxMinX < titleW) {
      const mid = (boxMinX + boxMaxX) / 2
      boxMinX = mid - titleW / 2
      boxMaxX = mid + titleW / 2
    }
    const boxMinY = minY - padTop
    const boxMaxY = maxY + padBot

    renderedSubgraphs.push({
      title: sg.title,
      x: boxMinX,
      y: boxMinY,
      w: boxMaxX - boxMinX,
      h: boxMaxY - boxMinY,
      depth,
    })

    return { minX: boxMinX, minY: boxMinY, maxX: boxMaxX, maxY: boxMaxY }
  }

  for (const sg of subgraphs) {
    measureSubgraph(sg, 0)
  }
  renderedSubgraphs.sort((a, b) => a.depth - b.depth)

  // 8. Build edge SVG paths & label pills
  // Pre-compute port offsets when multiple edges leave/enter the same non-diamond/circle node
  const outByNode = new Map<string, RoutedEdge[]>()
  const inByNode = new Map<string, RoutedEdge[]>()
  for (const re of routedEdges) {
    if (re.edge.lineStyle === 'invisible' || re.edge.from === re.edge.to) continue
    const trueChain = re.edge.reversed ? re.chain.slice().reverse() : re.chain
    const src = trueChain[0]
    const dst = trueChain[trueChain.length - 1]
    if (!outByNode.has(src)) outByNode.set(src, [])
    outByNode.get(src)!.push(re)
    if (!inByNode.has(dst)) inByNode.set(dst, [])
    inByNode.get(dst)!.push(re)
  }

  const outPortOffset = new Map<RoutedEdge, number>()
  for (const [nid, list] of outByNode.entries()) {
    const n = allNodes.get(nid)!
    if (list.length <= 1 || n.shape === 'diamond' || n.shape === 'circle') continue
    list.sort((a, b) => {
      const ca = reTargetCross(a, allNodes, horizontal, true)
      const cb = reTargetCross(b, allNodes, horizontal, true)
      return ca - cb
    })
    const span = Math.min((horizontal ? n.h : n.w) * 0.44, (list.length - 1) * 16)
    list.forEach((re, idx) => {
      const off = list.length === 1 ? 0 : -span / 2 + (span * idx) / (list.length - 1)
      outPortOffset.set(re, off)
    })
  }

  const inPortOffset = new Map<RoutedEdge, number>()
  for (const [nid, list] of inByNode.entries()) {
    const n = allNodes.get(nid)!
    if (list.length <= 1 || n.shape === 'diamond' || n.shape === 'circle') continue
    list.sort((a, b) => {
      const ca = reTargetCross(a, allNodes, horizontal, false)
      const cb = reTargetCross(b, allNodes, horizontal, false)
      return ca - cb
    })
    const span = Math.min((horizontal ? n.h : n.w) * 0.44, (list.length - 1) * 16)
    list.forEach((re, idx) => {
      const off = list.length === 1 ? 0 : -span / 2 + (span * idx) / (list.length - 1)
      inPortOffset.set(re, off)
    })
  }

  const edgePathsSvg: string[] = []
  interface EdgeLabelBox {
    text: string
    lines: string[]
    x: number
    y: number
    w: number
    h: number
  }
  const edgeLabels: EdgeLabelBox[] = []

  for (const re of routedEdges) {
    const e = re.edge
    if (e.lineStyle === 'invisible') continue

    const dashAttr = e.lineStyle === 'dotted' ? ' stroke-dasharray="5 4"' : ''
    const widthClass = e.lineStyle === 'thick' ? ' mm-edge-thick' : ''
    const markerEnd = markerAttr('end', e.endHead, uid)
    const markerStart = markerAttr('start', e.startHead, uid)

    // Self-loop
    if (e.from === e.to) {
      const n = allNodes.get(e.from)!
      const rx = n.x + n.w / 2
      const y1 = n.y - Math.min(12, n.h * 0.25)
      const y2 = n.y + Math.min(12, n.h * 0.25)
      const loopW = 36
      const d = `M ${fmt(rx)} ${fmt(y1)} C ${fmt(rx + loopW)} ${fmt(y1 - 16)}, ${fmt(rx + loopW)} ${fmt(y2 + 16)}, ${fmt(rx)} ${fmt(y2)}`
      edgePathsSvg.push(
        `<path class="mm-edge${widthClass}" d="${d}" fill="none"${dashAttr}${markerStart}${markerEnd} />`
      )
      if (e.label) {
        const lLines = wrapLabelLines(e.label, 160, 11.5)
        const lw = Math.ceil(Math.max(...lLines.map((l) => measureTextPx(l, 11.5))) + 14)
        const lh = lLines.length * 15 + 8
        edgeLabels.push({ text: e.label, lines: lLines, x: rx + loopW + lw / 2 - 4, y: n.y, w: lw, h: lh })
      }
      continue
    }

    const trueChain = e.reversed ? re.chain.slice().reverse() : re.chain
    const srcNode = allNodes.get(trueChain[0])!
    const dstNode = allNodes.get(trueChain[trueChain.length - 1])!
    const secondNode = allNodes.get(trueChain[1])!
    const prevLastNode = allNodes.get(trueChain[trueChain.length - 2])!

    const pStart = intersectShapePerimeter(
      srcNode,
      secondNode.x,
      secondNode.y,
      outPortOffset.get(re) ?? 0,
      horizontal
    )
    const pEnd = intersectShapePerimeter(
      dstNode,
      prevLastNode.x,
      prevLastNode.y,
      inPortOffset.get(re) ?? 0,
      horizontal
    )

    const pts: Array<{ x: number; y: number }> = [pStart]
    for (let k = 1; k < trueChain.length - 1; k++) {
      const wn = allNodes.get(trueChain[k])!
      pts.push({ x: wn.x, y: wn.y })
    }
    pts.push(pEnd)

    const d = buildSmoothEdgePath(pts, horizontal)
    edgePathsSvg.push(
      `<path class="mm-edge${widthClass}" d="${d}" fill="none"${dashAttr}${markerStart}${markerEnd} />`
    )

    if (e.label) {
      const lLines = wrapLabelLines(e.label, 185, 11.5)
      let lw = 22
      for (const ln of lLines) lw = Math.max(lw, measureTextPx(ln, 11.5) + 16)
      const lh = lLines.length * 15 + 8
      // Position pill near midpoint of first segment (or first dummy waypoint)
      let lx: number
      let ly: number
      if (pts.length >= 3) {
        lx = (pts[0].x + pts[1].x) / 2
        ly = (pts[0].y + pts[1].y) / 2
      } else {
        lx = pts[0].x * 0.48 + pts[1].x * 0.52
        ly = pts[0].y * 0.48 + pts[1].y * 0.52
      }
      edgeLabels.push({ text: e.label, lines: lLines, x: lx, y: ly, w: Math.ceil(lw), h: lh })
    }
  }

  // De-overlap edge label pills that sit close together
  for (let i = 0; i < edgeLabels.length; i++) {
    for (let j = i + 1; j < edgeLabels.length; j++) {
      const a = edgeLabels[i]
      const b = edgeLabels[j]
      const overlapX = (a.w + b.w) / 2 + 8 - Math.abs(a.x - b.x)
      const overlapY = (a.h + b.h) / 2 + 4 - Math.abs(a.y - b.y)
      if (overlapX > 0 && overlapY > 0) {
        if (horizontal) {
          const shift = overlapY / 2 + 2
          if (a.y <= b.y) {
            a.y -= shift
            b.y += shift
          } else {
            a.y += shift
            b.y -= shift
          }
        } else {
          const shift = overlapX / 2 + 2
          if (a.x <= b.x) {
            a.x -= shift
            b.x += shift
          } else {
            a.x += shift
            b.x -= shift
          }
        }
      }
    }
  }

  // 9. Compute overall SVG viewBox bounds
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const n of allNodes.values()) {
    const pad = n.dummy ? 16 : 0
    minX = Math.min(minX, n.x - n.w / 2 - pad)
    maxX = Math.max(maxX, n.x + n.w / 2 + pad)
    minY = Math.min(minY, n.y - n.h / 2 - pad)
    maxY = Math.max(maxY, n.y + n.h / 2 + pad)
  }
  for (const sg of renderedSubgraphs) {
    minX = Math.min(minX, sg.x)
    maxX = Math.max(maxX, sg.x + sg.w)
    minY = Math.min(minY, sg.y)
    maxY = Math.max(maxY, sg.y + sg.h)
  }
  for (const lb of edgeLabels) {
    minX = Math.min(minX, lb.x - lb.w / 2)
    maxX = Math.max(maxX, lb.x + lb.w / 2)
    minY = Math.min(minY, lb.y - lb.h / 2)
    maxY = Math.max(maxY, lb.y + lb.h / 2)
  }
  // Account for self-loops protruding right
  for (const e of edges) {
    if (e.from === e.to) {
      const n = allNodes.get(e.from)
      if (n) maxX = Math.max(maxX, n.x + n.w / 2 + 52)
    }
  }

  const margin = 22
  const vbX = Math.floor(minX - margin)
  const vbY = Math.floor(minY - margin)
  const vbW = Math.max(120, Math.ceil(maxX - minX + margin * 2))
  const vbH = Math.max(60, Math.ceil(maxY - minY + margin * 2))

  // Render subgraphs, edges, edge labels, and nodes
  const sgSvg = renderedSubgraphs.map((sg) => {
    const titleSvg = sg.title
      ? `<text class="mm-subgraph-title" x="${fmt(sg.x + 14)}" y="${fmt(sg.y + 20)}">${escSvg(sg.title)}</text>`
      : ''
    return `<g class="mm-subgraph"><rect x="${fmt(sg.x)}" y="${fmt(sg.y)}" width="${fmt(sg.w)}" height="${fmt(sg.h)}" rx="10" />${titleSvg}</g>`
  })

  const labelsSvg = edgeLabels.map((lb) => {
    const rx = lb.x - lb.w / 2
    const ry = lb.y - lb.h / 2
    const lineH = 15
    const startY = lb.y - ((lb.lines.length - 1) * lineH) / 2
    const tspans = lb.lines
      .map((ln, idx) => `<tspan x="${fmt(lb.x)}" y="${fmt(startY + idx * lineH)}" dominant-baseline="central">${escSvg(ln)}</tspan>`)
      .join('')
    return `<g class="mm-edge-label"><rect x="${fmt(rx)}" y="${fmt(ry)}" width="${fmt(lb.w)}" height="${fmt(lb.h)}" rx="6" /><text text-anchor="middle">${tspans}</text></g>`
  })

  const nodesSvg = realNodes.map((n) => renderNodeSvg(n))

  return [
    `<svg class="mm-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" style="max-width:${vbW}px;width:100%;height:auto">`,
    svgMarkerDefs(uid),
    sgSvg.join(''),
    `<g class="mm-edges">${edgePathsSvg.join('')}</g>`,
    `<g class="mm-nodes">${nodesSvg.join('')}</g>`,
    `<g class="mm-edge-labels">${labelsSvg.join('')}</g>`,
    `</svg>`,
  ].join('')
}

function reTargetCross(re: RoutedEdgeLike, allNodes: Map<string, FlowNode>, horizontal: boolean, fromStart: boolean): number {
  const trueChain = re.edge.reversed ? re.chain.slice().reverse() : re.chain
  const peerId = fromStart ? trueChain[1] : trueChain[trueChain.length - 2]
  const peer = allNodes.get(peerId)
  if (!peer) return 0
  return horizontal ? peer.y : peer.x
}

interface RoutedEdgeLike {
  edge: FlowEdge
  chain: string[]
}

function fmt(n: number): string {
  return (Math.round(n * 10) / 10).toString()
}

function markerAttr(pos: 'start' | 'end', head: ArrowHead, uid: string): string {
  if (head === 'none') return ''
  const attr = pos === 'end' ? 'marker-end' : 'marker-start'
  if (head === 'circle') return ` ${attr}="url(#${uid}-circle)"`
  if (head === 'cross') return ` ${attr}="url(#${uid}-cross)"`
  if (head === 'inherit') return ` ${attr}="url(#${uid}-inherit)"`
  if (head === 'diamond') return ` ${attr}="url(#${uid}-diamond)"`
  const id = pos === 'end' ? `${uid}-arrow` : `${uid}-arrow-start`
  return ` ${attr}="url(#${id})"`
}

function svgMarkerDefs(uid: string): string {
  return `<defs>
    <marker id="${uid}-arrow" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 1 1.5 L 9 5 L 1 8.5 z" class="mm-marker-fill" />
    </marker>
    <marker id="${uid}-arrow-start" viewBox="0 0 10 10" refX="1.4" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 9 1.5 L 1 5 L 9 8.5 z" class="mm-marker-fill" />
    </marker>
    <marker id="${uid}-circle" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <circle cx="5" cy="5" r="3.4" class="mm-marker-hollow" />
    </marker>
    <marker id="${uid}-cross" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 2 2 L 8 8 M 8 2 L 2 8" class="mm-marker-stroke" />
    </marker>
    <marker id="${uid}-inherit" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto">
      <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" class="mm-marker-hollow" />
    </marker>
    <marker id="${uid}-diamond" viewBox="0 0 12 12" refX="10.5" refY="6" markerWidth="9" markerHeight="9" orient="auto">
      <path d="M 1 6 L 6 2 L 11 6 L 6 10 z" class="mm-marker-fill" />
    </marker>
  </defs>`
}

function buildSmoothEdgePath(pts: Array<{ x: number; y: number }>, horizontal: boolean): string {
  if (pts.length < 2) return ''
  if (pts.length === 2) {
    const a = pts[0]
    const b = pts[1]
    if (horizontal) {
      const dx = (b.x - a.x) * 0.45
      return `M ${fmt(a.x)} ${fmt(a.y)} C ${fmt(a.x + dx)} ${fmt(a.y)}, ${fmt(b.x - dx)} ${fmt(b.y)}, ${fmt(b.x)} ${fmt(b.y)}`
    }
    const dy = (b.y - a.y) * 0.45
    return `M ${fmt(a.x)} ${fmt(a.y)} C ${fmt(a.x)} ${fmt(a.y + dy)}, ${fmt(b.x)} ${fmt(b.y - dy)}, ${fmt(b.x)} ${fmt(b.y)}`
  }

  // Catmull-Rom / quadratic spline through intermediate waypoints
  let d = `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]
    const p1 = pts[i + 1]
    if (i === 0 && pts.length > 2) {
      const midX = (p0.x + p1.x) / 2
      const midY = (p0.y + p1.y) / 2
      if (horizontal) {
        d += ` C ${fmt((p0.x + midX) / 2)} ${fmt(p0.y)}, ${fmt(p1.x)} ${fmt(p1.y)}, ${fmt(p1.x)} ${fmt(p1.y)}`
      } else {
        d += ` C ${fmt(p0.x)} ${fmt((p0.y + midY) / 2)}, ${fmt(p1.x)} ${fmt(p0.y + (p1.y - p0.y) * 0.65)}, ${fmt(p1.x)} ${fmt(p1.y)}`
      }
    } else {
      if (horizontal) {
        const dx = (p1.x - p0.x) * 0.42
        d += ` C ${fmt(p0.x + dx)} ${fmt(p0.y)}, ${fmt(p1.x - dx)} ${fmt(p1.y)}, ${fmt(p1.x)} ${fmt(p1.y)}`
      } else {
        const dy = (p1.y - p0.y) * 0.42
        d += ` C ${fmt(p0.x)} ${fmt(p0.y + dy)}, ${fmt(p1.x)} ${fmt(p1.y - dy)}, ${fmt(p1.x)} ${fmt(p1.y)}`
      }
    }
  }
  return d
}

function renderNodeSvg(n: FlowNode): string {
  const x = n.x - n.w / 2
  const y = n.y - n.h / 2
  const st = n.style
  const shapeStyleParts: string[] = []
  if (st?.fill) shapeStyleParts.push(`fill:${st.fill}`)
  if (st?.stroke) shapeStyleParts.push(`stroke:${st.stroke}`)
  if (st?.strokeDasharray) shapeStyleParts.push(`stroke-dasharray:${st.strokeDasharray}`)
  const shapeStyle = shapeStyleParts.length > 0 ? ` style="${escSvg(shapeStyleParts.join(';'))}"` : ''
  const textStyle = st?.color ? ` style="fill:${escSvg(st.color)}"` : ''

  if (n.shape === 'start') {
    return `<g class="mm-node mm-node-start"><circle cx="${fmt(n.x)}" cy="${fmt(n.y)}" r="9" /></g>`
  }
  if (n.shape === 'end') {
    return `<g class="mm-node mm-node-end"><circle class="mm-end-outer" cx="${fmt(n.x)}" cy="${fmt(n.y)}" r="11" /><circle class="mm-end-inner" cx="${fmt(n.x)}" cy="${fmt(n.y)}" r="6" /></g>`
  }

  if (n.shape === 'classBox') {
    const details = (n.details ?? []).map((d) => d.trim()).filter(Boolean)
    const headerH = n.lines.length * 19 + 16
    const titleStartY = y + headerH / 2 - ((n.lines.length - 1) * 19) / 2
    const titleTspans = n.lines
      .map((ln, idx) => `<tspan x="${fmt(n.x)}" y="${fmt(titleStartY + idx * 19)}" dominant-baseline="central">${escSvg(ln)}</tspan>`)
      .join('')
    let detailSvg = ''
    if (details.length > 0) {
      const divY = y + headerH
      const detTspans = details
        .map(
          (ln, idx) =>
            `<tspan x="${fmt(x + 12)}" y="${fmt(divY + 15 + idx * 17)}" dominant-baseline="central">${escSvg(ln)}</tspan>`
        )
        .join('')
      detailSvg = `<line class="mm-class-sep" x1="${fmt(x)}" y1="${fmt(divY)}" x2="${fmt(x + n.w)}" y2="${fmt(divY)}" /><text class="mm-node-detail"${textStyle}>${detTspans}</text>`
    }
    return `<g class="mm-node mm-node-rect"><rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(n.w)}" height="${fmt(n.h)}" rx="8"${shapeStyle} /><text class="mm-node-text mm-class-title" text-anchor="middle"${textStyle}>${titleTspans}</text>${detailSvg}</g>`
  }

  let shapeEl = ''
  let roleClass = 'mm-node-rect'

  switch (n.shape) {
    case 'diamond': {
      roleClass = 'mm-node-decision'
      const pts = `${fmt(n.x)},${fmt(y)} ${fmt(x + n.w)},${fmt(n.y)} ${fmt(n.x)},${fmt(y + n.h)} ${fmt(x)},${fmt(n.y)}`
      shapeEl = `<polygon points="${pts}" stroke-linejoin="round"${shapeStyle} />`
      break
    }
    case 'hexagon': {
      roleClass = 'mm-node-decision'
      const inset = 16
      const pts = `${fmt(x + inset)},${fmt(y)} ${fmt(x + n.w - inset)},${fmt(y)} ${fmt(x + n.w)},${fmt(n.y)} ${fmt(x + n.w - inset)},${fmt(y + n.h)} ${fmt(x + inset)},${fmt(y + n.h)} ${fmt(x)},${fmt(n.y)}`
      shapeEl = `<polygon points="${pts}" stroke-linejoin="round"${shapeStyle} />`
      break
    }
    case 'stadium': {
      roleClass = 'mm-node-terminal'
      const rx = fmt(n.h / 2)
      shapeEl = `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(n.w)}" height="${fmt(n.h)}" rx="${rx}"${shapeStyle} />`
      break
    }
    case 'circle': {
      roleClass = 'mm-node-terminal'
      shapeEl = `<ellipse cx="${fmt(n.x)}" cy="${fmt(n.y)}" rx="${fmt(n.w / 2)}" ry="${fmt(n.h / 2)}"${shapeStyle} />`
      break
    }
    case 'round': {
      shapeEl = `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(n.w)}" height="${fmt(n.h)}" rx="14"${shapeStyle} />`
      break
    }
    case 'subroutine': {
      shapeEl =
        `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(n.w)}" height="${fmt(n.h)}" rx="6"${shapeStyle} />` +
        `<line class="mm-sub-line" x1="${fmt(x + 8)}" y1="${fmt(y)}" x2="${fmt(x + 8)}" y2="${fmt(y + n.h)}" />` +
        `<line class="mm-sub-line" x1="${fmt(x + n.w - 8)}" y1="${fmt(y)}" x2="${fmt(x + n.w - 8)}" y2="${fmt(y + n.h)}" />`
      break
    }
    case 'cylinder': {
      roleClass = 'mm-node-db'
      const ry = 7
      const topY = y + ry
      const botY = y + n.h - ry
      const d =
        `M ${fmt(x)} ${fmt(topY)} ` +
        `A ${fmt(n.w / 2)} ${ry} 0 0 1 ${fmt(x + n.w)} ${fmt(topY)} ` +
        `L ${fmt(x + n.w)} ${fmt(botY)} ` +
        `A ${fmt(n.w / 2)} ${ry} 0 0 1 ${fmt(x)} ${fmt(botY)} Z`
      const lid = `M ${fmt(x)} ${fmt(topY)} A ${fmt(n.w / 2)} ${ry} 0 0 0 ${fmt(x + n.w)} ${fmt(topY)}`
      shapeEl = `<path d="${d}"${shapeStyle} /><path class="mm-cyl-lid" d="${lid}" fill="none" />`
      break
    }
    case 'parallelogram': {
      const sk = 12
      const pts = `${fmt(x + sk)},${fmt(y)} ${fmt(x + n.w)},${fmt(y)} ${fmt(x + n.w - sk)},${fmt(y + n.h)} ${fmt(x)},${fmt(y + n.h)}`
      shapeEl = `<polygon points="${pts}" stroke-linejoin="round"${shapeStyle} />`
      break
    }
    case 'trapezoid': {
      const sk = 12
      const pts = `${fmt(x + sk)},${fmt(y)} ${fmt(x + n.w - sk)},${fmt(y)} ${fmt(x + n.w)},${fmt(y + n.h)} ${fmt(x)},${fmt(y + n.h)}`
      shapeEl = `<polygon points="${pts}" stroke-linejoin="round"${shapeStyle} />`
      break
    }
    case 'asymmetric': {
      const sk = 12
      const pts = `${fmt(x)},${fmt(y)} ${fmt(x + n.w)},${fmt(y)} ${fmt(x + n.w)},${fmt(y + n.h)} ${fmt(x)},${fmt(y + n.h)} ${fmt(x + sk)},${fmt(n.y)}`
      shapeEl = `<polygon points="${pts}" stroke-linejoin="round"${shapeStyle} />`
      break
    }
    default: {
      shapeEl = `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(n.w)}" height="${fmt(n.h)}" rx="8"${shapeStyle} />`
      break
    }
  }

  const lineH = 19
  const textOffsetY = n.shape === 'cylinder' ? 4 : 0
  const startY = n.y + textOffsetY - ((n.lines.length - 1) * lineH) / 2
  const tspans = n.lines
    .map(
      (ln, idx) =>
        `<tspan x="${fmt(n.x)}" y="${fmt(startY + idx * lineH)}" dominant-baseline="central">${escSvg(ln)}</tspan>`
    )
    .join('')

  return `<g class="mm-node ${roleClass}">${shapeEl}<text class="mm-node-text" text-anchor="middle"${textStyle}>${tspans}</text></g>`
}

// ============================================================================
// 1. FLOWCHART PARSER ENTRY
// ============================================================================

function parseAndRenderFlowchart(lines: string[], uid: string): string {
  let direction: Direction = 'TD'
  const header = lines[0] ?? ''
  const dirMatch = /^(?:flowchart|graph)\s+(TD|TB|BT|LR|RL)\b/i.exec(header)
  if (dirMatch) {
    direction = dirMatch[1].toUpperCase() as Direction
  }

  const nodesMap = new Map<string, FlowNode>()
  const edges: FlowEdge[] = []
  const classDefs = new Map<string, CustomNodeStyle>()
  const topSubgraphs: SubgraphBox[] = []
  const sgStack: SubgraphBox[] = []
  let orderCounter = 0

  function upsertNode(tok: ParsedNodeToken): FlowNode {
    let existing = nodesMap.get(tok.id)
    if (!existing) {
      existing = {
        id: tok.id,
        label: tok.label ?? tok.id,
        shape: tok.shape ?? 'rect',
        explicit: tok.label !== undefined || tok.shape !== undefined,
        order: orderCounter++,
        className: tok.className,
        lines: [],
        w: 0,
        h: 0,
        rank: 0,
        x: 0,
        y: 0,
      }
      nodesMap.set(tok.id, existing)
    } else {
      if (tok.label !== undefined) existing.label = tok.label
      if (tok.shape !== undefined) existing.shape = tok.shape
      if (tok.label !== undefined || tok.shape !== undefined) existing.explicit = true
      if (tok.className) existing.className = tok.className
    }
    if (sgStack.length > 0) {
      const curSg = sgStack[sgStack.length - 1]
      if (curSg.nodeIds.indexOf(tok.id) === -1) {
        curSg.nodeIds.push(tok.id)
      }
    }
    return existing
  }

  for (let li = 1; li < lines.length; li++) {
    const statements = splitSemicolonStatements(lines[li])
    for (const stmt of statements) {
      if (!stmt) continue

      // direction inside diagram or subgraph
      const subDir = /^direction\s+(TD|TB|BT|LR|RL)$/i.exec(stmt)
      if (subDir) {
        if (sgStack.length === 0) direction = subDir[1].toUpperCase() as Direction
        continue
      }

      // subgraph
      const sgMatch = /^subgraph\s+(.+)$/i.exec(stmt)
      if (sgMatch) {
        const rest = sgMatch[1].trim()
        let sgId = `sg_${orderCounter++}`
        let sgTitle = rest
        const bracketHit = /^([A-Za-z0-9_.-]+)\s*\[([\s\S]+)\]$/.exec(rest)
        if (bracketHit) {
          sgId = bracketHit[1]
          sgTitle = unescapeLabel(bracketHit[2])
        } else {
          sgTitle = unescapeLabel(rest)
        }
        const box: SubgraphBox = { id: sgId, title: sgTitle, nodeIds: [], childSubgraphs: [] }
        if (sgStack.length > 0) {
          sgStack[sgStack.length - 1].childSubgraphs.push(box)
        } else {
          topSubgraphs.push(box)
        }
        sgStack.push(box)
        continue
      }

      if (/^end$/i.test(stmt)) {
        if (sgStack.length > 0) sgStack.pop()
        continue
      }

      // classDef name prop:val,...
      const cdMatch = /^classDef\s+([A-Za-z0-9_-]+)\s+(.+)$/i.exec(stmt)
      if (cdMatch) {
        classDefs.set(cdMatch[1], parseStyleProps(cdMatch[2]))
        continue
      }

      // class A,B className
      const clMatch = /^class\s+([^\s]+)\s+([A-Za-z0-9_-]+)$/i.exec(stmt)
      if (clMatch) {
        const ids = clMatch[1].split(',').map((x) => x.trim()).filter(Boolean)
        for (const id of ids) {
          const n = upsertNode({ id, nextPos: 0 })
          n.className = clMatch[2]
        }
        continue
      }

      // style A fill:...,stroke:...
      const stMatch = /^style\s+([^\s]+)\s+(.+)$/i.exec(stmt)
      if (stMatch) {
        const ids = stMatch[1].split(',').map((x) => x.trim()).filter(Boolean)
        const parsed = parseStyleProps(stMatch[2])
        for (const id of ids) {
          const n = upsertNode({ id, nextPos: 0 })
          n.style = { ...(n.style ?? {}), ...parsed }
        }
        continue
      }

      if (/^(?:linkStyle|click)\s+/i.test(stmt)) {
        continue
      }

      // Node & edge chain: Group1 (op Group2)*
      const firstGrp = parseNodeGroup(stmt, 0)
      if (!firstGrp) continue
      let prevNodes = firstGrp.nodes.map((t) => upsertNode(t))
      let pos = firstGrp.nextPos

      while (pos < stmt.length) {
        const op = parseEdgeOperator(stmt, pos)
        if (!op) break
        const nextGrp = parseNodeGroup(stmt, op.nextPos)
        if (!nextGrp) break
        const nextNodes = nextGrp.nodes.map((t) => upsertNode(t))
        for (const u of prevNodes) {
          for (const v of nextNodes) {
            edges.push({
              from: u.id,
              to: v.id,
              label: op.label,
              lineStyle: op.lineStyle,
              startHead: op.startHead,
              endHead: op.endHead,
            })
          }
        }
        prevNodes = nextNodes
        pos = nextGrp.nextPos
      }
    }
  }

  // Apply classDef styles
  for (const n of nodesMap.values()) {
    if (n.className && classDefs.has(n.className)) {
      n.style = { ...classDefs.get(n.className)!, ...(n.style ?? {}) }
    } else if (classDefs.has('default')) {
      n.style = { ...classDefs.get('default')!, ...(n.style ?? {}) }
    }
  }

  return layoutAndRenderGraph(nodesMap, edges, topSubgraphs, direction, uid)
}

// ============================================================================
// 2. SEQUENCE DIAGRAM PARSER & SVG RENDERER
// ============================================================================

interface SeqParticipant {
  id: string
  label: string
  isActor: boolean
  cx: number
  w: number
}

type SeqEvent =
  | {
      type: 'msg'
      from: string
      to: string
      text: string
      dashed: boolean
      head: 'filled' | 'open' | 'cross'
      num?: number
    }
  | {
      type: 'note'
      over: [string, string]
      pos: 'left' | 'right' | 'over'
      text: string
    }
  | {
      type: 'blockStart'
      kind: string
      label: string
    }
  | {
      type: 'blockElse'
      label: string
    }
  | {
      type: 'blockEnd'
    }

function parseAndRenderSequence(lines: string[], uid: string): string {
  const participants = new Map<string, SeqParticipant>()
  const order: string[] = []
  const events: SeqEvent[] = []
  let autonumber = false
  let msgSeq = 1

  function ensureParticipant(id: string, label?: string, isActor = false): SeqParticipant {
    let p = participants.get(id)
    if (!p) {
      p = { id, label: label ?? id, isActor, cx: 0, w: 0 }
      participants.set(id, p)
      order.push(id)
    } else {
      if (label) p.label = label
      if (isActor) p.isActor = true
    }
    return p
  }

  for (let i = 1; i < lines.length; i++) {
    const ln = lines[i]
    if (/^autonumber\b/i.test(ln)) {
      autonumber = true
      continue
    }
    const pMatch = /^(participant|actor)\s+([^\s]+)(?:\s+as\s+(.+))?$/i.exec(ln)
    if (pMatch) {
      const isActor = pMatch[1].toLowerCase() === 'actor'
      const id = unescapeLabel(pMatch[2])
      const label = pMatch[3] ? unescapeLabel(pMatch[3]) : id
      ensureParticipant(id, label, isActor)
      continue
    }

    const noteMatch = /^Note\s+(left of|right of|over)\s+([^:]+):\s*(.*)$/i.exec(ln)
    if (noteMatch) {
      const mode = noteMatch[1].toLowerCase()
      const who = noteMatch[2].split(',').map((s) => unescapeLabel(s.trim())).filter(Boolean)
      if (who.length > 0) {
        ensureParticipant(who[0])
        if (who[1]) ensureParticipant(who[1])
        events.push({
          type: 'note',
          over: [who[0], who[1] ?? who[0]],
          pos: mode.startsWith('left') ? 'left' : mode.startsWith('right') ? 'right' : 'over',
          text: unescapeLabel(noteMatch[3]),
        })
      }
      continue
    }

    const blkStart = /^(loop|alt|opt|par|critical|break|group)\b(.*)$/i.exec(ln)
    if (blkStart) {
      events.push({ type: 'blockStart', kind: blkStart[1].toLowerCase(), label: blkStart[2].trim() })
      continue
    }
    const blkElse = /^(else|and|option)\b(.*)$/i.exec(ln)
    if (blkElse) {
      events.push({ type: 'blockElse', label: blkElse[2].trim() })
      continue
    }
    if (/^end$/i.test(ln)) {
      events.push({ type: 'blockEnd' })
      continue
    }
    if (/^(?:activate|deactivate|rect)\b/i.test(ln)) {
      continue
    }

    const msgMatch = /^([A-Za-z0-9_\u4e00-\u9fff.-]+)\s*(-->>|->>|-->|->|--x|-x|--\)|-\))\s*([+-]?)([A-Za-z0-9_\u4e00-\u9fff.-]+)\s*:\s*(.*)$/.exec(ln)
    if (msgMatch) {
      const from = msgMatch[1]
      const arrow = msgMatch[2]
      const to = msgMatch[4]
      const text = unescapeLabel(msgMatch[5])
      ensureParticipant(from)
      ensureParticipant(to)
      const dashed = arrow.startsWith('--')
      const head: 'filled' | 'open' | 'cross' = arrow.endsWith('x')
        ? 'cross'
        : arrow.endsWith(')') || arrow === '->' || arrow === '-->'
          ? 'open'
          : 'filled'
      events.push({
        type: 'msg',
        from,
        to,
        text,
        dashed,
        head,
        num: autonumber ? msgSeq++ : undefined,
      })
    }
  }

  if (order.length === 0) return ''

  const pList = order.map((id) => participants.get(id)!)
  for (const p of pList) {
    p.w = Math.max(96, Math.ceil(measureTextPx(p.label, 13) + 32))
  }

  // Ensure adjacent columns have enough gap for message labels between them
  const pIndex = new Map<string, number>()
  pList.forEach((p, idx) => pIndex.set(p.id, idx))

  const gaps = new Array<number>(Math.max(0, pList.length - 1)).fill(140)
  for (let i = 0; i < gaps.length; i++) {
    gaps[i] = Math.max(130, (pList[i].w + pList[i + 1].w) / 2 + 44)
  }
  for (const ev of events) {
    if (ev.type === 'msg' && ev.from !== ev.to) {
      const ia = pIndex.get(ev.from) ?? 0
      const ib = pIndex.get(ev.to) ?? 0
      const lo = Math.min(ia, ib)
      const hi = Math.max(ia, ib)
      const labelTxt = ev.num ? `${ev.num}. ${ev.text}` : ev.text
      const needed = Math.min(340, measureTextPx(labelTxt, 12) + 46)
      let curSpan = 0
      for (let g = lo; g < hi; g++) curSpan += gaps[g]
      if (curSpan < needed && hi > lo) {
        const add = (needed - curSpan) / (hi - lo)
        for (let g = lo; g < hi; g++) gaps[g] += add
      }
    }
  }

  let cursorX = pList[0].w / 2 + 24
  pList[0].cx = cursorX
  for (let i = 1; i < pList.length; i++) {
    cursorX += gaps[i - 1]
    pList[i].cx = cursorX
  }

  const headY = 20
  const headH = 40
  let curY = headY + headH + 26

  const bodyEls: string[] = []
  interface OpenBlock {
    kind: string
    label: string
    startY: number
    dividers: Array<{ y: number; label: string }>
  }
  const blockStack: OpenBlock[] = []
  let minX = 12
  let maxX = pList[pList.length - 1].cx + pList[pList.length - 1].w / 2 + 24

  for (const ev of events) {
    if (ev.type === 'blockStart') {
      blockStack.push({ kind: ev.kind, label: ev.label, startY: curY - 8, dividers: [] })
      curY += 26
      continue
    }
    if (ev.type === 'blockElse') {
      if (blockStack.length > 0) {
        blockStack[blockStack.length - 1].dividers.push({ y: curY, label: ev.label })
        curY += 24
      }
      continue
    }
    if (ev.type === 'blockEnd') {
      const blk = blockStack.pop()
      if (blk) {
        const pad = blockStack.length * 8
        const bx = pList[0].cx - pList[0].w / 2 - 14 + pad
        const bw = pList[pList.length - 1].cx + pList[pList.length - 1].w / 2 + 14 - pad - bx
        const bh = Math.max(32, curY - blk.startY + 6)
        minX = Math.min(minX, bx - 10)
        maxX = Math.max(maxX, bx + bw + 10)
        const tagW = Math.max(40, measureTextPx(blk.kind.toUpperCase(), 10.5) + 16)
        let divSvg = ''
        for (const dv of blk.dividers) {
          divSvg += `<line class="mm-seq-block-div" x1="${fmt(bx)}" y1="${fmt(dv.y)}" x2="${fmt(bx + bw)}" y2="${fmt(dv.y)}" stroke-dasharray="4 4" />`
          if (dv.label) {
            divSvg += `<text class="mm-seq-block-label" x="${fmt(bx + 12)}" y="${fmt(dv.y + 15)}">[${escSvg(dv.label)}]</text>`
          }
        }
        const titleSvg = blk.label
          ? `<text class="mm-seq-block-label" x="${fmt(bx + tagW + 8)}" y="${fmt(blk.startY + 15)}">[${escSvg(blk.label)}]</text>`
          : ''
        bodyEls.unshift(
          `<g class="mm-seq-block">` +
            `<rect x="${fmt(bx)}" y="${fmt(blk.startY)}" width="${fmt(bw)}" height="${fmt(bh)}" rx="6" />` +
            `<path class="mm-seq-block-tag" d="M ${fmt(bx)} ${fmt(blk.startY)} H ${fmt(bx + tagW)} V ${fmt(blk.startY + 16)} L ${fmt(bx + tagW - 6)} ${fmt(blk.startY + 21)} H ${fmt(bx)} Z" />` +
            `<text class="mm-seq-block-kind" x="${fmt(bx + tagW / 2)}" y="${fmt(blk.startY + 11)}" text-anchor="middle" dominant-baseline="central">${escSvg(blk.kind.toUpperCase())}</text>` +
            titleSvg +
            divSvg +
          `</g>`
        )
        curY += 12
      }
      continue
    }

    if (ev.type === 'note') {
      const p1 = participants.get(ev.over[0])!
      const p2 = participants.get(ev.over[1])!
      const linesWrap = wrapLabelLines(ev.text, 220, 12)
      let nw = 90
      for (const l of linesWrap) nw = Math.max(nw, measureTextPx(l, 12) + 24)
      const nh = linesWrap.length * 16 + 14
      let nx = (p1.cx + p2.cx) / 2 - nw / 2
      if (ev.pos === 'left') nx = p1.cx - nw - 16
      else if (ev.pos === 'right') nx = p1.cx + 16
      else if (p1 !== p2) {
        const spanW = Math.abs(p2.cx - p1.cx) + 48
        nw = Math.max(nw, spanW)
        nx = (p1.cx + p2.cx) / 2 - nw / 2
      }
      minX = Math.min(minX, nx - 12)
      maxX = Math.max(maxX, nx + nw + 12)
      const tspans = linesWrap
        .map((l, idx) => `<tspan x="${fmt(nx + nw / 2)}" y="${fmt(curY + 14 + idx * 16)}" dominant-baseline="central">${escSvg(l)}</tspan>`)
        .join('')
      bodyEls.push(
        `<g class="mm-seq-note"><rect x="${fmt(nx)}" y="${fmt(curY)}" width="${fmt(nw)}" height="${fmt(nh)}" rx="6" /><text text-anchor="middle">${tspans}</text></g>`
      )
      curY += nh + 16
      continue
    }

    if (ev.type === 'msg') {
      const pf = participants.get(ev.from)!
      const pt = participants.get(ev.to)!
      const labelFull = ev.num ? `${ev.num}. ${ev.text}` : ev.text
      const dash = ev.dashed ? ' stroke-dasharray="5 4"' : ''
      const marker =
        ev.head === 'cross'
          ? ` marker-end="url(#${uid}-cross)"`
          : ` marker-end="url(#${uid}-arrow)"`

      if (pf.id === pt.id) {
        const loopW = 42
        const loopH = 26
        const yTop = curY + 14
        if (labelFull) {
          bodyEls.push(
            `<text class="mm-seq-msg-text" x="${fmt(pf.cx + 10)}" y="${fmt(curY + 4)}">${escSvg(labelFull)}</text>`
          )
          maxX = Math.max(maxX, pf.cx + measureTextPx(labelFull, 12) + 32)
        }
        bodyEls.push(
          `<path class="mm-edge" d="M ${fmt(pf.cx)} ${fmt(yTop)} H ${fmt(pf.cx + loopW)} V ${fmt(yTop + loopH)} H ${fmt(pf.cx + 2)}" fill="none"${dash}${marker} />`
        )
        maxX = Math.max(maxX, pf.cx + loopW + 24)
        curY = yTop + loopH + 18
      } else {
        const labelLines = labelFull ? wrapLabelLines(labelFull, Math.max(160, Math.abs(pt.cx - pf.cx) - 18), 12) : []
        const labelH = labelLines.length * 16
        const arrowY = curY + labelH + 6
        if (labelLines.length > 0) {
          const midX = (pf.cx + pt.cx) / 2
          const tspans = labelLines
            .map((ln, idx) => `<tspan x="${fmt(midX)}" y="${fmt(curY + 4 + idx * 16)}">${escSvg(ln)}</tspan>`)
            .join('')
          bodyEls.push(`<text class="mm-seq-msg-text" text-anchor="middle">${tspans}</text>`)
        }
        bodyEls.push(
          `<line class="mm-edge" x1="${fmt(pf.cx)}" y1="${fmt(arrowY)}" x2="${fmt(pt.cx)}" y2="${fmt(arrowY)}"${dash}${marker} />`
        )
        curY = arrowY + 22
      }
    }
  }

  const footY = curY + 6
  const totalH = footY + headH + 20
  const lifelinesSvg = pList
    .map(
      (p) =>
        `<line class="mm-seq-lifeline" x1="${fmt(p.cx)}" y1="${fmt(headY + headH)}" x2="${fmt(p.cx)}" y2="${fmt(footY)}" stroke-dasharray="5 5" />`
    )
    .join('')

  const renderParticipantBoxes = (y: number) =>
    pList
      .map(
        (p) =>
          `<g class="mm-node ${p.isActor ? 'mm-node-terminal' : 'mm-node-rect'}">` +
          `<rect x="${fmt(p.cx - p.w / 2)}" y="${fmt(y)}" width="${fmt(p.w)}" height="${fmt(headH)}" rx="${p.isActor ? 20 : 8}" />` +
          `<text class="mm-node-text" x="${fmt(p.cx)}" y="${fmt(y + headH / 2)}" text-anchor="middle" dominant-baseline="central">${escSvg(p.label)}</text>` +
          `</g>`
      )
      .join('')

  const vbX = Math.floor(minX - 8)
  const vbW = Math.ceil(maxX - vbX + 12)

  return [
    `<svg class="mm-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} 0 ${vbW} ${totalH}" style="max-width:${vbW}px;width:100%;height:auto">`,
    svgMarkerDefs(uid),
    lifelinesSvg,
    bodyEls.join(''),
    renderParticipantBoxes(headY),
    renderParticipantBoxes(footY),
    `</svg>`,
  ].join('')
}

// ============================================================================
// 3. STATE DIAGRAM PARSER
// ============================================================================

function parseAndRenderState(lines: string[], uid: string): string {
  let direction: Direction = 'TD'
  const nodesMap = new Map<string, FlowNode>()
  const edges: FlowEdge[] = []
  const topSubgraphs: SubgraphBox[] = []
  const sgStack: SubgraphBox[] = []
  let order = 0
  let starSeq = 0

  function ensureState(id: string, label?: string, shape: NodeShape = 'round'): FlowNode {
    let n = nodesMap.get(id)
    if (!n) {
      n = {
        id,
        label: label ?? id,
        shape,
        explicit: Boolean(label),
        order: order++,
        lines: [],
        w: 0,
        h: 0,
        rank: 0,
        x: 0,
        y: 0,
      }
      nodesMap.set(id, n)
    } else if (label) {
      n.label = label
      n.explicit = true
    }
    if (sgStack.length > 0 && shape !== 'start' && shape !== 'end') {
      const sg = sgStack[sgStack.length - 1]
      if (sg.nodeIds.indexOf(id) === -1) sg.nodeIds.push(id)
    }
    return n
  }

  for (let i = 1; i < lines.length; i++) {
    const ln = lines[i]
    const dirM = /^direction\s+(TD|TB|BT|LR|RL)$/i.exec(ln)
    if (dirM) {
      direction = dirM[1].toUpperCase() as Direction
      continue
    }
    if (ln === '}') {
      if (sgStack.length > 0) sgStack.pop()
      continue
    }
    const compM = /^state\s+(?:"([^"]+)"\s+as\s+)?([A-Za-z0-9_\u4e00-\u9fff.-]+)\s*\{\s*$/i.exec(ln)
    if (compM) {
      const title = compM[1] ? unescapeLabel(compM[1]) : compM[2]
      const box: SubgraphBox = { id: compM[2], title, nodeIds: [], childSubgraphs: [] }
      if (sgStack.length > 0) sgStack[sgStack.length - 1].childSubgraphs.push(box)
      else topSubgraphs.push(box)
      sgStack.push(box)
      continue
    }
    const aliasM = /^state\s+"([^"]+)"\s+as\s+([A-Za-z0-9_\u4e00-\u9fff.-]+)(?:\s+<<choice>>)?$/i.exec(ln)
    if (aliasM) {
      const isChoice = /<<choice>>/i.test(ln)
      ensureState(aliasM[2], unescapeLabel(aliasM[1]), isChoice ? 'diamond' : 'round')
      continue
    }
    const choiceM = /^state\s+([A-Za-z0-9_\u4e00-\u9fff.-]+)\s+<<choice>>$/i.exec(ln)
    if (choiceM) {
      ensureState(choiceM[1], '?', 'diamond')
      continue
    }

    const trM = /^(\[\*\]|[A-Za-z0-9_\u4e00-\u9fff.-]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_\u4e00-\u9fff.-]+)(?:\s*:\s*(.*))?$/.exec(ln)
    if (trM) {
      let fromId = trM[1]
      let toId = trM[2]
      if (fromId === '[*]') {
        fromId = `__start_${sgStack.length}_${starSeq++}`
        ensureState(fromId, '', 'start')
      } else {
        ensureState(fromId)
      }
      if (toId === '[*]') {
        toId = `__end_${sgStack.length}_${starSeq++}`
        ensureState(toId, '', 'end')
      } else {
        ensureState(toId)
      }
      edges.push({
        from: fromId,
        to: toId,
        label: trM[3] ? unescapeLabel(trM[3]) : '',
        lineStyle: 'solid',
        startHead: 'none',
        endHead: 'arrow',
      })
      continue
    }

    const descM = /^([A-Za-z0-9_\u4e00-\u9fff.-]+)\s*:\s*(.+)$/.exec(ln)
    if (descM && !/^note\b/i.test(descM[1])) {
      const st = ensureState(descM[1])
      if (!st.explicit) {
        st.label = `${descM[1]}\n${unescapeLabel(descM[2])}`
        st.explicit = true
      }
    }
  }

  return layoutAndRenderGraph(nodesMap, edges, topSubgraphs, direction, uid)
}

// ============================================================================
// 4. CLASS & ER DIAGRAM PARSER
// ============================================================================

function parseAndRenderClassOrEr(lines: string[], isEr: boolean, uid: string): string {
  let direction: Direction = 'TD'
  const nodesMap = new Map<string, FlowNode>()
  const edges: FlowEdge[] = []
  let order = 0
  let activeBlockId: string | null = null

  function ensureBox(id: string, label?: string): FlowNode {
    const cleanId = unescapeLabel(id)
    let n = nodesMap.get(cleanId)
    if (!n) {
      n = {
        id: cleanId,
        label: label ?? cleanId,
        shape: 'classBox',
        explicit: true,
        order: order++,
        details: [],
        lines: [],
        w: 0,
        h: 0,
        rank: 0,
        x: 0,
        y: 0,
      }
      nodesMap.set(cleanId, n)
    } else if (label) {
      n.label = label
    }
    return n
  }

  for (let i = 1; i < lines.length; i++) {
    const ln = lines[i]
    const dirM = /^direction\s+(TD|TB|BT|LR|RL)$/i.exec(ln)
    if (dirM) {
      direction = dirM[1].toUpperCase() as Direction
      continue
    }
    if (activeBlockId) {
      if (ln === '}') {
        activeBlockId = null
      } else {
        nodesMap.get(activeBlockId)?.details?.push(ln)
      }
      continue
    }

    const clsOpen = /^(?:class\s+)?([A-Za-z0-9_\u4e00-\u9fff.-]+)(?:\["([^"]+)"\])?\s*\{\s*$/.exec(ln)
    if (clsOpen) {
      const n = ensureBox(clsOpen[1], clsOpen[2] ? unescapeLabel(clsOpen[2]) : undefined)
      activeBlockId = n.id
      continue
    }

    const clsDecl = /^class\s+([A-Za-z0-9_\u4e00-\u9fff.-]+)(?:\["([^"]+)"\])?$/.exec(ln)
    if (clsDecl) {
      ensureBox(clsDecl[1], clsDecl[2] ? unescapeLabel(clsDecl[2]) : undefined)
      continue
    }

    if (isEr) {
      const erRel = /^([A-Za-z0-9_\u4e00-\u9fff"-]+)\s+([|o}{]+(?:--|\.\.)[|o}{]+)\s+([A-Za-z0-9_\u4e00-\u9fff"-]+)(?:\s*:\s*(.*))?$/.exec(ln)
      if (erRel) {
        const u = ensureBox(erRel[1])
        const v = ensureBox(erRel[3])
        const dotted = erRel[2].indexOf('..') !== -1
        edges.push({
          from: u.id,
          to: v.id,
          label: erRel[4] ? unescapeLabel(erRel[4]) : erRel[2],
          lineStyle: dotted ? 'dotted' : 'solid',
          startHead: 'none',
          endHead: 'arrow',
        })
        continue
      }
    } else {
      const relM = /^([A-Za-z0-9_\u4e00-\u9fff.-]+)\s*(?:\s+"[^"]*")?\s*(<\|--|--\|>|\*--|--\*|o--|--o|<--|-->>|-->|\.\.>|\.\.\|>|<\|\.\.|--|\.\.)\s*(?:"[^"]*"\s+)?([A-Za-z0-9_\u4e00-\u9fff.-]+)(?:\s*:\s*(.*))?$/.exec(ln)
      if (relM) {
        const u = ensureBox(relM[1])
        const op = relM[2]
        const v = ensureBox(relM[3])
        const dotted = op.indexOf('..') !== -1
        let startHead: ArrowHead = 'none'
        let endHead: ArrowHead = 'none'
        if (op.startsWith('<|')) startHead = 'inherit'
        else if (op.startsWith('*')) startHead = 'diamond'
        else if (op.startsWith('o')) startHead = 'circle'
        else if (op.startsWith('<')) startHead = 'arrow'
        if (op.endsWith('|>')) endHead = 'inherit'
        else if (op.endsWith('*')) endHead = 'diamond'
        else if (op.endsWith('o')) endHead = 'circle'
        else if (op.endsWith('>')) endHead = 'arrow'

        edges.push({
          from: u.id,
          to: v.id,
          label: relM[4] ? unescapeLabel(relM[4]) : '',
          lineStyle: dotted ? 'dotted' : 'solid',
          startHead,
          endHead,
        })
        continue
      }

      const memM = /^([A-Za-z0-9_\u4e00-\u9fff.-]+)\s*:\s*(.+)$/.exec(ln)
      if (memM) {
        ensureBox(memM[1]).details?.push(memM[2].trim())
      }
    }
  }

  return layoutAndRenderGraph(nodesMap, edges, [], direction, uid)
}

// ============================================================================
// 5. MINDMAP RENDERER
// ============================================================================

interface MindNode {
  label: string
  indent: number
  depth: number
  children: MindNode[]
  w: number
  h: number
  subtreeH: number
  x: number
  y: number
}

function stripMindmapDelims(raw: string): string {
  let s = raw.trim()
  const pairs: Array<[string, string]> = [
    ['(((', ')))'],
    ['((', '))'],
    ['([', '])'],
    ['{{', '}}'],
    ['[[', ']]'],
    ['[', ']'],
    ['(', ')'],
  ]
  for (const [op, cl] of pairs) {
    const idx = s.indexOf(op)
    if (idx !== -1 && s.endsWith(cl)) {
      const inner = s.slice(idx + op.length, s.length - cl.length).trim()
      if (inner) return unescapeLabel(inner)
    }
  }
  return unescapeLabel(s)
}

function parseAndRenderMindmap(raw: string): string {
  const rawLines = raw.replace(/\r\n?/g, '\n').split('\n')
  const entries: Array<{ indent: number; label: string }> = []
  let started = false
  for (const rl of rawLines) {
    const trimmed = rl.trim()
    if (!trimmed || trimmed.startsWith('%%')) continue
    if (!started && /^mindmap\b/i.test(trimmed)) {
      started = true
      continue
    }
    if (/^::icon\(/i.test(trimmed)) continue
    const leading = rl.match(/^(\s*)/)?.[1].replace(/\t/g, '  ').length ?? 0
    entries.push({ indent: leading, label: stripMindmapDelims(trimmed) })
  }
  if (entries.length === 0) return ''

  const root: MindNode = {
    label: entries[0].label,
    indent: entries[0].indent,
    depth: 0,
    children: [],
    w: 0,
    h: 0,
    subtreeH: 0,
    x: 0,
    y: 0,
  }
  const stack: MindNode[] = [root]

  for (let i = 1; i < entries.length; i++) {
    const e = entries[i]
    while (stack.length > 1 && e.indent <= stack[stack.length - 1].indent) {
      stack.pop()
    }
    const parent = stack[stack.length - 1]
    const node: MindNode = {
      label: e.label,
      indent: e.indent,
      depth: parent.depth + 1,
      children: [],
      w: 0,
      h: 0,
      subtreeH: 0,
      x: 0,
      y: 0,
    }
    parent.children.push(node)
    stack.push(node)
  }

  const vGap = 14
  const hGap = 52

  function measure(node: MindNode): void {
    const lines = wrapLabelLines(node.label, 210, 13)
    let tw = 40
    for (const l of lines) tw = Math.max(tw, measureTextPx(l, 13))
    node.w = Math.ceil(tw + (node.depth === 0 ? 40 : 28))
    node.h = lines.length * 18 + (node.depth === 0 ? 22 : 16)
    if (node.children.length === 0) {
      node.subtreeH = node.h
      return
    }
    let sum = 0
    for (let i = 0; i < node.children.length; i++) {
      measure(node.children[i])
      sum += node.children[i].subtreeH + (i > 0 ? vGap : 0)
    }
    node.subtreeH = Math.max(node.h, sum)
  }

  measure(root)

  let maxX = 0
  let maxY = root.subtreeH

  function assign(node: MindNode, leftX: number, topY: number): void {
    node.x = leftX + node.w / 2
    node.y = topY + node.subtreeH / 2
    maxX = Math.max(maxX, leftX + node.w)
    maxY = Math.max(maxY, topY + node.subtreeH)

    if (node.children.length === 0) return
    let childTotal = 0
    for (let i = 0; i < node.children.length; i++) {
      childTotal += node.children[i].subtreeH + (i > 0 ? vGap : 0)
    }
    let curTop = node.y - childTotal / 2
    const childLeft = leftX + node.w + hGap
    for (const ch of node.children) {
      assign(ch, childLeft, curTop)
      curTop += ch.subtreeH + vGap
    }
  }

  assign(root, 20, 20)

  const branchColors = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#fb923c']
  const edgesSvg: string[] = []
  const nodesSvg: string[] = []

  function emit(node: MindNode, branchIdx: number): void {
    const col = node.depth === 0 ? 'var(--accent, #38bdf8)' : branchColors[branchIdx % branchColors.length]
    const rx = node.depth === 0 ? fmt(node.h / 2) : '9'
    const lines = wrapLabelLines(node.label, 210, 13)
    const startY = node.y - ((lines.length - 1) * 18) / 2
    const tspans = lines
      .map((l, idx) => `<tspan x="${fmt(node.x)}" y="${fmt(startY + idx * 18)}" dominant-baseline="central">${escSvg(l)}</tspan>`)
      .join('')
    const cls = node.depth === 0 ? 'mm-node mm-node-terminal' : 'mm-node mm-node-rect'
    nodesSvg.push(
      `<g class="${cls}"><rect x="${fmt(node.x - node.w / 2)}" y="${fmt(node.y - node.h / 2)}" width="${fmt(node.w)}" height="${fmt(node.h)}" rx="${rx}" style="stroke:${col}" /><text class="mm-node-text" text-anchor="middle">${tspans}</text></g>`
    )

    node.children.forEach((ch, idx) => {
      const bIdx = node.depth === 0 ? idx : branchIdx
      const cCol = branchColors[bIdx % branchColors.length]
      const x1 = node.x + node.w / 2
      const y1 = node.y
      const x2 = ch.x - ch.w / 2
      const y2 = ch.y
      const dx = (x2 - x1) * 0.5
      edgesSvg.push(
        `<path d="M ${fmt(x1)} ${fmt(y1)} C ${fmt(x1 + dx)} ${fmt(y1)}, ${fmt(x2 - dx)} ${fmt(y2)}, ${fmt(x2)} ${fmt(y2)}" fill="none" stroke="${cCol}" stroke-width="2" stroke-opacity="0.82" />`
      )
      emit(ch, bIdx)
    })
  }

  emit(root, 0)
  const vbW = Math.ceil(maxX + 28)
  const vbH = Math.ceil(maxY + 40)

  return `<svg class="mm-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" style="max-width:${vbW}px;width:100%;height:auto">${edgesSvg.join('')}${nodesSvg.join('')}</svg>`
}

// ============================================================================
// 6. PIE CHART RENDERER
// ============================================================================

function parseAndRenderPie(lines: string[]): string {
  let title = ''
  let showData = false
  const slices: Array<{ label: string; value: number }> = []

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i]
    if (i === 0) {
      if (/\bshowData\b/i.test(ln)) showData = true
      const inlineTitle = /^pie(?:\s+showData)?\s+title\s+(.+)$/i.exec(ln)
      if (inlineTitle) title = unescapeLabel(inlineTitle[1])
      continue
    }
    const tMatch = /^title\s+(.+)$/i.exec(ln)
    if (tMatch) {
      title = unescapeLabel(tMatch[1])
      continue
    }
    const sMatch = /^"([^"]+)"\s*:\s*([0-9]+(?:\.[0-9]+)?)$/.exec(ln)
    if (sMatch) {
      const val = parseFloat(sMatch[2])
      if (val > 0) slices.push({ label: sMatch[1], value: val })
    }
  }

  if (slices.length === 0) return ''
  const total = slices.reduce((acc, s) => acc + s.value, 0)
  if (total <= 0) return ''

  const palette = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#f472b6', '#fb923c', '#2dd4bf', '#c084fc']
  const cx = 128
  const cy = (title ? 40 : 14) + 104
  const r = 88
  const rInner = 42

  let angle = -Math.PI / 2
  const pathsSvg: string[] = []

  slices.forEach((sl, idx) => {
    const col = palette[idx % palette.length]
    const frac = sl.value / total
    const sweep = frac * Math.PI * 2
    if (slices.length === 1) {
      pathsSvg.push(
        `<circle cx="${cx}" cy="${cy}" r="${(r + rInner) / 2}" fill="none" stroke="${col}" stroke-width="${r - rInner}" />`
      )
    } else {
      const a1 = angle
      const a2 = angle + sweep
      const x1 = cx + r * Math.cos(a1)
      const y1 = cy + r * Math.sin(a1)
      const x2 = cx + r * Math.cos(a2)
      const y2 = cy + r * Math.sin(a2)
      const ix2 = cx + rInner * Math.cos(a2)
      const iy2 = cy + rInner * Math.sin(a2)
      const ix1 = cx + rInner * Math.cos(a1)
      const iy1 = cy + rInner * Math.sin(a1)
      const large = sweep > Math.PI ? 1 : 0
      const d = `M ${fmt(x1)} ${fmt(y1)} A ${r} ${r} 0 ${large} 1 ${fmt(x2)} ${fmt(y2)} L ${fmt(ix2)} ${fmt(iy2)} A ${rInner} ${rInner} 0 ${large} 0 ${fmt(ix1)} ${fmt(iy1)} Z`
      pathsSvg.push(`<path d="${d}" fill="${col}" class="mm-pie-slice" />`)
    }
    angle += sweep
  })

  const legendX = 246
  let maxLegW = 140
  const legendStartY = Math.max(title ? 46 : 22, cy - (slices.length * 24) / 2)
  const legendSvg = slices.map((sl, idx) => {
    const col = palette[idx % palette.length]
    const pct = Math.round((sl.value / total) * 1000) / 10
    const txt = showData ? `${sl.label} (${sl.value} · ${pct}%)` : `${sl.label} (${pct}%)`
    maxLegW = Math.max(maxLegW, measureTextPx(txt, 12.5) + 32)
    const ly = legendStartY + idx * 24
    return (
      `<g>` +
      `<rect x="${legendX}" y="${fmt(ly)}" width="12" height="12" rx="3" fill="${col}" />` +
      `<text class="mm-node-text" x="${legendX + 20}" y="${fmt(ly + 6)}" dominant-baseline="central">${escSvg(txt)}</text>` +
      `</g>`
    )
  })

  const vbW = Math.ceil(legendX + maxLegW + 20)
  const vbH = Math.ceil(Math.max(cy + r + 20, legendStartY + slices.length * 24 + 18))
  const titleSvg = title
    ? `<text class="mm-pie-title" x="${fmt(vbW / 2)}" y="24" text-anchor="middle">${escSvg(title)}</text>`
    : ''

  return `<svg class="mm-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" style="max-width:${vbW}px;width:100%;height:auto">${titleSvg}${pathsSvg.join('')}${legendSvg.join('')}</svg>`
}

// ============================================================================
// PUBLIC ENTRY POINT
// ============================================================================

export function renderMermaidSvg(code: string): MermaidRenderResult | null {
  const lines = stripCommentsAndDirectives(code)
  if (lines.length === 0) return null
  const first = lines[0]
  const uid = shortHash(code)

  try {
    if (/^(?:flowchart|graph)\b/i.test(first)) {
      const svg = parseAndRenderFlowchart(lines, uid)
      return svg ? { kind: 'flowchart', svg } : null
    }
    if (/^sequenceDiagram\b/i.test(first)) {
      const svg = parseAndRenderSequence(lines, uid)
      return svg ? { kind: 'sequence', svg } : null
    }
    if (/^stateDiagram(?:-v2)?\b/i.test(first)) {
      const svg = parseAndRenderState(lines, uid)
      return svg ? { kind: 'state', svg } : null
    }
    if (/^classDiagram\b/i.test(first)) {
      const svg = parseAndRenderClassOrEr(lines, false, uid)
      return svg ? { kind: 'class', svg } : null
    }
    if (/^erDiagram\b/i.test(first)) {
      const svg = parseAndRenderClassOrEr(lines, true, uid)
      return svg ? { kind: 'er', svg } : null
    }
    if (/^mindmap\b/i.test(first)) {
      const svg = parseAndRenderMindmap(code)
      return svg ? { kind: 'mindmap', svg } : null
    }
    if (/^pie\b/i.test(first)) {
      const svg = parseAndRenderPie(lines)
      return svg ? { kind: 'pie', svg } : null
    }
  } catch {
    return null
  }

  return null
}
