function formatYamlScalar(val: unknown): string {
  if (val === null || val === undefined) return 'null'
  if (typeof val === 'boolean' || typeof val === 'number') return String(val)
  const s = String(val)
  if (
    s === '' ||
    /^(?:true|false|null|yes|no|on|off|~)$/i.test(s) ||
    /^-?\d+(?:\.\d+)?$/.test(s) ||
    /[:#\[\]{},&*!?|<>=%@`\n\r]/.test(s) ||
    /^\s|\s$/.test(s)
  ) {
    return JSON.stringify(s)
  }
  return s
}

function toYamlInner(val: unknown, indent: number): string {
  const pad = ' '.repeat(indent)
  if (val === null || typeof val !== 'object') {
    return formatYamlScalar(val)
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]'
    return val
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          if (Array.isArray(item) && item.length === 0) return `${pad}- []`
          if (!Array.isArray(item) && Object.keys(item).length === 0) return `${pad}- {}`
          const sub = toYamlInner(item, indent + 2)
          const firstTrimmed = sub.replace(/^\s+/, '')
          return `${pad}- ${firstTrimmed}`
        }
        return `${pad}- ${formatYamlScalar(item)}`
      })
      .join('\n')
  }
  const entries = Object.entries(val as Record<string, unknown>)
  if (entries.length === 0) return '{}'
  return entries
    .map(([k, v]) => {
      const keyStr = /[:\s#\[\]{},]/.test(k) ? JSON.stringify(k) : k
      if (v !== null && typeof v === 'object') {
        if (Array.isArray(v) && v.length === 0) return `${pad}${keyStr}: []`
        if (!Array.isArray(v) && Object.keys(v).length === 0) return `${pad}${keyStr}: {}`
        return `${pad}${keyStr}:\n${toYamlInner(v, indent + 2)}`
      }
      return `${pad}${keyStr}: ${formatYamlScalar(v)}`
    })
    .join('\n')
}

export function jsonToYaml(src: string): string {
  const parsed = JSON.parse(src)
  return toYamlInner(parsed, 0)
}

function parseYamlScalar(raw: string): unknown {
  const s = raw.trim()
  if (s === '' || s === 'null' || s === '~') return null
  if (s === 'true' || s === 'True') return true
  if (s === 'false' || s === 'False') return false
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s)
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s)
      } catch {
        return s.slice(1, -1)
      }
    }
    return s.slice(1, -1).replace(/''/g, "'")
  }
  if ((s.startsWith('[') && s.endsWith(']')) || (s.startsWith('{') && s.endsWith('}'))) {
    try {
      return JSON.parse(s)
    } catch {
      return s
    }
  }
  return s
}

export function yamlToJson(src: string): string {
  const rawLines = src
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+#.*$/, ''))
    .filter((l) => l.trim() !== '' && !/^\s*#/.test(l) && !/^(?:---|\.\.\.)\s*$/.test(l))

  if (rawLines.length === 0) return '{}'

  interface Frame {
    indent: number
    container: Record<string, unknown> | unknown[]
  }

  const firstTrim = rawLines[0].trim()
  const root: Record<string, unknown> | unknown[] = firstTrim.startsWith('- ') || firstTrim === '-' ? [] : {}
  const stack: Frame[] = [{ indent: -1, container: root }]

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]
    const indent = line.search(/\S/)
    const trimmed = line.trim()

    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop()
    }
    const parent = stack[stack.length - 1].container

    if (trimmed.startsWith('- ') || trimmed === '-') {
      const rest = trimmed.slice(1).trim()
      if (!Array.isArray(parent)) continue
      const kvMatch = rest.match(/^([^:]+):(?:\s+(.*))?$/)
      if (kvMatch) {
        const obj: Record<string, unknown> = {}
        const k = kvMatch[1].trim().replace(/^["']|["']$/g, '')
        const vStr = (kvMatch[2] ?? '').trim()
        if (vStr) {
          obj[k] = parseYamlScalar(vStr)
        } else {
          const nextLine = rawLines[i + 1]
          const nextIsArr = nextLine && nextLine.trim().startsWith('-')
          const child: Record<string, unknown> | unknown[] = nextIsArr ? [] : {}
          obj[k] = child
          parent.push(obj)
          stack.push({ indent, container: obj })
          stack.push({ indent: indent + 1, container: child })
          continue
        }
        parent.push(obj)
        stack.push({ indent, container: obj })
      } else if (rest === '') {
        const nextLine = rawLines[i + 1]
        const nextIsArr = nextLine && nextLine.trim().startsWith('-')
        const child: Record<string, unknown> | unknown[] = nextIsArr ? [] : {}
        parent.push(child)
        stack.push({ indent, container: child })
      } else {
        parent.push(parseYamlScalar(rest))
      }
      continue
    }

    const kv = trimmed.match(/^([^:]+):(?:\s+(.*))?$/)
    if (kv && !Array.isArray(parent)) {
      const k = kv[1].trim().replace(/^["']|["']$/g, '')
      const vStr = (kv[2] ?? '').trim()
      if (vStr) {
        parent[k] = parseYamlScalar(vStr)
      } else {
        const nextLine = rawLines[i + 1]
        const nextIndent = nextLine ? nextLine.search(/\S/) : -1
        if (nextLine && nextIndent > indent) {
          const nextIsArr = nextLine.trim().startsWith('-')
          const child: Record<string, unknown> | unknown[] = nextIsArr ? [] : {}
          parent[k] = child
          stack.push({ indent, container: child })
        } else {
          parent[k] = null
        }
      }
    }
  }

  return JSON.stringify(root, null, 2)
}
