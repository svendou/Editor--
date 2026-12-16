import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, FilePlus2, Regex, Replace, X } from 'lucide-react'
import { runRegexLab } from '../lib/regexLab'
import { REGEX_PRESETS } from '../lib/templates'

interface RegexLabModalProps {
  open: boolean
  locale: 'zh' | 'en'
  content: string
  onJumpLine: (line: number) => void
  onApplyReplace: (nextContent: string) => void
  onExportTab: (title: string, text: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export const RegexLabModal = React.memo(function RegexLabModal({
  open,
  locale,
  content,
  onJumpLine,
  onApplyReplace,
  onExportTab,
  onNotify,
  onClose,
}: RegexLabModalProps) {
  const zh = locale === 'zh'
  const [pattern, setPattern] = useState('')
  const [replacement, setReplacement] = useState('')
  const [flagG, setFlagG] = useState(true)
  const [flagI, setFlagI] = useState(false)
  const [flagM, setFlagM] = useState(true)
  const [flagS, setFlagS] = useState(false)
  const [viewTab, setViewTab] = useState<'matches' | 'replace'>('matches')
  const [limit, setLimit] = useState(200)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setLimit(200)
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  const flags = `${flagG ? 'g' : ''}${flagI ? 'i' : ''}${flagM ? 'm' : ''}${flagS ? 's' : ''}`
  const res = useMemo(
    () => (open ? runRegexLab(content, pattern, flags, viewTab === 'replace' ? replacement : undefined) : { matches: [], truncated: false }),
    [open, content, pattern, flags, viewTab, replacement]
  )

  if (!open) return null

  const extractedText = res.matches.map((m) => m.match).join('\n')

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
            <Regex size={15} />
            <span>{zh ? '正则实验室（实时匹配与捕获组）' : 'Regex Studio'}</span>
            <span className="clip-count-pill">
              {res.matches.length}{res.truncated ? '+' : ''} {zh ? '处命中' : 'matches'}
            </span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="log-controls-row">
          <input
            ref={inputRef}
            className="modal-input"
            style={{ flex: 1, fontFamily: 'var(--font-mono, monospace)' }}
            value={pattern}
            onChange={(e) => {
              setPattern(e.target.value)
              setLimit(200)
            }}
            placeholder={zh ? '输入正则表达式，如 (\\w+)=(\\d+) …' : 'Enter regex pattern, e.g. (\\w+)=(\\d+) …'}
          />
          <button type="button" className={'lg-chip' + (flagG ? ' active' : '')} onClick={() => setFlagG((v) => !v)}>g</button>
          <button type="button" className={'lg-chip' + (flagI ? ' active' : '')} onClick={() => setFlagI((v) => !v)}>i</button>
          <button type="button" className={'lg-chip' + (flagM ? ' active' : '')} onClick={() => setFlagM((v) => !v)}>m</button>
          <button type="button" className={'lg-chip' + (flagS ? ' active' : '')} onClick={() => setFlagS((v) => !v)}>s</button>
        </div>

        <div className="log-controls-row">
          <span className="log-hl-label">{zh ? '常用正则：' : 'Presets:'}</span>
          {REGEX_PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              className="lg-chip"
              onClick={() => {
                setPattern(pr.pattern)
                setFlagG(pr.flags.includes('g'))
                setFlagI(pr.flags.includes('i'))
              }}
            >
              {zh ? pr.labelZh : pr.labelEn}
            </button>
          ))}
        </div>

        <div className="log-controls-row">
          <div className="md-mode-group">
            <button type="button" className={viewTab === 'matches' ? 'active' : ''} onClick={() => setViewTab('matches')}>
              {zh ? '匹配与捕获组' : 'Matches & Groups'}
            </button>
            <button type="button" className={viewTab === 'replace' ? 'active' : ''} onClick={() => setViewTab('replace')}>
              {zh ? '替换预览' : 'Replace Preview'}
            </button>
          </div>
          {viewTab === 'replace' && (
            <input
              className="modal-input"
              style={{ flex: 1, fontFamily: 'var(--font-mono, monospace)' }}
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder={zh ? '替换为模板，支持 $1 $2 $& …' : 'Replacement template ($1, $2, $&)…'}
            />
          )}
        </div>

        {res.error && <div className="log-err-bar">{res.error}</div>}

        {viewTab === 'matches' ? (
          <div className="log-preview-list">
            {res.matches.length === 0 ? (
              <div className="clip-empty">
                {pattern ? (zh ? '无匹配项' : 'No matches') : (zh ? '输入正则即可实时测试当前文档' : 'Enter a pattern to test against current document')}
              </div>
            ) : (
              <>
                {res.matches.slice(0, limit).map((m, idx) => (
                  <button
                    key={`${m.index}-${idx}`}
                    type="button"
                    className="log-row"
                    onClick={() => {
                      onJumpLine(m.line)
                      onClose()
                    }}
                  >
                    <span className="log-ln">L{m.line}</span>
                    <span className="log-txt">
                      <span className="rx-m0">{m.match || '(empty)'}</span>
                      {m.groups.length > 0 && (
                        <span className="rx-groups">
                          {m.groups.map((g, gi) => (
                            <span key={gi} className="rx-g-pill">
                              ${gi + 1}: {g}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
                {res.matches.length > limit && (
                  <div className="lg-load-more">
                    <span>{zh ? `已显示 ${limit} / ${res.matches.length}` : `Showing ${limit} / ${res.matches.length}`}</span>
                    <button type="button" className="lg-act-btn" onClick={() => setLimit((v) => v + 200)}>
                      {zh ? '加载更多 (+200)' : 'Load +200'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="col-preview-box" style={{ flex: 1 }}>
            <pre className="col-preview-pre" style={{ maxHeight: '42vh' }}>
              {(res.replacedPreview ?? '').slice(0, 20000)}
            </pre>
          </div>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="lg-act-btn"
            disabled={res.matches.length === 0}
            onClick={async () => {
              await navigator.clipboard.writeText(extractedText)
              onNotify(zh ? `已复制 ${res.matches.length} 条匹配项` : `Copied ${res.matches.length} match(es)`)
            }}
          >
            <Copy size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '复制匹配项' : 'Copy Matches'}
          </button>
          <button
            type="button"
            className="lg-act-btn"
            disabled={res.matches.length === 0}
            onClick={() => {
              onExportTab('regex-extracted.txt', extractedText)
              onClose()
            }}
          >
            <FilePlus2 size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '导出到新标签' : 'Export to Tab'}
          </button>
          {viewTab === 'replace' && (
            <button
              type="button"
              className="lg-act-btn primary"
              disabled={res.replacedPreview === undefined || res.matches.length === 0}
              onClick={() => {
                if (res.replacedPreview !== undefined) {
                  onApplyReplace(res.replacedPreview)
                  onClose()
                }
              }}
            >
              <Replace size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
              {zh ? '应用替换到文档' : 'Apply Replace'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
})
