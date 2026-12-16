import React, { useMemo, useState } from 'react'
import { Clock, Copy, X } from 'lucide-react'
import { explainCron } from '../lib/cronParser'

interface CronModalProps {
  open: boolean
  locale: 'zh' | 'en'
  initialExpr?: string
  onInsert?: (expr: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

const CRON_PRESETS = [
  { labelZh: '每 5 分钟', labelEn: 'Every 5m', expr: '*/5 * * * *' },
  { labelZh: '每小时整点', labelEn: 'Hourly', expr: '0 * * * *' },
  { labelZh: '每天 02:30', labelEn: 'Daily 02:30', expr: '30 2 * * *' },
  { labelZh: '工作日 09:00', labelEn: 'Weekdays 9am', expr: '0 9 * * 1-5' },
  { labelZh: '每周一 00:00', labelEn: 'Monday 00:00', expr: '0 0 * * 1' },
  { labelZh: '每月 1 号', labelEn: 'Monthly 1st', expr: '0 0 1 * *' },
]

export const CronModal = React.memo(function CronModal({
  open,
  locale,
  initialExpr,
  onInsert,
  onNotify,
  onClose,
}: CronModalProps) {
  const zh = locale === 'zh'
  const [expr, setExpr] = useState(() => (initialExpr && initialExpr.trim().split(/\s+/).length === 5 ? initialExpr.trim() : '*/15 * * * *'))

  const res = useMemo(() => (open ? explainCron(expr) : null), [open, expr])

  if (!open || !res) return null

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
            <Clock size={15} />
            <span>{zh ? 'Cron 表达式解析器' : 'Cron Expression Inspector'}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <input
          className="modal-input"
          style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 15, textAlign: 'center', letterSpacing: 1 }}
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          placeholder="*/5 * * * *"
        />

        <div className="log-controls-row">
          {CRON_PRESETS.map((p) => (
            <button key={p.expr} type="button" className="lg-chip" onClick={() => setExpr(p.expr)}>
              {zh ? p.labelZh : p.labelEn}
            </button>
          ))}
        </div>

        {!res.valid ? (
          <div className="log-err-bar">{res.error}</div>
        ) : (
          <div className="health-diag">
            <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>
              {zh ? res.summaryZh : res.summaryEn}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
              {zh ? '未来 5 次运行时间：' : 'Next 5 scheduled runs:'}
            </div>
            {res.nextRuns.map((t, i) => (
              <div key={t} className="health-diag-row" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}>
                <span>#{i + 1}</span>
                <b>{t}</b>
              </div>
            ))}
          </div>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="lg-act-btn"
            disabled={!res.valid}
            onClick={async () => {
              await navigator.clipboard.writeText(expr)
              onNotify(zh ? '已复制 Cron 表达式' : 'Copied cron expression')
            }}
          >
            <Copy size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '复制表达式' : 'Copy'}
          </button>
          {onInsert && (
            <button
              type="button"
              className="lg-act-btn primary"
              disabled={!res.valid}
              onClick={() => {
                onInsert(expr)
                onClose()
              }}
            >
              {zh ? '插入到光标处' : 'Insert'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
})
