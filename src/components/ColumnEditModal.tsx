import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Columns3, X } from 'lucide-react'
import { applyColumnEdit, type ColumnEditOptions } from '../lib/columnEdit'

interface ColumnEditModalProps {
  open: boolean
  locale: 'zh' | 'en'
  sampleText: string
  hasSelection: boolean
  onApply: (nextText: string) => void
  onClose: () => void
}

export const ColumnEditModal = React.memo(function ColumnEditModal({
  open,
  locale,
  sampleText,
  hasSelection,
  onApply,
  onClose,
}: ColumnEditModalProps) {
  const zh = locale === 'zh'
  const [mode, setMode] = useState<'text' | 'number'>('text')
  const [prefix, setPrefix] = useState('')
  const [suffix, setSuffix] = useState('')
  const [skipEmpty, setSkipEmpty] = useState(true)
  const [start, setStart] = useState(1)
  const [step, setStep] = useState(1)
  const [padWidth, setPadWidth] = useState(0)
  const [radix, setRadix] = useState<10 | 16>(10)
  const [position, setPosition] = useState<'start' | 'end'>('start')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  const opts: ColumnEditOptions = useMemo(
    () => ({ mode, prefix, suffix, skipEmpty, start, step, padWidth, radix, position }),
    [mode, prefix, suffix, skipEmpty, start, step, padWidth, radix, position]
  )

  const previewLines = useMemo(() => {
    if (!open) return ''
    const head = sampleText.replace(/\r\n?/g, '\n').split('\n').slice(0, 12).join('\n')
    return applyColumnEdit(head, opts)
  }, [open, sampleText, opts])

  if (!open) return null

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
            <Columns3 size={15} />
            <span>{zh ? '列编辑与递增序号生成器' : 'Column Editor & Number Sequence'}</span>
            <span className="clip-count-pill">
              {hasSelection ? (zh ? '作用于选区' : 'Selection') : (zh ? '作用于全文' : 'Full Doc')}
            </span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="md-mode-group" style={{ alignSelf: 'flex-start' }}>
          <button type="button" className={mode === 'text' ? 'active' : ''} onClick={() => setMode('text')}>
            {zh ? '批量文本前后缀' : 'Text Prefix / Suffix'}
          </button>
          <button type="button" className={mode === 'number' ? 'active' : ''} onClick={() => setMode('number')}>
            {zh ? '递增数字序号' : 'Number Sequence'}
          </button>
        </div>

        <div className="log-controls-row">
          <input
            ref={inputRef}
            className="modal-input"
            style={{ flex: 1 }}
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            placeholder={mode === 'text' ? (zh ? '行首前缀（如 \' 或 - ）' : 'Line prefix…') : (zh ? '序号前缀（如 Item_）' : 'Number prefix…')}
          />
          <input
            className="modal-input"
            style={{ flex: 1 }}
            value={suffix}
            onChange={(e) => setSuffix(e.target.value)}
            placeholder={mode === 'text' ? (zh ? '行尾后缀（如 \', 或 ;）' : 'Line suffix…') : (zh ? '序号后缀（如 . ）' : 'Number suffix…')}
          />
        </div>

        {mode === 'number' && (
          <div className="log-controls-row">
            <label className="col-num-field">
              <span>{zh ? '起始' : 'Start'}</span>
              <input type="number" className="modal-input" value={start} onChange={(e) => setStart(Number(e.target.value))} />
            </label>
            <label className="col-num-field">
              <span>{zh ? '步长' : 'Step'}</span>
              <input type="number" className="modal-input" value={step} onChange={(e) => setStep(Number(e.target.value))} />
            </label>
            <label className="col-num-field">
              <span>{zh ? '补零位数' : 'Pad'}</span>
              <input type="number" min={0} max={12} className="modal-input" value={padWidth} onChange={(e) => setPadWidth(Number(e.target.value))} />
            </label>
            <button type="button" className={'lg-chip' + (radix === 16 ? ' active' : '')} onClick={() => setRadix((r) => (r === 10 ? 16 : 10))}>
              {radix === 16 ? 'HEX' : 'DEC'}
            </button>
            <button type="button" className={'lg-chip' + (position === 'end' ? ' active' : '')} onClick={() => setPosition((p) => (p === 'start' ? 'end' : 'start'))}>
              {position === 'end' ? (zh ? '插到行尾' : 'At End') : (zh ? '插到行首' : 'At Start')}
            </button>
          </div>
        )}

        <div className="log-controls-row">
          <button type="button" className={'lg-chip' + (skipEmpty ? ' active' : '')} onClick={() => setSkipEmpty((v) => !v)}>
            {zh ? '跳过空行' : 'Skip Empty Lines'}
          </button>
        </div>

        <div className="col-preview-box">
          <div className="col-preview-lbl">{zh ? '实时效果预览（前 12 行）：' : 'Live Preview (first 12 lines):'}</div>
          <pre className="col-preview-pre">{previewLines}</pre>
        </div>

        <div className="modal-actions">
          <button type="button" className="lg-act-btn" onClick={onClose}>
            {zh ? '取消' : 'Cancel'}
          </button>
          <button
            type="button"
            className="lg-act-btn primary"
            onClick={() => {
              onApply(applyColumnEdit(sampleText, opts))
              onClose()
            }}
          >
            {zh ? '应用到文档' : 'Apply'}
          </button>
        </div>
      </div>
    </div>
  )
})
