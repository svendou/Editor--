import type { Extension } from '@codemirror/state'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import { rust } from '@codemirror/lang-rust'
import {
  cppLanguage,
  goLanguage,
  javaLanguage,
  logLanguage,
  shellLanguage,
  sqlLanguage,
  swiftLanguage,
  tomlLanguage,
  yamlLanguage,
} from './streamLanguages'

export const SUPPORTED_LANGUAGES = [
  'Plain Text',
  'YAML',
  'JSON',
  'Markdown',
  'Shell',
  'TOML / INI',
  'TypeScript',
  'JavaScript',
  'Python',
  'Rust',
  'Go',
  'Java',
  'C / C++',
  'Swift',
  'HTML',
  'XML',
  'CSS',
  'SQL',
  'Log',
] as const

const EXACT_FILENAMES: Record<string, string> = {
  dockerfile: 'Shell',
  makefile: 'Shell',
  '.bashrc': 'Shell',
  '.zshrc': 'Shell',
  '.profile': 'Shell',
  '.env': 'Shell',
  '.env.local': 'Shell',
  '.env.production': 'Shell',
  'cargo.toml': 'TOML / INI',
  'pyproject.toml': 'TOML / INI',
  'package.json': 'JSON',
  'tsconfig.json': 'JSON',
  readme: 'Markdown',
  'readme.md': 'Markdown',
  '.gitignore': 'Shell',
  '.dockerignore': 'Shell',
  '.editorconfig': 'TOML / INI',
  'nginx.conf': 'TOML / INI',
  'cmakelists.txt': 'Shell',
  'jenkinsfile': 'Java',
  'go.mod': 'Go',
}

const EXTENSION_MAP: Record<string, string> = {
  ts: 'TypeScript',
  tsx: 'TypeScript',
  mts: 'TypeScript',
  cts: 'TypeScript',
  js: 'JavaScript',
  jsx: 'JavaScript',
  mjs: 'JavaScript',
  cjs: 'JavaScript',
  py: 'Python',
  pyw: 'Python',
  pyi: 'Python',
  rs: 'Rust',
  go: 'Go',
  java: 'Java',
  c: 'C / C++',
  h: 'C / C++',
  cpp: 'C / C++',
  cc: 'C / C++',
  cxx: 'C / C++',
  hpp: 'C / C++',
  swift: 'Swift',
  json: 'JSON',
  jsonc: 'JSON',
  md: 'Markdown',
  markdown: 'Markdown',
  mdx: 'Markdown',
  css: 'CSS',
  scss: 'CSS',
  less: 'CSS',
  html: 'HTML',
  htm: 'HTML',
  vue: 'HTML',
  svelte: 'HTML',
  xml: 'XML',
  svg: 'XML',
  plist: 'XML',
  yaml: 'YAML',
  yml: 'YAML',
  sh: 'Shell',
  bash: 'Shell',
  zsh: 'Shell',
  fish: 'Shell',
  env: 'Shell',
  sql: 'SQL',
  toml: 'TOML / INI',
  ini: 'TOML / INI',
  conf: 'TOML / INI',
  cfg: 'TOML / INI',
  properties: 'TOML / INI',
  tf: 'TOML / INI',
  tfvars: 'TOML / INI',
  hcl: 'TOML / INI',
  service: 'TOML / INI',
  timer: 'TOML / INI',
  kt: 'Java',
  kts: 'Java',
  gradle: 'Java',
  scala: 'Java',
  cs: 'C / C++',
  proto: 'C / C++',
  ps1: 'Shell',
  psm1: 'Shell',
  bat: 'Shell',
  cmd: 'Shell',
  mk: 'Shell',
  jsonl: 'JSON',
  ndjson: 'JSON',
  geojson: 'JSON',
  har: 'JSON',
  xhtml: 'XML',
  csproj: 'XML',
  xsd: 'XML',
  xsl: 'XML',
  log: 'Log',
  out: 'Log',
}

export function detectLanguage(name: string, content: string): string {
  const baseName = name.split(/[\\/]/).pop()?.toLowerCase() ?? ''

  if (EXACT_FILENAMES[baseName]) {
    return EXACT_FILENAMES[baseName]
  }
  if (baseName.startsWith('.env.')) {
    return 'Shell'
  }

  const dotIdx = baseName.lastIndexOf('.')
  if (dotIdx > 0 && dotIdx < baseName.length - 1) {
    const ext = baseName.slice(dotIdx + 1)
    if (EXTENSION_MAP[ext]) {
      return EXTENSION_MAP[ext]
    }
  }

  const sample = content.slice(0, 4096)
  const trimmed = sample.trim()
  if (!trimmed) {
    return 'Plain Text'
  }

  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? ''
  if (/^#!.*\bpython[23]?\b/i.test(firstLine)) return 'Python'
  if (/^#!.*\b(bash|sh|zsh|fish)\b/i.test(firstLine)) return 'Shell'
  if (/^#!.*\b(node|deno|bun)\b/i.test(firstLine)) return 'JavaScript'
  if (/^<!doctype\s+html/i.test(firstLine)) return 'HTML'
  if (/^<\?xml\b/i.test(firstLine)) return 'XML'

  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      JSON.parse(trimmed)
      return 'JSON'
    } catch {
      // Continue heuristic scoring
    }
  }

  if (/<(html|head|body|div|span|section|main|script|style)\b[^>]*>/i.test(sample)) {
    return 'HTML'
  }
  if (/^<[a-zA-Z_][\w:.-]*(\s+[^>]*)?>[\s\S]*<\/[a-zA-Z_][\w:.-]*>$/.test(trimmed)) {
    return 'XML'
  }

  const scores: Record<string, number> = {
    Rust: 0,
    Python: 0,
    TypeScript: 0,
    JavaScript: 0,
    Go: 0,
    Java: 0,
    'C / C++': 0,
    Swift: 0,
    CSS: 0,
    Markdown: 0,
    SQL: 0,
    YAML: 0,
    Shell: 0,
    'TOML / INI': 0,
  }

  if (/\bfn\s+\w+\s*\(/.test(sample)) scores.Rust += 4
  if (/\b(let\s+mut|impl\s+\w+|pub\s+(fn|struct|enum)|use\s+\w+::|println!)/.test(sample)) scores.Rust += 3

  if (/^\s*def\s+\w+\s*\(.*\)\s*:/m.test(sample)) scores.Python += 4
  if (/^\s*(from\s+\w+\s+import|import\s+\w+|elif\s+.+:|if\s+__name__\s*==)/m.test(sample)) scores.Python += 3

  if (/^\s*package\s+\w+/m.test(sample) && /\bfunc\s+/.test(sample)) scores.Go += 5
  if (/\bpublic\s+class\s+\w+/.test(sample)) scores.Java += 5
  if (/^\s*#include\s+[<"]/m.test(sample)) scores['C / C++'] += 5
  if (/\b(guard\s+let|func\s+\w+.*->)/.test(sample)) scores.Swift += 4

  if (/\b(interface|type)\s+[A-Z]\w*\s*(=|\{)/.test(sample)) scores.TypeScript += 4
  if (/:\s*(string|number|boolean|unknown|void|Record<|Promise<)/.test(sample)) scores.TypeScript += 3

  if (/\b(const|let|var)\s+\w+\s*=/.test(sample)) scores.JavaScript += 2
  if (/\b(function\s+\w+|export\s+(default|const|function)|import\s+.*\s+from\s+['"]|=>\s*\{)/.test(sample)) {
    scores.JavaScript += 3
    scores.TypeScript += 1
  }

  if (/[.#]?[\w-]+\s*\{[^}]*:\s*[^;]+;[^}]*\}/s.test(sample)) scores.CSS += 4
  if (/@(media|keyframes|import|layer)\b/.test(sample)) scores.CSS += 2

  if (/^#{1,6}\s+\S+/m.test(sample)) scores.Markdown += 3
  if (/```[\w-]*\n[\s\S]*?```/.test(sample) || /^\s*[-*]\s+\[[ xX]\]/m.test(sample)) scores.Markdown += 3

  if (/\b(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|CREATE\s+TABLE|DELETE\s+FROM)\b/i.test(sample)) {
    scores.SQL += 4
  }

  if (/^[\w.-]+:\s+\S+/m.test(sample) && !/[{};]/.test(sample)) scores.YAML += 3
  if (/^\s*-\s+[\w.-]+:/m.test(sample) || /^---\s*$/m.test(sample)) scores.YAML += 2

  if (/^\[[\w.-]+\]\s*$/m.test(sample) && /^[\w.-]+\s*=\s*.+$/m.test(sample)) scores['TOML / INI'] += 4

  if (/^\s*(export\s+\w+=|echo\s+|if\s+\[\s+.*;\s*then|set\s+-[euo])/m.test(sample)) scores.Shell += 3

  let bestLang = 'Plain Text'
  let bestScore = 2
  for (const [lang, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score
      bestLang = lang
    }
  }
  return bestLang
}

export function getLanguageExtension(language: string): Extension {
  switch (language) {
    case 'TypeScript':
      return javascript({ typescript: true, jsx: true })
    case 'JavaScript':
      return javascript({ jsx: true })
    case 'Python':
      return python()
    case 'Rust':
      return rust()
    case 'JSON':
      return json()
    case 'Markdown':
      return markdown()
    case 'CSS':
      return css()
    case 'HTML':
    case 'XML':
      return html()
    case 'YAML':
      return yamlLanguage
    case 'Shell':
      return shellLanguage
    case 'TOML / INI':
      return tomlLanguage
    case 'SQL':
      return sqlLanguage
    case 'Log':
      return logLanguage
    case 'Go':
      return goLanguage
    case 'Java':
      return javaLanguage
    case 'C / C++':
      return cppLanguage
    case 'Swift':
      return swiftLanguage
    default:
      return []
  }
}
