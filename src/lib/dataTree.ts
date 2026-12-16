import { pythonDictToJson } from './pythonDict'
import { yamlToJson } from './yamlJson'

export type DataNodeKind = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null'

export interface DataTreeNode {
  path: string
  key: string
  kind: DataNodeKind
  preview: string
  rawValue: string
  count?: number
  children?: DataTreeNode[]
}

const MAX_NODES = 4000

function buildNodes(value: unknown, key: string, path: string, budget: { left: number }): DataTreeNode {
  budget.left -= 1
  if (value === null) {
    return { path, key, kind: 'null', preview: 'null', rawValue: 'null' }
  }
  if (Array.isArray(value)) {
    const children: DataTreeNode[] = []
    for (let i = 0; i < value.length && budget.left > 0; i++) {
      const childPath = path ? `${path}[${i}]` : `[${i}]`
      children.push(buildNodes(value[i], `[${i}]`, childPath, budget))
    }
    return {
      path: path || '$',
      key,
      kind: 'array',
      preview: `[${value.length}]`,
      rawValue: JSON.stringify(value, null, 2),
      count: value.length,
      children,
    }
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    const children: DataTreeNode[] = []
    for (const [k, v] of entries) {
      if (budget.left <= 0) break
      const isSimpleIdent = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k)
      const childPath = !path
        ? isSimpleIdent ? k : `["${k}"]`
        : isSimpleIdent ? `${path}.${k}` : `${path}["${k}"]`
      children.push(buildNodes(v, k, childPath, budget))
    }
    return {
      path: path || '$',
      key,
      kind: 'object',
      preview: `{${entries.length}}`,
      rawValue: JSON.stringify(value, null, 2),
      count: entries.length,
      children,
    }
  }
  if (typeof value === 'string') {
    const clipped = value.length > 90 ? value.slice(0, 90) + '…' : value
    return { path, key, kind: 'string', preview: `"${clipped}"`, rawValue: value }
  }
  if (typeof value === 'number') {
    return { path, key, kind: 'number', preview: String(value), rawValue: String(value) }
  }
  if (typeof value === 'boolean') {
    return { path, key, kind: 'boolean', preview: String(value), rawValue: String(value) }
  }
  return { path, key, kind: 'string', preview: String(value), rawValue: String(value) }
}

export function parseStructuredDataTree(
  content: string,
  language: string
): { root: DataTreeNode | null; rawRoot?: unknown; format: 'JSON' | 'YAML' | 'Python Dict' | null; error?: string } {
  const trimmed = content.trim()
  if (!trimmed) return { root: null, format: null, error: 'Empty document' }

  const attempts: Array<{ fmt: 'JSON' | 'YAML' | 'Python Dict'; parse: () => unknown }> = []
  const langLower = language.toLowerCase()
  if (langLower.includes('yaml') || langLower.includes('yml')) {
    attempts.push({ fmt: 'YAML', parse: () => JSON.parse(yamlToJson(trimmed)) })
    attempts.push({ fmt: 'JSON', parse: () => JSON.parse(trimmed) })
  } else if (langLower.includes('python')) {
    attempts.push({ fmt: 'Python Dict', parse: () => JSON.parse(pythonDictToJson(trimmed)) })
    attempts.push({ fmt: 'JSON', parse: () => JSON.parse(trimmed) })
  } else {
    attempts.push({ fmt: 'JSON', parse: () => JSON.parse(trimmed) })
    attempts.push({ fmt: 'Python Dict', parse: () => JSON.parse(pythonDictToJson(trimmed)) })
    attempts.push({ fmt: 'YAML', parse: () => JSON.parse(yamlToJson(trimmed)) })
  }

  let lastErr = 'Unable to parse structured data'
  for (const att of attempts) {
    try {
      const parsed = att.parse()
      if (parsed !== null && typeof parsed === 'object') {
        const root = buildNodes(parsed, '$', '', { left: MAX_NODES })
        return { root, rawRoot: parsed, format: att.fmt }
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e)
    }
  }
  return { root: null, format: null, error: lastErr }
}

export function filterDataTree(node: DataTreeNode, query: string): DataTreeNode | null {
  const q = query.trim().toLowerCase()
  if (!q) return node
  const selfMatch =
    node.key.toLowerCase().includes(q) ||
    node.preview.toLowerCase().includes(q) ||
    node.path.toLowerCase().includes(q)
  if (!node.children || node.children.length === 0) {
    return selfMatch ? node : null
  }
  const filteredChildren = node.children
    .map((c) => filterDataTree(c, q))
    .filter((c): c is DataTreeNode => c !== null)
  if (selfMatch || filteredChildren.length > 0) {
    return {
      ...node,
      children: filteredChildren.length > 0 ? filteredChildren : node.children,
    }
  }
  return null
}

export function findKeyLineInText(content: string, key: string): number {
  if (!key || key === '$' || /^\[\d+\]$/.test(key)) return 1
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pat = new RegExp(`(?:["']${escaped}["']|\\b${escaped})\\s*:`)
  for (let i = 0; i < lines.length; i++) {
    if (pat.test(lines[i])) return i + 1
  }
  return 1
}

export function queryJsonPath(rootValue: unknown, expr: string): unknown[] {
  const q = expr.trim()
  if (!q || rootValue === undefined) return []
  const cleaned = q.startsWith('$') ? q.slice(1) : q
  if (!cleaned) return [rootValue]

  // Tokenize segments: ..key, .key, [0], [*], ["key"]
  const tokens: Array<{ type: 'prop' | 'deep' | 'index' | 'wildcard'; key?: string; index?: number }> = []
  let i = 0
  while (i < cleaned.length) {
    if (cleaned[i] === '.' && cleaned[i + 1] === '.') {
      i += 2
      let start = i
      while (i < cleaned.length && cleaned[i] !== '.' && cleaned[i] !== '[') i++
      const key = cleaned.slice(start, i)
      if (key) tokens.push({ type: 'deep', key })
    } else if (cleaned[i] === '.') {
      i += 1
      let start = i
      while (i < cleaned.length && cleaned[i] !== '.' && cleaned[i] !== '[') i++
      const key = cleaned.slice(start, i)
      if (key === '*') tokens.push({ type: 'wildcard' })
      else if (key) tokens.push({ type: 'prop', key })
    } else if (cleaned[i] === '[') {
      const close = cleaned.indexOf(']', i)
      if (close < 0) break
      const inner = cleaned.slice(i + 1, close).trim()
      if (inner === '*') {
        tokens.push({ type: 'wildcard' })
      } else if (/^-?\d+$/.test(inner)) {
        tokens.push({ type: 'index', index: Number(inner) })
      } else {
        const unquoted = inner.replace(/^['"]|['"]$/g, '')
        if (unquoted) tokens.push({ type: 'prop', key: unquoted })
      }
      i = close + 1
    } else {
      let start = i
      while (i < cleaned.length && cleaned[i] !== '.' && cleaned[i] !== '[') i++
      const key = cleaned.slice(start, i)
      if (key === '*') tokens.push({ type: 'wildcard' })
      else if (key) tokens.push({ type: 'prop', key })
    }
  }

  let current: unknown[] = [rootValue]
  const collectDeep = (node: unknown, targetKey: string, out: unknown[]) => {
    if (node === null || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) collectDeep(item, targetKey, out)
      return
    }
    const obj = node as Record<string, unknown>
    if (Object.prototype.hasOwnProperty.call(obj, targetKey)) {
      out.push(obj[targetKey])
    }
    for (const v of Object.values(obj)) {
      collectDeep(v, targetKey, out)
    }
  }

  for (const tok of tokens) {
    const next: unknown[] = []
    for (const item of current) {
      if (item === null || typeof item !== 'object') continue
      if (tok.type === 'deep' && tok.key) {
        collectDeep(item, tok.key, next)
      } else if (tok.type === 'wildcard') {
        if (Array.isArray(item)) next.push(...item)
        else next.push(...Object.values(item as Record<string, unknown>))
      } else if (tok.type === 'index' && tok.index !== undefined && Array.isArray(item)) {
        const idx = tok.index < 0 ? item.length + tok.index : tok.index
        if (idx >= 0 && idx < item.length) next.push(item[idx])
      } else if (tok.type === 'prop' && tok.key && !Array.isArray(item)) {
        const obj = item as Record<string, unknown>
        if (Object.prototype.hasOwnProperty.call(obj, tok.key)) {
          next.push(obj[tok.key])
        }
      }
    }
    current = next
    if (current.length === 0) break
  }

  return current
}
