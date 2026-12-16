import { useEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'

export interface PaletteCommand {
  id: string
  label: string
  category: string
  shortcut?: string
  run: () => void
}

interface CommandPaletteProps {
  open: boolean
  commands: PaletteCommand[]
  locale: 'zh' | 'en'
  onClose: () => void
}

function fuzzyMatch(text: string, query: string): boolean {
  if (!query) return true
  const t = text.toLowerCase()
  const q = query.toLowerCase().trim()
  if (t.includes(q)) return true
  let qi = 0
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi += 1
  }
  return qi === q.length
}

export function CommandPalette({ open, commands, locale, onClose }: CommandPaletteProps) {
  const zh = locale === 'zh'
  const [query, setQuery] = useState('')
  const [idx, setIdx] = useState(0)
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('editormm-recent-cmds')
      const arr = raw ? JSON.parse(raw) : []
      return Array.isArray(arr) ? arr.slice(0, 6) : []
    } catch {
      return []
    }
  })
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const matched = commands.filter((c) => fuzzyMatch(`${c.category} ${c.label}`, query))
    if (query.trim()) return matched
    const rank = new Map(recentIds.map((id, i) => [id, i]))
    return [...matched].sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : 999
      const rb = rank.has(b.id) ? rank.get(b.id)! : 999
      return ra - rb
    })
  }, [commands, query, recentIds])

  useEffect(() => {
    if (open) {
      setQuery('')
      setIdx(0)
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  useEffect(() => {
    setIdx(0)
  }, [query])

  if (!open) return null

  const execute = (cmd?: PaletteCommand) => {
    if (!cmd) return
    const nextRecent = [cmd.id, ...recentIds.filter((id) => id !== cmd.id)].slice(0, 6)
    setRecentIds(nextRecent)
    try {
      localStorage.setItem('editormm-recent-cmds', JSON.stringify(nextRecent))
    } catch {
      // ignore
    }
    onClose()
    cmd.run()
  }

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div className="palette-card glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          <Search size={14} className="palette-ic" />
          <input
            ref={inputRef}
            placeholder={zh ? '输入命令关键词搜索…' : 'Type a command to search…'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                execute(filtered[idx])
              } else if (e.key === 'Escape') {
                e.preventDefault()
                onClose()
              }
            }}
          />
        </div>
        <div className="palette-list">
          {filtered.length === 0 ? (
            <div className="palette-empty">{zh ? '未找到匹配命令' : 'No matching commands'}</div>
          ) : (
            filtered.map((cmd, i) => (
              <button
                key={cmd.id}
                className={'palette-item ' + (i === idx ? 'active' : '')}
                onMouseEnter={() => setIdx(i)}
                onClick={() => execute(cmd)}
              >
                <span className="palette-left">
                  <em className="palette-cat">{cmd.category}</em>
                  <span>{cmd.label}</span>
                </span>
                {cmd.shortcut && <kbd>{cmd.shortcut}</kbd>}
              </button>
            ))
          )}
        </div>
        <div className="lg-palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> {zh ? '选择' : 'Navigate'}</span>
          <span><kbd>↵</kbd> {zh ? '执行' : 'Run'}</span>
          <span><kbd>Esc</kbd> {zh ? '关闭' : 'Close'}</span>
          <span className="lg-palette-count">{filtered.length}</span>
        </div>
      </div>
    </div>
  )
}
