export interface UserScript {
  id: string
  name: string
  description: string
  code: string
}

export const BUILTIN_USER_SCRIPTS: UserScript[] = [
  {
    id: 'us-quote-lines',
    name: '每行加双引号与逗号',
    description: '将非空行包裹为 "line", 适合构造数组',
    code: 'return text.split(/\\r?\\n/).map(l => l.trim() ? `"${l.trim()}",` : l).join("\\n");',
  },
  {
    id: 'us-extract-nums',
    name: '提取所有独立数字并去重排序',
    description: '提取文本中的独立数字，去重后按数值升序排列',
    code: 'const m = text.match(/(?<![A-Za-z0-9_.])-?\\d+(?:\\.\\d+)?(?![A-Za-z0-9_.])/g) || [];\nreturn [...new Set(m.map(Number))].sort((a,b) => a - b).join("\\n");',
  },
  {
    id: 'us-reverse-lines',
    name: '整段文本按行倒序',
    description: '将所有行首尾反转',
    code: 'return text.split(/\\r?\\n/).reverse().join("\\n");',
  },
  {
    id: 'us-kv-to-json',
    name: 'Key=Value 列表转 JSON',
    description: '将每行 key=value 转换为格式化 JSON 对象',
    code: 'const obj = {};\nfor (const ln of text.split(/\\r?\\n/)) {\n  const idx = ln.indexOf("=");\n  if (idx > 0) obj[ln.slice(0, idx).trim()] = ln.slice(idx + 1).trim();\n}\nreturn JSON.stringify(obj, null, 2);',
  },
]

const STORAGE_KEY = 'editormm-user-scripts-v3'

export function loadUserScripts(): UserScript[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return BUILTIN_USER_SCRIPTS
    const arr = JSON.parse(raw)
    if (Array.isArray(arr) && arr.length > 0) return arr as UserScript[]
  } catch {
    // ignore
  }
  return BUILTIN_USER_SCRIPTS
}

export function saveUserScripts(scripts: UserScript[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scripts))
  } catch {
    // ignore
  }
}

export function executeUserScript(
  code: string,
  text: string,
  ctx: { filename: string; language: string }
): { output?: string; error?: string } {
  try {
    const fn = new Function('text', 'ctx', `"use strict";\n${code}`) as (
      t: string,
      c: { filename: string; language: string }
    ) => unknown
    const result = fn(text, ctx)
    if (typeof result !== 'string') {
      return { output: result === undefined ? text : String(result) }
    }
    return { output: result }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}
