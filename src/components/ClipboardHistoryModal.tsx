import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardList, Pin, Trash2, X } from 'lucide-react'
import type { ClipItem } from '../hooks/useClipboardHistory'

interface ClipboardHistoryModalProps {
  open: boolean
  locale: 'zh' | 'en'
  items: ClipItem[]
  onInsert: (text: string) => void
  onTogglePin: (id: string) => void
  onRemove: (id: string) => void
  onClearUnpinned: () => void
  onClose: () => void
}

export const ClipboardHistoryModal = React.memo(function ClipboardHistoryModal({
  open,
  locale,
  items,
  onInsert,
  onTogglePin,
  onRemove,
  onClearUnpinned,
  onClose,
}: ClipboardHistoryModalProps) {
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((it) => it.text.toLowerCase().includes(q))
  }, [items, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIdx(0)
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  useEffect(() => {
    if (activeIdx >= filtered.length) {
      setActiveIdx(Math.max(0, filtered.length - 1))
    }
  }, [activeIdx, filtered.length])

  if (!open) return null

  const zh = locale === 'zh'

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card glass-float clip-modal"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          } else if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActiveIdx((i) => Math.min(filtered.length - 1, i + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActiveIdx((i) => Math.max(0, i - 1))
          } else if (e.key === 'Enter' && filtered[activeIdx]) {
            e.preventDefault()
            onInsert(filtered[activeIdx].text)
            onClose()
          }
        }}
      >
        <div className="modal-head-row">
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <ClipboardList size={15} />
            <span>{zh ? '剪贴板历史' : 'Clipboard History'}</span>
            <span className="clip-count-pill">{items.length}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {items.some((i) => !i.pinned) && (
              <button type="button" className="mini-action" onClick={onClearUnpinned}>
                {zh ? '清空未置顶' : 'Clear Unpinned'}
              </button>
            )}
            <button type="button" className="mini-btn" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        <input
          ref={inputRef}
          className="modal-input"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActiveIdx(0)
          }}
          placeholder={zh ? '搜索历史复制内容… (Enter 插入，Esc 关闭)' : 'Filter clipboard history… (Enter to insert)'}
        />

        <div className="clip-list">
          {filtered.length === 0 ? (
            <div className="clip-empty">
              {items.length === 0
                ? zh
                  ? '暂无复制记录，在编辑器内复制或剪切文本后会自动收录。'
                  : 'No clipboard history yet. Copy or cut text in the editor to capture it.'
                : zh
                  ? '无匹配记录'
                  : 'No matching entries'}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const preview = item.text.length > 220 ? item.text.slice(0, 220) + '…' : item.text
              const timeStr = new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              return (
                <div
                  key={item.id}
                  className={'clip-item' + (idx === activeIdx ? ' active' : '') + (item.pinned ? ' pinned' : '')}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    onInsert(item.text)
                    onClose()
                  }}
                >
                  <div className="clip-item-body">
                    <pre className="clip-preview">{preview}</pre>
                    <div className="clip-meta">
                      <span>{item.lines} {zh ? '行' : 'lines'}</span>
                      <span>·</span>
                      <span>{item.text.length} {zh ? '字符' : 'chars'}</span>
                      <span>·</span>
                      <span>{timeStr}</span>
                    </div>
                  </div>
                  <div className="clip-item-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={'mini-btn' + (item.pinned ? ' active' : '')}
                      title={item.pinned ? (zh ? '取消置顶' : 'Unpin') : (zh ? '置顶' : 'Pin')}
                      onClick={() => onTogglePin(item.id)}
                    >
                      <Pin size={12} />
                    </button>
                    <button
                      type="button"
                      className="mini-btn"
                      title={zh ? '删除' : 'Delete'}
                      onClick={() => onRemove(item.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
})
