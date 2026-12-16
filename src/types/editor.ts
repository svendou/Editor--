export const SUPPORTED_ENCODINGS = [
  'UTF-8',
  'UTF-8 BOM',
  'GBK',
  'GB18030',
  'Big5',
  'Shift_JIS',
  'UTF-16LE',
  'UTF-16BE',
  'Windows-1252',
] as const

export type MdViewMode = 'edit' | 'split' | 'preview'
export type MenuKey = 'file' | 'edit' | 'view' | 'help' | null

export interface Tab {
  id: string
  name: string
  path?: string
  content: string
  dirty: boolean
  language: string
  languageManual?: boolean
  encoding: string
  lineEnding: 'LF' | 'CRLF' | 'CR'
  mtime?: number
  externalChanged?: boolean
  largeFile?: boolean
  pinned?: boolean
  readOnly?: boolean
  chunked?: boolean
  totalBytes?: number
}

export function makeEmptyTab(index: number, prefix: string): Tab {
  return {
    id: crypto.randomUUID(),
    name: `${prefix}-${index}`,
    content: '',
    dirty: false,
    language: 'Plain Text',
    languageManual: false,
    encoding: 'UTF-8',
    lineEnding: 'LF',
  }
}
