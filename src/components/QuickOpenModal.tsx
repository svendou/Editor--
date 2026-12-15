import { useEffect, useMemo, useRef, useState } from 'react'
import { FileText, Hash, Search } from 'lucide-react'

export interface QuickItem {
  id: string
  title: string
  subtitle?: string
  badge?: string
  run: () => void
}

interface QuickOpenModalProps {
  open: boolean
  mode: 'files' | 'symbols'
  items: QuickItem[]
  locale: 'zh' | 'en'
  onClose: () => void
}

function fuzzyScore(text: string, query: string): number {
  if (!query) return 1
  const t = text.toLowerCase()
  const q = query.toLowerCase().trim()
  if (t === q) return 100
  if (t.startsWith(q)) return 80
  if (t.includes(q)) return 50
  let qi = 0
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi += 1
  }
  return qi === q.length ? 20 : 0
}

export function QuickOpenModal({ open, mode, items, locale, onClose }: QuickOpenModalProps) {
  const zh = locale === 'zh'
  const [query, setQuery] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    if (!query.trim()) return items.slice(0, 80)
    return items
      .map((item) => ({
        item,
        score: fuzzyScore(`${item.title} ${item.subtitle ?? ''} ${item.badge ?? ''}`, query),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 80)
      .map((x) => x.item)
  }, [items, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setIdx(0)
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open, mode])

  useEffect(() => {
    setIdx(0)
  }, [query])

  if (!open) return null

  const runSelected = (item?: QuickItem) => {
    if (!item) return
    onClose()
    item.run()
  }

  const placeholder =
    mode === 'files'
      ? zh
        ? '快捷打开文件（输入文件名模糊搜索）…'
        : 'Quick Open file by name…'
      : zh
        ? '跳转到符号 / 标题 / 函数…'
        : 'Go to Symbol / Heading / Function…'

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div className="palette-card glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          {mode === 'files' ? (
            <Search size={14} className="palette-ic" />
          ) : (
            <Hash size={14} className="palette-ic" />
          )}
          <input
            ref={inputRef}
            placeholder={placeholder}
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
                runSelected(filtered[idx])
              } else if (e.key === 'Escape') {
                e.preventDefault()
                onClose()
              }
            }}
          />
        </div>
        <div className="palette-list">
          {filtered.length === 0 ? (
            <div className="palette-empty">
              {mode === 'files'
                ? zh
                  ? '暂无匹配文件（可先通过「文件 → 打开文件夹」加载工作区）'
                  : 'No matching files (open a workspace folder first)'
                : zh
                  ? '当前文档未检测到可跳转符号'
                  : 'No symbols found in current document'}
            </div>
          ) : (
            filtered.map((item, i) => (
              <button
                key={item.id}
                className={'palette-item ' + (i === idx ? 'active' : '')}
                onMouseEnter={() => setIdx(i)}
                onClick={() => runSelected(item)}
              >
                <span className="palette-left">
                  {mode === 'files' ? (
                    <FileText size={13} className="palette-ic" />
                  ) : (
                    item.badge && <em className="palette-cat">{item.badge}</em>
                  )}
                  <span className="quick-title">{item.title}</span>
                  {item.subtitle && <span className="quick-sub">{item.subtitle}</span>}
                </span>
                {mode === 'files' && item.badge && <kbd>{item.badge}</kbd>}
              </button>
            ))
          )}
        </div>
        <div className="lg-palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> {zh ? '选择' : 'Navigate'}</span>
          <span><kbd>↵</kbd> {zh ? '跳转' : 'Open'}</span>
          <span><kbd>Esc</kbd> {zh ? '关闭' : 'Close'}</span>
          <span className="lg-palette-count">{filtered.length}</span>
        </div>
      </div>
    </div>
  )
}
