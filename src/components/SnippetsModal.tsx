import { useMemo, useState } from 'react'
import { Plus, Search, Trash2, X } from 'lucide-react'
import { BUILTIN_SNIPPETS, expandSnippetTemplate, type SnippetItem } from '../lib/snippets'

const STORAGE_KEY = 'editormm-snippets-v1'

interface SnippetsModalProps {
  open: boolean
  locale: 'zh' | 'en'
  filename: string
  onClose: () => void
  onInsert: (text: string) => void
}

export function SnippetsModal({ open, locale, filename, onClose, onInsert }: SnippetsModalProps) {
  const zh = locale === 'zh'
  const [items, setItems] = useState<SnippetItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed as SnippetItem[]
      }
    } catch {
      // ignore
    }
    return BUILTIN_SNIPPETS
  })
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [newTrigger, setNewTrigger] = useState('')
  const [newBody, setNewBody] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (it) => it.name.toLowerCase().includes(q) || it.trigger.toLowerCase().includes(q)
    )
  }, [items, query])

  if (!open) return null

  const persist = (next: SnippetItem[]) => {
    setItems(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const handleSaveNew = () => {
    if (!newName.trim() || !newBody.trim()) return
    const next: SnippetItem[] = [
      {
        id: crypto.randomUUID(),
        name: newName.trim(),
        trigger: newTrigger.trim() || newName.trim().toLowerCase().slice(0, 12),
        body: newBody,
      },
      ...items,
    ]
    persist(next)
    setAdding(false)
    setNewName('')
    setNewTrigger('')
    setNewBody('')
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card macro-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <div className="modal-title">{zh ? '代码片段库 (Snippets)' : 'Snippets Library'}</div>
          <div className="diff-actions">
            <button type="button" className="lg-act-btn" onClick={() => setAdding((v) => !v)}>
              <Plus size={12} /> {zh ? '新建片段' : 'New'}
            </button>
            <button type="button" className="mini-btn" onClick={onClose}><X size={14} /></button>
          </div>
        </div>

        {adding && (
          <div className="snippet-form">
            <div className="lt-pair">
              <div className="lg-input-shell" style={{ flex: 1, height: 28 }}>
                <input
                  placeholder={zh ? '片段名称…' : 'Snippet name…'}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="lg-input-shell" style={{ width: 120, height: 28 }}>
                <input
                  placeholder={zh ? '简写标签…' : 'Trigger…'}
                  value={newTrigger}
                  onChange={(e) => setNewTrigger(e.target.value)}
                />
              </div>
            </div>
            <textarea
              className="snippet-textarea"
              rows={4}
              placeholder={zh ? '支持动态变量：{{date}} {{datetime}} {{filename}} {{uuid}}' : 'Variables: {{date}} {{datetime}} {{filename}} {{uuid}}'}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
            />
            <div className="modal-actions">
              <button type="button" className="lg-act-btn" onClick={() => setAdding(false)}>
                {zh ? '取消' : 'Cancel'}
              </button>
              <button type="button" className="lg-act-btn primary" onClick={handleSaveNew}>
                {zh ? '保存片段' : 'Save Snippet'}
              </button>
            </div>
          </div>
        )}

        <div className="lg-input-shell">
          <Search size={13} className="lg-input-ic" />
          <input
            placeholder={zh ? '搜索片段名称或简写…' : 'Search snippets…'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="macro-steps-list" style={{ maxHeight: 260 }}>
          {filtered.map((it) => (
            <div key={it.id} className="macro-step-row">
              <em className="outline-badge">{it.trigger}</em>
              <span className="macro-step-name">{it.name}</span>
              <button
                type="button"
                className="lg-act-btn primary"
                onClick={() => {
                  onInsert(expandSnippetTemplate(it.body, { filename }))
                  onClose()
                }}
              >
                {zh ? '插入' : 'Insert'}
              </button>
              {!it.builtin && (
                <button
                  type="button"
                  className="lg-inline-btn"
                  onClick={() => persist(items.filter((x) => x.id !== it.id))}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
