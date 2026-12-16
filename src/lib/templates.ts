export interface FileTemplate {
  id: string
  labelZh: string
  labelEn: string
  fileName: string
  language: string
  content: string
}

export const FILE_TEMPLATES: FileTemplate[] = [
  {
    id: 'json',
    labelZh: 'JSON 配置',
    labelEn: 'JSON Config',
    fileName: 'config.json',
    language: 'JSON',
    content: '{\n  "name": "app",\n  "version": "1.0.0",\n  "enabled": true\n}\n',
  },
  {
    id: 'yaml',
    labelZh: 'YAML 配置',
    labelEn: 'YAML Config',
    fileName: 'config.yaml',
    language: 'YAML',
    content: 'service:\n  name: demo\n  port: 8080\n  replicas: 2\n',
  },
  {
    id: 'markdown',
    labelZh: 'Markdown 文档',
    labelEn: 'Markdown Note',
    fileName: 'notes.md',
    language: 'Markdown',
    content: '# Title\n\n## Overview\n\n- [ ] Task 1\n- [ ] Task 2\n',
  },
  {
    id: 'python',
    labelZh: 'Python 脚本',
    labelEn: 'Python Script',
    fileName: 'script.py',
    language: 'Python',
    content: '#!/usr/bin/env python3\n\ndef main() -> None:\n    print("Hello from Editor--")\n\n\nif __name__ == "__main__":\n    main()\n',
  },
  {
    id: 'shell',
    labelZh: 'Shell 脚本',
    labelEn: 'Shell Script',
    fileName: 'run.sh',
    language: 'Shell',
    content: '#!/usr/bin/env bash\nset -euo pipefail\n\necho "Ready"\n',
  },
  {
    id: 'sql',
    labelZh: 'SQL 查询',
    labelEn: 'SQL Query',
    fileName: 'query.sql',
    language: 'SQL',
    content: 'SELECT id, name, created_at\nFROM users\nWHERE active = 1\nORDER BY created_at DESC\nLIMIT 50;\n',
  },
  {
    id: 'html',
    labelZh: 'HTML5 页面',
    labelEn: 'HTML5 Page',
    fileName: 'index.html',
    language: 'HTML',
    content: '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n  <meta charset="UTF-8" />\n  <title>Document</title>\n</head>\n<body>\n  <h1>Hello</h1>\n</body>\n</html>\n',
  },
]

export interface RegexPreset {
  id: string
  labelZh: string
  labelEn: string
  pattern: string
  flags: string
  highlights?: string
}

export const REGEX_PRESETS: RegexPreset[] = [
  { id: 'err', labelZh: '错误/异常', labelEn: 'Errors', pattern: 'ERROR|FATAL|Exception|Traceback|Timeout', flags: 'gi', highlights: 'ERROR, FATAL, Exception, Timeout' },
  { id: 'http5xx', labelZh: 'HTTP 5xx', labelEn: 'HTTP 5xx', pattern: '\\b5\\d{2}\\b', flags: 'g', highlights: '500, 502, 503, 504' },
  { id: 'ipv4', labelZh: 'IPv4 地址', labelEn: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: 'g' },
  { id: 'url', labelZh: 'HTTP 链接', labelEn: 'URLs', pattern: 'https?://[^\\s"\'<>]+', flags: 'gi' },
  { id: 'email', labelZh: '邮箱地址', labelEn: 'Emails', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', flags: 'gi' },
  { id: 'iso', labelZh: 'ISO 时间戳', labelEn: 'ISO Time', pattern: '\\d{4}-\\d{2}-\\d{2}[T ]\\d{2}:\\d{2}:\\d{2}', flags: 'g' },
  { id: 'uuid', labelZh: 'UUID', labelEn: 'UUID', pattern: '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', flags: 'gi' },
]
