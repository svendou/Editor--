import { pythonDictToJson } from './pythonDict'

export interface SyntaxIssue {
  line: number
  col?: number
  message: string
}

function offsetToLineCol(text: string, offset: number): { line: number; col: number } {
  const clamped = Math.max(0, Math.min(offset, text.length))
  const before = text.slice(0, clamped)
  const lines = before.split('\n')
  return { line: lines.length, col: lines[lines.length - 1].length + 1 }
}

function validateJson(content: string): SyntaxIssue | null {
  if (!content.trim()) return null
  try {
    JSON.parse(content)
    return null
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const posMatch = msg.match(/position\s+(\d+)/i)
    if (posMatch) {
      const { line, col } = offsetToLineCol(content, Number(posMatch[1]))
      return { line, col, message: msg.replace(/^JSON\.parse:\s*/i, '') }
    }
    const lcMatch = msg.match(/line\s+(\d+)\s+column\s+(\d+)/i)
    if (lcMatch) {
      return { line: Number(lcMatch[1]), col: Number(lcMatch[2]), message: msg }
    }
    return { line: 1, message: msg }
  }
}

function validateYaml(content: string): SyntaxIssue | null {
  const lines = content.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line.trim() || /^\s*#/.test(line)) continue
    if (/^\s*\t/.test(line)) {
      return { line: i + 1, col: 1, message: 'YAML indentation must use spaces, not tabs' }
    }
    const stripped = line.replace(/\s+#.*$/, '').trim()
    // Check obviously unclosed double/single quote on single-line scalar
    const kv = stripped.match(/^[^:]+:\s+(.+)$/)
    if (kv) {
      const val = kv[1].trim()
      if ((val.startsWith('"') && !val.endsWith('"') && val.length > 1) ||
          (val.startsWith("'") && !val.endsWith("'") && val.length > 1)) {
        return { line: i + 1, message: 'Unclosed quoted string in YAML value' }
      }
    }
  }
  return null
}

function validateXml(content: string): SyntaxIssue | null {
  if (!content.trim()) return null
  const lines = content.split(/\r?\n/)
  const stack: Array<{ tag: string; line: number }> = []
  let inComment = false

  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i]
    if (inComment) {
      const end = line.indexOf('-->')
      if (end === -1) continue
      line = line.slice(end + 3)
      inComment = false
    }
    line = line.replace(/<!--[\s\S]*?-->/g, '')
    const openComment = line.indexOf('<!--')
    if (openComment !== -1) {
      line = line.slice(0, openComment)
      inComment = true
    }

    const re = /<(\/?)([A-Za-z_][\w:.-]*)([^>]*)>/g
    let m: RegExpExecArray | null
    while ((m = re.exec(line)) !== null) {
      const isClose = m[1] === '/'
      const tag = m[2]
      const rest = m[3]
      if (rest.trim().endsWith('/')) continue
      if (!isClose) {
        stack.push({ tag, line: i + 1 })
      } else {
        const top = stack.pop()
        if (!top) {
          return { line: i + 1, message: `Unexpected closing tag </${tag}>` }
        }
        if (top.tag !== tag) {
          return { line: i + 1, message: `Mismatched closing tag </${tag}> (expected </${top.tag}>)` }
        }
      }
    }
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1]
    return { line: unclosed.line, message: `Unclosed tag <${unclosed.tag}>` }
  }
  return null
}

function validatePythonDict(content: string): SyntaxIssue | null {
  const trimmed = content.trim()
  if (!trimmed) return null
  if (!(trimmed.startsWith('{') || trimmed.startsWith('['))) return null
  try {
    pythonDictToJson(trimmed)
    return null
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { line: 1, message: msg }
  }
}

export function validateDocumentSyntax(content: string, language: string): SyntaxIssue | null {
  // Skip huge files > 400KB to keep typing zero-latency
  if (content.length > 400_000) return null
  if (language === 'JSON') return validateJson(content)
  if (language === 'YAML') return validateYaml(content)
  if (language === 'XML') return validateXml(content)
  if (language === 'Python') return validatePythonDict(content)
  return null
}
