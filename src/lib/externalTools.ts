export interface ExternalTool {
  id: string
  name: string
  command: string
}

export const BUILTIN_EXTERNAL_TOOLS: ExternalTool[] = [
  { id: 'et-git-log', name: 'Git 最近 10 条提交', command: 'git log -n 10 --oneline' },
  { id: 'et-git-diff', name: 'Git 当前文件差异', command: 'git diff -- "{{file}}"' },
  { id: 'et-wc', name: '统计当前文件行数/字节', command: 'wc -l -w -c "{{file}}"' },
  { id: 'et-py-check', name: 'Python 语法检查', command: 'python3 -m py_compile "{{file}}"' },
  { id: 'et-node-check', name: 'Node 语法检查', command: 'node --check "{{file}}"' },
]

const STORAGE_KEY = 'editormm-external-tools-v3'

export function loadExternalTools(): ExternalTool[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return BUILTIN_EXTERNAL_TOOLS
    const arr = JSON.parse(raw)
    if (Array.isArray(arr) && arr.length > 0) return arr as ExternalTool[]
  } catch {
    // ignore
  }
  return BUILTIN_EXTERNAL_TOOLS
}

export function saveExternalTools(list: ExternalTool[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

export function expandToolCommand(
  template: string,
  vars: { file?: string; dir?: string; name?: string }
): string {
  return template
    .replace(/\{\{file\}\}/g, vars.file ?? '')
    .replace(/\{\{dir\}\}/g, vars.dir ?? '')
    .replace(/\{\{name\}\}/g, vars.name ?? '')
}
