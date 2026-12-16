import React, { useState } from 'react'
import { Code2, Play, Plus, Trash2, X } from 'lucide-react'
import {
  executeUserScript,
  loadUserScripts,
  saveUserScripts,
  type UserScript,
} from '../lib/userScripts'

interface UserScriptsModalProps {
  open: boolean
  locale: 'zh' | 'en'
  targetText: string
  hasSelection: boolean
  filename: string
  language: string
  onApplyOutput: (nextText: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export const UserScriptsModal = React.memo(function UserScriptsModal({
  open,
  locale,
  targetText,
  hasSelection,
  filename,
  language,
  onApplyOutput,
  onNotify,
  onClose,
}: UserScriptsModalProps) {
  const zh = locale === 'zh'
  const [scripts, setScripts] = useState<UserScript[]>(loadUserScripts)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [code, setCode] = useState('return text.toUpperCase();')

  if (!open) return null

  const runScriptItem = (sc: UserScript) => {
    const res = executeUserScript(sc.code, targetText, { filename, language })
    if (res.error) {
      onNotify(`${zh ? '脚本错误' : 'Script error'}: ${res.error}`)
      return
    }
    if (res.output !== undefined) {
      onApplyOutput(res.output)
      onNotify(zh ? `已执行脚本「${sc.name}」` : `Executed "${sc.name}"`)
      onClose()
    }
  }

  const saveNew = () => {
    if (!name.trim() || !code.trim()) return
    const item: UserScript = {
      id: `us-${Date.now()}`,
      name: name.trim(),
      description: desc.trim() || (zh ? '自定义文本转换脚本' : 'Custom text script'),
      code,
    }
    const next = [item, ...scripts]
    setScripts(next)
    saveUserScripts(next)
    setCreating(false)
    setName('')
    setDesc('')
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
            <Code2 size={15} />
            <span>{zh ? '用户脚本扩展（User Scripts）' : 'User Scripts'}</span>
            <span className="clip-count-pill">
              {hasSelection ? (zh ? '作用于选区' : 'Selection') : (zh ? '作用于全文' : 'Full Doc')}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="mini-action" onClick={() => setCreating((v) => !v)}>
              <Plus size={12} style={{ marginRight: 3, verticalAlign: '-1px' }} />
              {zh ? '新建脚本' : 'New Script'}
            </button>
            <button type="button" className="mini-btn" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        {creating && (
          <div className="health-diag" style={{ gap: 8 }}>
            <div className="log-controls-row">
              <input className="modal-input" style={{ flex: 1 }} value={name} onChange={(e) => setName(e.target.value)} placeholder={zh ? '脚本名称…' : 'Script name…'} />
              <input className="modal-input" style={{ flex: 1 }} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={zh ? '简短说明…' : 'Description…'} />
            </div>
            <textarea
              className="modal-input"
              rows={4}
              style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="return text.split('\n').reverse().join('\n');"
            />
            <div className="modal-actions" style={{ marginTop: 0 }}>
              <button type="button" className="lg-act-btn" onClick={() => setCreating(false)}>{zh ? '取消' : 'Cancel'}</button>
              <button type="button" className="lg-act-btn primary" onClick={saveNew}>{zh ? '保存脚本' : 'Save Script'}</button>
            </div>
          </div>
        )}

        <div className="clip-list">
          {scripts.map((sc) => (
            <div key={sc.id} className="clip-item" onClick={() => runScriptItem(sc)}>
              <div className="clip-item-body">
                <div style={{ fontWeight: 600, fontSize: 13 }}>{sc.name}</div>
                <div className="clip-meta">{sc.description}</div>
                <pre className="clip-preview" style={{ marginTop: 4, opacity: 0.75 }}>{sc.code}</pre>
              </div>
              <div className="clip-item-actions" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="mini-btn" title={zh ? '运行' : 'Run'} onClick={() => runScriptItem(sc)}>
                  <Play size={12} />
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  title={zh ? '删除' : 'Delete'}
                  onClick={() => {
                    const next = scripts.filter((x) => x.id !== sc.id)
                    setScripts(next)
                    saveUserScripts(next)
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
