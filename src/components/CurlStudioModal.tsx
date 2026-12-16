import React, { useEffect, useMemo, useState } from 'react'
import { Copy, FilePlus2, Terminal, X } from 'lucide-react'
import { curlToFetch, curlToPythonRequests, parseCurlCommand } from '../lib/curlParser'

interface CurlStudioModalProps {
  open: boolean
  locale: 'zh' | 'en'
  initialText: string
  onExportTab: (title: string, text: string, language: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export const CurlStudioModal = React.memo(function CurlStudioModal({
  open,
  locale,
  initialText,
  onExportTab,
  onNotify,
  onClose,
}: CurlStudioModalProps) {
  const zh = locale === 'zh'
  const [raw, setRaw] = useState('')
  const [tab, setTab] = useState<'summary' | 'fetch' | 'python'>('summary')

  useEffect(() => {
    if (open) {
      const trimmed = initialText.trim()
      if (/^curl\s/i.test(trimmed)) setRaw(trimmed)
    }
  }, [open, initialText])

  const parsed = useMemo(() => (open ? parseCurlCommand(raw) : null), [open, raw])
  const codeOut = useMemo(() => {
    if (!parsed) return ''
    if (tab === 'fetch') return curlToFetch(parsed)
    if (tab === 'python') return curlToPythonRequests(parsed)
    return JSON.stringify(parsed, null, 2)
  }, [parsed, tab])

  if (!open) return null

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
            <Terminal size={15} />
            <span>{zh ? 'cURL 解析与代码转换器' : 'cURL Parser & Converter'}</span>
            {parsed && <span className="clip-count-pill">{parsed.method}</span>}
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <textarea
          className="modal-input"
          rows={4}
          style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12, resize: 'vertical' }}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={zh ? "粘贴浏览器复制的 curl '...' 命令…" : "Paste curl '...' command here…"}
        />

        <div className="md-mode-group" style={{ alignSelf: 'flex-start' }}>
          <button type="button" className={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}>
            {zh ? '结构拆解 (JSON)' : 'Structured'}
          </button>
          <button type="button" className={tab === 'fetch' ? 'active' : ''} onClick={() => setTab('fetch')}>
            JS fetch
          </button>
          <button type="button" className={tab === 'python' ? 'active' : ''} onClick={() => setTab('python')}>
            Python requests
          </button>
        </div>

        <div className="col-preview-box" style={{ flex: 1 }}>
          <pre className="col-preview-pre" style={{ maxHeight: '36vh' }}>
            {parsed
              ? codeOut
              : zh
                ? '请输入或粘贴包含 https://... 的 curl 命令'
                : 'Paste a valid curl command containing an HTTP(S) URL'}
          </pre>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="lg-act-btn"
            disabled={!parsed}
            onClick={async () => {
              await navigator.clipboard.writeText(codeOut)
              onNotify(zh ? '已复制转换代码' : 'Copied converted code')
            }}
          >
            <Copy size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '复制结果' : 'Copy'}
          </button>
          <button
            type="button"
            className="lg-act-btn primary"
            disabled={!parsed}
            onClick={() => {
              const ext = tab === 'fetch' ? 'js' : tab === 'python' ? 'py' : 'json'
              const lang = tab === 'fetch' ? 'JavaScript' : tab === 'python' ? 'Python' : 'JSON'
              onExportTab(`request.${ext}`, codeOut, lang)
              onClose()
            }}
          >
            <FilePlus2 size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '导出到新标签' : 'Open in New Tab'}
          </button>
        </div>
      </div>
    </div>
  )
})
