import React, { useState } from 'react'
import { FolderOpen, Globe, Save, Server, X } from 'lucide-react'
import { sshListDir, sshReadFile, sshTailFile, sshWriteFile } from '../lib/tauri'

interface RemoteSshModalProps {
  open: boolean
  locale: 'zh' | 'en'
  currentContent: string
  onOpenRemoteTab: (target: string, port: number, remotePath: string, content: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

const LAST_KEY = 'editormm-ssh-last-v4'

export const RemoteSshModal = React.memo(function RemoteSshModal({
  open,
  locale,
  currentContent,
  onOpenRemoteTab,
  onNotify,
  onClose,
}: RemoteSshModalProps) {
  const zh = locale === 'zh'
  const [target, setTarget] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(LAST_KEY) || '{}').target || ''
    } catch {
      return ''
    }
  })
  const [port, setPort] = useState<number>(() => {
    try {
      return Number(JSON.parse(localStorage.getItem(LAST_KEY) || '{}').port) || 22
    } catch {
      return 22
    }
  })
  const [remotePath, setRemotePath] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(LAST_KEY) || '{}').remotePath || '/etc/nginx/nginx.conf'
    } catch {
      return '/etc/nginx/nginx.conf'
    }
  })
  const [entries, setEntries] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const saveLast = (t: string, p: number, rp: string) => {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ target: t, port: p, remotePath: rp }))
    } catch {
      // ignore
    }
  }

  const handleList = async () => {
    if (!target.trim()) return
    setBusy(true)
    setError('')
    saveLast(target.trim(), port, remotePath.trim())
    try {
      const dir = remotePath.trim().endsWith('/') ? remotePath.trim() : remotePath.trim().replace(/\/[^/]+$/, '') || '/'
      const list = await sshListDir(target.trim(), dir, port)
      setEntries(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const handleOpen = async (pathToRead?: string) => {
    const p = (pathToRead ?? remotePath).trim()
    if (!target.trim() || !p) return
    setBusy(true)
    setError('')
    saveLast(target.trim(), port, p)
    try {
      const text = await sshReadFile(target.trim(), p, port)
      onOpenRemoteTab(target.trim(), port, p, text)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const handleTail = async () => {
    const p = remotePath.trim()
    if (!target.trim() || !p) return
    setBusy(true)
    setError('')
    saveLast(target.trim(), port, p)
    try {
      const text = await sshTailFile(target.trim(), p, 200, port)
      onOpenRemoteTab(target.trim(), port, `${p} (tail -200)`, text)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

    const handlePushCurrent = async () => {
    const p = remotePath.trim()
    if (!target.trim() || !p) return
    setBusy(true)
    setError('')
    saveLast(target.trim(), port, p)
    try {
      await sshWriteFile(target.trim(), p, currentContent, port)
      onNotify(zh ? `已将当前标签写回远程：${target}:${p}` : `Saved to ${target}:${p}`)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card glass-float log-modal"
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
            <Server size={15} />
            <span>{zh ? 'SSH 远程文件直编（使用本机密钥 / ~/.ssh/config）' : 'Remote SSH File Editor'}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="log-controls-row">
          <input
            className="modal-input"
            style={{ flex: 2 }}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={zh ? '主机（如 root@10.0.0.1 或 SSH 别名）' : 'user@host or SSH alias'}
          />
          <input
            type="number"
            className="modal-input"
            style={{ width: 78 }}
            value={port}
            onChange={(e) => setPort(Number(e.target.value) || 22)}
            placeholder="22"
          />
        </div>

        <div className="log-controls-row">
          <input
            className="modal-input"
            style={{ flex: 1, fontFamily: 'var(--font-mono, monospace)' }}
            value={remotePath}
            onChange={(e) => setRemotePath(e.target.value)}
            placeholder="/etc/nginx/nginx.conf"
          />
          <button type="button" className="lg-act-btn" disabled={busy || !target.trim()} onClick={() => void handleList()}>
            <FolderOpen size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            {zh ? '列目录' : 'List Dir'}
          </button>
        </div>

        {error && <div className="log-err-bar">{error}</div>}

        {entries.length > 0 && (
          <div className="clip-list" style={{ maxHeight: '30vh' }}>
            {entries.map((entry) => {
              const baseDir = remotePath.trim().endsWith('/')
                ? remotePath.trim()
                : (remotePath.trim().replace(/\/[^/]+$/, '') || '') + '/'
              const full = `${baseDir}${entry}`.replace(/\/+/g, '/')
              return (
                <div
                  key={entry}
                  className="clip-item"
                  style={{ padding: '5px 10px' }}
                  onClick={() => {
                    setRemotePath(full)
                    if (!entry.endsWith('/')) void handleOpen(full)
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12.5 }}>{entry}</span>
                </div>
              )
            })}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="lg-act-btn" disabled={busy || !target.trim() || !remotePath.trim()} onClick={() => void handleTail()}>
            {zh ? 'Tail 末尾 200 行' : 'Tail Last 200'}
          </button>
          <button type="button" className="lg-act-btn" disabled={busy || !target.trim() || !remotePath.trim()} onClick={() => void handlePushCurrent()}>
            <Save size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '将当前内容写回远程' : 'Write Current to Remote'}
          </button>
          <button type="button" className="lg-act-btn primary" disabled={busy || !target.trim() || !remotePath.trim()} onClick={() => void handleOpen()}>
            <Globe size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {busy ? (zh ? '连接中…' : 'Connecting…') : (zh ? '拉取并打开' : 'Open Remote File')}
          </button>
        </div>
      </div>
    </div>
  )
})
