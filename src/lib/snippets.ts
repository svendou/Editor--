export interface SnippetItem {
  id: string
  name: string
  trigger: string
  body: string
  builtin?: boolean
}

export const BUILTIN_SNIPPETS: SnippetItem[] = [
  {
    id: 'sn-pymain',
    name: 'Python Main Entry',
    trigger: 'pymain',
    body: 'def main() -> None:\n    print("Hello from {{filename}}")\n\nif __name__ == "__main__":\n    main()\n',
    builtin: true,
  },
  {
    id: 'sn-mdtbl',
    name: 'Markdown 3-Col Table',
    trigger: 'mdtable',
    body: '| 列 1 | 列 2 | 列 3 |\n| :--- | :--- | :--- |\n| 内容 | 内容 | 内容 |\n',
    builtin: true,
  },
  {
    id: 'sn-alert',
    name: 'GitHub Callout Note',
    trigger: 'note',
    body: '> [!NOTE]\n> {{date}} — 在这里写重点说明\n',
    builtin: true,
  },
  {
    id: 'sn-sql',
    name: 'SQL Query Template',
    trigger: 'sqlsel',
    body: 'SELECT id, name, created_at\nFROM table_name\nWHERE status = 1\nORDER BY created_at DESC\nLIMIT 50;\n',
    builtin: true,
  },
  {
    id: 'sn-bash',
    name: 'Bash Strict Header',
    trigger: 'bash',
    body: '#!/usr/bin/env bash\nset -euo pipefail\n\n# Created: {{datetime}}\n',
    builtin: true,
  },
  {
    id: 'sn-html',
    name: 'HTML5 Boilerplate',
    trigger: 'html5',
    body: '<!doctype html>\n<html lang="zh-CN">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>{{filename}}</title>\n</head>\n<body>\n  \n</body>\n</html>\n',
    builtin: true,
  },
]

function p2(n: number): string {
  return String(n).padStart(2, '0')
}

export function expandSnippetTemplate(
  body: string,
  ctx: { filename: string; now?: Date; uuid?: string }
): string {
  const d = ctx.now ?? new Date()
  const dateStr = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
  const dtStr = `${dateStr} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
  const idStr = ctx.uuid ?? (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : '00000000-0000-4000-8000-000000000000')
  return body
    .replace(/\{\{date\}\}/g, dateStr)
    .replace(/\{\{datetime\}\}/g, dtStr)
    .replace(/\{\{filename\}\}/g, ctx.filename)
    .replace(/\{\{uuid\}\}/g, idStr)
}
