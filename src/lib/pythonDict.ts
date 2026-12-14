type PyValue =
  | null
  | boolean
  | number
  | string
  | { __pyType: 'tuple'; items: PyValue[] }
  | { __pyType: 'set'; items: PyValue[] }
  | PyValue[]
  | { __pyType: 'dict'; entries: Array<[PyValue, PyValue]> }

type Token =
  | { type: 'punct'; value: string }
  | { type: 'string'; value: string }
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }

function tokenize(src: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const n = src.length

  while (i < n) {
    const ch = src[i]
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    if (ch === '#') {
      while (i < n && src[i] !== '\n') i += 1
      continue
    }
    if ('{}[]():,'.includes(ch)) {
      tokens.push({ type: 'punct', value: ch })
      i += 1
      continue
    }
    // Strings (including r/u/b prefix and triple quotes)
    let prefix = ''
    if ((ch === 'r' || ch === 'R' || ch === 'u' || ch === 'U' || ch === 'b' || ch === 'B') && (src[i + 1] === '"' || src[i + 1] === "'")) {
      prefix = ch.toLowerCase()
      i += 1
    }
    if (src[i] === '"' || src[i] === "'") {
      const q = src[i]
      const triple = src.slice(i, i + 3) === q.repeat(3)
      i += triple ? 3 : 1
      let val = ''
      let closed = false
      while (i < n) {
        if (triple && src.slice(i, i + 3) === q.repeat(3)) {
          i += 3
          closed = true
          break
        }
        if (!triple && src[i] === q) {
          i += 1
          closed = true
          break
        }
        if (src[i] === '\\' && prefix !== 'r' && i + 1 < n) {
          const next = src[i + 1]
          i += 2
          switch (next) {
            case 'n': val += '\n'; break
            case 'r': val += '\r'; break
            case 't': val += '\t'; break
            case '\\': val += '\\'; break
            case "'": val += "'"; break
            case '"': val += '"'; break
            case 'u': {
              const hex = src.slice(i, i + 4)
              if (/^[0-9a-fA-F]{4}$/.test(hex)) {
                val += String.fromCharCode(parseInt(hex, 16))
                i += 4
              } else {
                val += '\\u'
              }
              break
            }
            default:
              val += next
          }
        } else {
          val += src[i]
          i += 1
        }
      }
      if (!closed) throw new Error('Unterminated string')
      tokens.push({ type: 'string', value: val })
      continue
    }
    // Numbers
    const numMatch = src.slice(i).match(/^-?(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/)
    if (numMatch) {
      tokens.push({ type: 'number', value: Number(numMatch[0]) })
      i += numMatch[0].length
      continue
    }
    // Identifiers (True, False, None, true, false, null)
    const idMatch = src.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/)
    if (idMatch) {
      tokens.push({ type: 'ident', value: idMatch[0] })
      i += idMatch[0].length
      continue
    }
    throw new Error(`Unexpected character: ${ch}`)
  }

  return tokens
}

export function parsePythonLiteral(src: string): PyValue {
  const tokens = tokenize(src)
  let pos = 0

  const peek = () => tokens[pos]
  const consume = () => tokens[pos++]
  const expectPunct = (p: string) => {
    const tok = consume()
    if (!tok || tok.type !== 'punct' || tok.value !== p) {
      throw new Error(`Expected '${p}'`)
    }
  }

  function parseValue(): PyValue {
    const tok = peek()
    if (!tok) throw new Error('Unexpected end of input')

    if (tok.type === 'string') {
      consume()
      return tok.value
    }
    if (tok.type === 'number') {
      consume()
      return tok.value
    }
    if (tok.type === 'ident') {
      consume()
      if (tok.value === 'True' || tok.value === 'true') return true
      if (tok.value === 'False' || tok.value === 'false') return false
      if (tok.value === 'None' || tok.value === 'null') return null
      throw new Error(`Unknown identifier: ${tok.value}`)
    }
    if (tok.type === 'punct' && tok.value === '[') {
      consume()
      const arr: PyValue[] = []
      while (peek() && !(peek().type === 'punct' && peek().value === ']')) {
        arr.push(parseValue())
        if (peek()?.type === 'punct' && peek().value === ',') consume()
        else break
      }
      expectPunct(']')
      return arr
    }
    if (tok.type === 'punct' && tok.value === '(') {
      consume()
      const items: PyValue[] = []
      while (peek() && !(peek().type === 'punct' && peek().value === ')')) {
        items.push(parseValue())
        if (peek()?.type === 'punct' && peek().value === ',') consume()
        else break
      }
      expectPunct(')')
      return { __pyType: 'tuple', items }
    }
    if (tok.type === 'punct' && tok.value === '{') {
      consume()
      if (peek()?.type === 'punct' && peek().value === '}') {
        consume()
        return { __pyType: 'dict', entries: [] }
      }
      const first = parseValue()
      if (peek()?.type === 'punct' && peek().value === ':') {
        consume()
        const firstVal = parseValue()
        const entries: Array<[PyValue, PyValue]> = [[first, firstVal]]
        while (peek()?.type === 'punct' && peek().value === ',') {
          consume()
          if (peek()?.type === 'punct' && peek().value === '}') break
          const k = parseValue()
          expectPunct(':')
          const v = parseValue()
          entries.push([k, v])
        }
        expectPunct('}')
        return { __pyType: 'dict', entries }
      }
      // Python set literal {1, 2, 3}
      const items: PyValue[] = [first]
      while (peek()?.type === 'punct' && peek().value === ',') {
        consume()
        if (peek()?.type === 'punct' && peek().value === '}') break
        items.push(parseValue())
      }
      expectPunct('}')
      return { __pyType: 'set', items }
    }
    throw new Error('Invalid Python literal')
  }

  const result = parseValue()
  if (pos < tokens.length) {
    throw new Error('Trailing tokens after literal')
  }
  return result
}

function formatPyString(s: string): string {
  const escaped = s
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
  return `'${escaped}'`
}

function serializePy(val: PyValue, indent: number, level: number): string {
  if (val === null) return 'None'
  if (typeof val === 'boolean') return val ? 'True' : 'False'
  if (typeof val === 'number') return String(val)
  if (typeof val === 'string') return formatPyString(val)

  const pad = indent > 0 ? ' '.repeat(indent * (level + 1)) : ''
  const closePad = indent > 0 ? ' '.repeat(indent * level) : ''
  const sep = indent > 0 ? ',\n' : ', '
  const kvSep = ': '

  if (Array.isArray(val)) {
    if (val.length === 0) return '[]'
    const body = val.map((item) => pad + serializePy(item, indent, level + 1)).join(sep)
    return indent > 0 ? `[\n${body}\n${closePad}]` : `[${body}]`
  }

  if (val.__pyType === 'tuple') {
    if (val.items.length === 0) return '()'
    if (val.items.length === 1) {
      return `(${serializePy(val.items[0], indent, level + 1)},)`
    }
    const body = val.items.map((item) => pad + serializePy(item, indent, level + 1)).join(sep)
    return indent > 0 ? `(\n${body}\n${closePad})` : `(${body})`
  }

  if (val.__pyType === 'set') {
    if (val.items.length === 0) return 'set()'
    const body = val.items.map((item) => pad + serializePy(item, indent, level + 1)).join(sep)
    return indent > 0 ? `{\n${body}\n${closePad}}` : `{${body}}`
  }

  if (val.entries.length === 0) return '{}'
  const body = val.entries
    .map(([k, v]) => `${pad}${serializePy(k, 0, 0)}${kvSep}${serializePy(v, indent, level + 1)}`)
    .join(sep)
  return indent > 0 ? `{\n${body}\n${closePad}}` : `{${body}}`
}

function toJsonValue(val: PyValue): unknown {
  if (val === null || typeof val !== 'object') return val
  if (Array.isArray(val)) return val.map(toJsonValue)
  if (val.__pyType === 'tuple' || val.__pyType === 'set') return val.items.map(toJsonValue)
  const obj: Record<string, unknown> = {}
  for (const [k, v] of val.entries) {
    obj[String(k)] = toJsonValue(v)
  }
  return obj
}

function fromJsonValue(val: unknown): PyValue {
  if (val === null || typeof val === 'boolean' || typeof val === 'number' || typeof val === 'string') {
    return val
  }
  if (Array.isArray(val)) return val.map(fromJsonValue)
  if (typeof val === 'object') {
    const entries: Array<[PyValue, PyValue]> = Object.entries(val as Record<string, unknown>).map(
      ([k, v]) => [k, fromJsonValue(v)]
    )
    return { __pyType: 'dict', entries }
  }
  return null
}

export function formatPythonDict(src: string): string {
  return serializePy(parsePythonLiteral(src), 2, 0)
}

export function minifyPythonDict(src: string): string {
  return serializePy(parsePythonLiteral(src), 0, 0)
}

export function pythonDictToJson(src: string): string {
  return JSON.stringify(toJsonValue(parsePythonLiteral(src)), null, 2)
}

export function jsonToPythonDict(src: string): string {
  return serializePy(fromJsonValue(JSON.parse(src)), 2, 0)
}
