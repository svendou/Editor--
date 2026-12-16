import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, FilePlus2, Filter, X } from 'lucide-react'
import { filterLogLines, parseHighlightRules, type HighlightRule } from '../lib/logFilter'
import { REGEX_PRESETS } from '../lib/templates'

interface LogFilterModalProps {
  open: boolean
  locale: 'zh' | 'en'
  content: string
  docName: string
  onJumpLine: (line: number) => void
  onExportTab: (title: string, text: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

function renderHighlightedLine(text: string, rules: HighlightRule[]): React.ReactNode {
  if (rules.length === 0 || !text) return text
  const escaped = rules.map((r) => r.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = new RegExp(`(${escaped.join('|')})`, 'gi')
  const parts = text.split(re)
  if (parts.length <= 1) return text
  return parts.map((part, idx) => {
    const matched = rules.find((r) => r.term.toLowerCase() === part.toLowerCase())
    if (!matched) return <React.Fragment key={idx}>{part}</React.Fragment>
    return (
      <mark
        key={idx}
        className="log-hl-chip"
        style={{ backgroundColor: `${matched.color}33`, color: matched.color, borderColor: `${matched.color}66` }}
      >
        {part}
      </mark>
    )
  })
}

export const LogFilterModal = React.memo(function LogFilterModal({
  open,
  locale,
  content,
  docName,
  onJumpLine,
  onExportTab,
  onNotify,
  onClose,
}: LogFilterModalProps) {
  const zh = locale === 'zh'
  const [query, setQuery] = useState('')
  const [isRegex, setIsRegex] = useState(true)
  const [matchCase, setMatchCase] = useState(false)
  const [invert, setInvert] = useState(false)
  const [contextLines, setContextLines] = useState(0)
  const [hlRaw, setHlRaw] = useState('ERROR, WARN, INFO, Exception, Timeout')
  const [limit, setLimit] = useState(250)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setLimit(250)
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  const rules = useMemo(() => parseHighlightRules(hlRaw), [hlRaw])
  const result = useMemo(
    () => (open ? filterLogLines(content, query, { isRegex, matchCase, invert, contextLines }) : { lines: [], totalLines: 0, matchCount: 0 }),
    [open, content, query, isRegex, matchCase, invert, contextLines]
  )

  if (!open) return null

  const filteredText = result.lines.map((l) => l.text).join('\n')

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
            <Filter size={15} />
            <span>{zh ? '日志过滤与多色高亮工作台' : 'Log Filter & Highlight Studio'}</span>
            <span className="clip-count-pill">
              {zh ? `命中 ${result.matchCount} / ${result.totalLines} 行` : `${result.matchCount} / ${result.totalLines} lines`}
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
            style={{ flex: 1 }}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(250)
            }}
            placeholder={zh ? '过滤表达式（支持正则，如 ERROR|Timeout|orderId=123）…' : 'Filter pattern (e.g. ERROR|Timeout)…'}
          />
          <button type="button" className={'lg-chip' + (isRegex ? ' active' : '')} onClick={() => setIsRegex((v) => !v)}>
            .* {zh ? '正则' : 'Regex'}
          </button>
          <button type="button" className={'lg-chip' + (matchCase ? ' active' : '')} onClick={() => setMatchCase((v) => !v)}>
            Aa
          </button>
          <button type="button" className={'lg-chip' + (invert ? ' active' : '')} onClick={() => setInvert((v) => !v)}>
            {zh ? '反向排除' : 'Invert'}
          </button>
          <button
            type="button"
            className={'lg-chip' + (contextLines > 0 ? ' active' : '')}
            onClick={() => setContextLines((c) => (c === 0 ? 1 : c === 1 ? 2 : 0))}
            title={zh ? '显示匹配行上下文' : 'Show context lines'}
          >
            ±{contextLines}
          </button>
        </div>

        <div className="log-controls-row">
          <span className="log-hl-label">{zh ? '常用预设：' : 'Presets:'}</span>
          {REGEX_PRESETS.slice(0, 5).map((pr) => (
            <button
              key={pr.id}
              type="button"
              className="lg-chip"
              onClick={() => {
                setQuery(pr.pattern)
                setIsRegex(true)
                if (pr.highlights) setHlRaw(pr.highlights)
              }}
            >
              {zh ? pr.labelZh : pr.labelEn}
            </button>
          ))}
        </div>

        <div className="log-hl-row">
          <span className="log-hl-label">{zh ? '多色高亮关键词：' : 'Highlight terms:'}</span>
          <input
            className="modal-input"
            style={{ flex: 1, fontSize: 12, padding: '5px 10px' }}
            value={hlRaw}
            onChange={(e) => setHlRaw(e.target.value)}
            placeholder={zh ? '逗号分隔，如 ERROR, WARN, traceId' : 'Comma-separated keywords'}
          />
          <div className="log-hl-legend">
            {rules.slice(0, 6).map((r) => (
              <span
                key={r.term}
                className="log-hl-chip"
                style={{ backgroundColor: `${r.color}26`, color: r.color, borderColor: `${r.color}66` }}
              >
                {r.term}
              </span>
            ))}
          </div>
        </div>

        {result.error && <div className="log-err-bar">{result.error}</div>}

        <div className="log-preview-list">
          {result.lines.length === 0 ? (
            <div className="clip-empty">{zh ? '无匹配日志行' : 'No matching lines'}</div>
          ) : (
            <>
              {result.lines.slice(0, limit).map((ln) => (
                <button
                  key={ln.lineNumber}
                  type="button"
                  className={'log-row' + (ln.isMatch ? '' : ' ctx')}
                  onClick={() => {
                    onJumpLine(ln.lineNumber)
                    onClose()
                  }}
                >
                  <span className="log-ln">{ln.lineNumber}</span>
                  <span className="log-txt">{renderHighlightedLine(ln.text, rules)}</span>
                </button>
              ))}
              {result.lines.length > limit && (
                <div className="lg-load-more">
                  <span>{zh ? `已显示 ${limit} / ${result.lines.length} 行` : `Showing ${limit} / ${result.lines.length}`}</span>
                  <button type="button" className="lg-act-btn" onClick={() => setLimit((v) => v + 300)}>
                    {zh ? '加载更多 (+300)' : 'Load +300'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="lg-act-btn"
            disabled={result.lines.length === 0}
            onClick={async () => {
              await navigator.clipboard.writeText(filteredText)
              onNotify(zh ? `已复制 ${result.lines.length} 行过滤日志` : `Copied ${result.lines.length} filtered lines`)
            }}
          >
            <Copy size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '复制结果' : 'Copy Filtered'}
          </button>
          <button
            type="button"
            className="lg-act-btn primary"
            disabled={result.lines.length === 0}
            onClick={() => {
              onExportTab(`${docName}.filtered.log`, filteredText)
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
