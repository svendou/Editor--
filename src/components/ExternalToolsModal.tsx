import React, { useState } from 'react'
import { Play, Plus, Trash2, Wrench, X } from 'lucide-react'
import {
  expandToolCommand,
  loadExternalTools,
  saveExternalTools,
  type ExternalTool,
} from '../lib/externalTools'

interface ExternalToolsModalProps {
  open: boolean
  locale: 'zh' | 'en'
  filePath?: string
  workspaceDir?: string
  fileName: string
  onRunCommand: (title: string, command: string, cwd?: string) => void
  onClose: () => void
}

export const ExternalToolsModal = React.memo(function ExternalToolsModal({
  open,
  locale,
  filePath,
  workspaceDir,
  fileName,
  onRunCommand,
  onClose,
}: ExternalToolsModalProps) {
  const zh = locale === 'zh'
  const [tools, setTools] = useState<ExternalTool[]>(loadExternalTools)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [cmd, setCmd] = useState('')

  if (!open) return null

  const fileDir = filePath ? filePath.replace(/[\\/][^\\/]+$/, '') : workspaceDir || undefined

  const trigger = (tool: ExternalTool) => {
    const expanded = expandToolCommand(tool.command, {
      file: filePath || fileName,
      dir: fileDir || '',
      name: fileName,
    })
    onClose()
    onRunCommand(tool.name, expanded, fileDir)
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
            <Wrench size={15} />
            <span>{zh ? '自定义外部工具命令' : 'External Tool Commands'}</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="mini-action" onClick={() => setAdding((v) => !v)}>
              <Plus size={12} style={{ marginRight: 3, verticalAlign: '-1px' }} />
              {zh ? '新增命令' : 'Add Tool'}
            </button>
            <button type="button" className="mini-btn" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
          {zh
            ? '支持变量：{{file}} 当前文件路径 · {{dir}} 所在目录 · {{name}} 文件名'
            : 'Variables: {{file}} path · {{dir}} directory · {{name}} filename'}
        </div>

        {adding && (
          <div className="health-diag" style={{ gap: 8 }}>
            <input className="modal-input" value={name} onChange={(e) => setName(e.target.value)} placeholder={zh ? '工具名称（如 Prettier 格式化）…' : 'Tool name…'} />
            <input className="modal-input" style={{ fontFamily: 'var(--font-mono, monospace)' }} value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder='prettier --write "{{file}}"' />
            <div className="modal-actions" style={{ marginTop: 0 }}>
              <button type="button" className="lg-act-btn" onClick={() => setAdding(false)}>{zh ? '取消' : 'Cancel'}</button>
              <button
                type="button"
                className="lg-act-btn primary"
                onClick={() => {
                  if (!name.trim() || !cmd.trim()) return
                  const next = [{ id: `et-${Date.now()}`, name: name.trim(), command: cmd.trim() }, ...tools]
                  setTools(next)
                  saveExternalTools(next)
                  setAdding(false)
                  setName('')
                  setCmd('')
                }}
              >
                {zh ? '保存' : 'Save'}
              </button>
            </div>
          </div>
        )}

        <div className="clip-list">
          {tools.map((tl) => (
            <div key={tl.id} className="clip-item" onClick={() => trigger(tl)}>
              <div className="clip-item-body">
                <div style={{ fontWeight: 600, fontSize: 13 }}>{tl.name}</div>
                <pre className="clip-preview" style={{ marginTop: 3, opacity: 0.8 }}>{tl.command}</pre>
              </div>
              <div className="clip-item-actions" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="mini-btn" title={zh ? '执行' : 'Run'} onClick={() => trigger(tl)}>
                  <Play size={12} />
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  title={zh ? '删除' : 'Delete'}
                  onClick={() => {
                    const next = tools.filter((x) => x.id !== tl.id)
                    setTools(next)
                    saveExternalTools(next)
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})
