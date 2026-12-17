import React, { useEffect, useState } from 'react'
import { FilePlus2, GitCommitHorizontal, GitCompare, X } from 'lucide-react'
import { gitFileHistory, gitShowCommit, type GitCommitEntry } from '../lib/tauri'

interface GitHistoryModalProps {
  open: boolean
  locale: 'zh' | 'en'
  filePath?: string
  fileName: string
  onDiffCommit: (title: string, commitContent: string) => void
  onOpenCommitTab: (title: string, commitContent: string) => void
  onClose: () => void
}

export const GitHistoryModal = React.memo(function GitHistoryModal({
  open,
  locale,
  filePath,
  fileName,
  onDiffCommit,
  onOpenCommitTab,
  onClose,
}: GitHistoryModalProps) {
  const zh = locale === 'zh'
  const [commits, setCommits] = useState<GitCommitEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    if (!filePath) {
      setError(zh ? '请先保存文件到 Git 仓库中' : 'Save the file inside a Git repository first')
      setCommits([])
      return
    }
    setLoading(true)
    setError('')
    void gitFileHistory(filePath, 20)
      .then((list) => setCommits(list))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false))
  }, [open, filePath, zh])

  if (!open) return null

  const loadCommit = async (entry: GitCommitEntry, mode: 'diff' | 'open') => {
    if (!filePath) return
    try {
      const text = await gitShowCommit(filePath, entry.hash)
      const label = `${fileName} @ ${entry.shortHash}`
      if (mode === 'diff') onDiffCommit(label, text)
      else onOpenCommitTab(label, text)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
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
            <GitCommitHorizontal size={15} />
            <span>{zh ? 'Git 单文件历史版本回溯' : 'Git File History'}</span>
            <span className="clip-count-pill">{fileName}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        {error && <div className="log-err-bar">{error}</div>}

        <div className="clip-list">
          {loading ? (
            <div className="clip-empty">{zh ? '正在读取 Git 提交记录…' : 'Loading Git history…'}</div>
          ) : commits.length === 0 ? (
            <div className="clip-empty">{zh ? '暂无历史提交记录' : 'No Git commits found'}</div>
          ) : (
            commits.map((c) => (
              <div key={c.hash} className="clip-item" onClick={() => void loadCommit(c, 'diff')}>
                <div className="clip-item-body">
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{c.message}</div>
                  <div className="clip-meta">
                    <code>{c.shortHash}</code>
                    <span>·</span>
                    <span>{c.author}</span>
                    <span>·</span>
                    <span>{c.date}</span>
                  </div>
                </div>
                <div className="clip-item-actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="mini-action" onClick={() => void loadCommit(c, 'diff')}>
                    <GitCompare size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} />
                    {zh ? '对比' : 'Diff'}
                  </button>
                  <button type="button" className="mini-btn" title={zh ? '在新标签打开' : 'Open in new tab'} onClick={() => void loadCommit(c, 'open')}>
                    <FilePlus2 size={12} />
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
