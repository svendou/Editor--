import React, { useEffect, useRef, useState } from 'react'
import { FolderKanban, Play, Plus, Trash2, X } from 'lucide-react'

export interface SavedSessionTab {
  name: string
  path?: string
  content?: string
  language: string
  encoding: string
  lineEnding: 'LF' | 'CRLF' | 'CR'
}

export interface WorkspaceSession {
  id: string
  name: string
  savedAt: number
  tabs: SavedSessionTab[]
}

const STORAGE_KEY = 'editormm-sessions-v1'

export function loadSessions(): WorkspaceSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export function persistSessions(list: WorkspaceSession[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 30)))
  } catch {
    // ignore storage quota errors
  }
}

interface SessionsModalProps {
  open: boolean
  locale: 'zh' | 'en'
  currentTabCount: number
  onSaveSession: (name: string) => void
  onRestoreSession: (session: WorkspaceSession) => void
  onClose: () => void
  sessions: WorkspaceSession[]
  onDeleteSession: (id: string) => void
}

export const SessionsModal = React.memo(function SessionsModal({
  open,
  locale,
  currentTabCount,
  onSaveSession,
  onRestoreSession,
  onClose,
  sessions,
  onDeleteSession,
}: SessionsModalProps) {
  const zh = locale === 'zh'
  const [name, setName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setName('')
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  if (!open) return null

  const submitSave = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    onSaveSession(trimmed)
    setName('')
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card glass-float clip-modal"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          }
        }}
      >
        <div className="modal-head-row">
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <FolderKanban size={15} />
            <span>{zh ? '工作区标签快照' : 'Workspace Sessions'}</span>
            <span className="clip-count-pill">{sessions.length}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="log-controls-row">
          <input
            ref={inputRef}
            className="modal-input"
            style={{ flex: 1 }}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submitSave()
              }
            }}
            placeholder={
              zh
                ? `为当前 ${currentTabCount} 个标签命名快照（如：线上排查、文档编写）…`
                : `Name snapshot for current ${currentTabCount} tab(s)…`
            }
          />
          <button type="button" className="lg-act-btn primary" disabled={!name.trim()} onClick={submitSave}>
            <Plus size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            {zh ? '保存快照' : 'Save'}
          </button>
        </div>

        <div className="clip-list">
          {sessions.length === 0 ? (
            <div className="clip-empty">
              {zh
                ? '暂无工作区快照。保存后可一键切换整组打开的标签。'
                : 'No saved workspace sessions yet.'}
            </div>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="clip-item" onClick={() => { onRestoreSession(s); onClose() }}>
                <div className="clip-item-body">
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{s.name}</div>
                  <div className="clip-meta">
                    <span>{s.tabs.length} {zh ? '个标签' : 'tabs'}</span>
                    <span>·</span>
                    <span>{new Date(s.savedAt).toLocaleString()}</span>
                  </div>
                  <div className="clip-meta" style={{ marginTop: 3 }}>
                    {s.tabs.slice(0, 4).map((tb) => tb.name).join(' · ')}
                    {s.tabs.length > 4 ? ` …` : ''}
                  </div>
                </div>
                <div className="clip-item-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="mini-btn"
                    title={zh ? '恢复此工作区' : 'Restore session'}
                    onClick={() => { onRestoreSession(s); onClose() }}
                  >
                    <Play size={12} />
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    title={zh ? '删除快照' : 'Delete session'}
                    onClick={() => onDeleteSession(s.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
})
