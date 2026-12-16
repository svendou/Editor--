import React, { useMemo } from 'react'
import { ShieldCheck, Sparkles, X } from 'lucide-react'
import { inspectDocumentHealth, sanitizeHiddenChars } from '../lib/docHealth'

interface DocHealthModalProps {
  open: boolean
  locale: 'zh' | 'en'
  content: string
  onSanitize: (cleaned: string) => void
  onClose: () => void
}

export const DocHealthModal = React.memo(function DocHealthModal({
  open,
  locale,
  content,
  onSanitize,
  onClose,
}: DocHealthModalProps) {
  const zh = locale === 'zh'
  const report = useMemo(() => (open ? inspectDocumentHealth(content) : null), [open, content])

  if (!open || !report) return null

  const hasIssues =
    report.zeroWidthCount > 0 ||
    report.fullWidthSpaceCount > 0 ||
    report.trailingSpaceLines > 0 ||
    report.eolKind === 'Mixed'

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
            <ShieldCheck size={15} />
            <span>{zh ? '文档统计与隐藏字符体检' : 'Document Stats & Health Check'}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="health-grid">
          <div className="health-card"><span>{zh ? '总行数' : 'Lines'}</span><b>{report.lines}</b></div>
          <div className="health-card"><span>{zh ? '总字符' : 'Chars'}</span><b>{report.chars}</b></div>
          <div className="health-card"><span>{zh ? '中文字数' : 'CJK Chars'}</span><b>{report.cjkChars}</b></div>
          <div className="health-card"><span>{zh ? '英文词数' : 'Words'}</span><b>{report.latinWords}</b></div>
          <div className="health-card"><span>{zh ? '非空字符' : 'Non-WS'}</span><b>{report.nonWhitespaceChars}</b></div>
          <div className="health-card"><span>{zh ? '预计阅读' : 'Read Time'}</span><b>~{report.readingMinutes} min</b></div>
        </div>

        <div className="health-diag">
          <div className="health-diag-row">
            <span>{zh ? '零宽不可见字符 (ZWSP/BOM)' : 'Zero-Width Chars'}</span>
            <b className={report.zeroWidthCount > 0 ? 'warn' : 'ok'}>{report.zeroWidthCount}</b>
          </div>
          <div className="health-diag-row">
            <span>{zh ? '全角空格 (U+3000)' : 'Full-Width Spaces'}</span>
            <b className={report.fullWidthSpaceCount > 0 ? 'warn' : 'ok'}>{report.fullWidthSpaceCount}</b>
          </div>
          <div className="health-diag-row">
            <span>{zh ? '含尾随空格行' : 'Trailing Whitespace Lines'}</span>
            <b className={report.trailingSpaceLines > 0 ? 'warn' : 'ok'}>{report.trailingSpaceLines}</b>
          </div>
          <div className="health-diag-row">
            <span>{zh ? '换行符状态' : 'Line Endings'}</span>
            <b className={report.eolKind === 'Mixed' ? 'warn' : 'ok'}>{report.eolKind}</b>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="lg-act-btn" onClick={onClose}>
            {zh ? '关闭' : 'Close'}
          </button>
          <button
            type="button"
            className="lg-act-btn primary"
            disabled={!hasIssues}
            onClick={() => {
              onSanitize(sanitizeHiddenChars(content))
              onClose()
            }}
          >
            <Sparkles size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '一键清理隐藏字符与尾随空格' : 'Sanitize Hidden Chars'}
          </button>
        </div>
      </div>
    </div>
  )
})
