import { useState } from 'react'
import { Filter, X } from 'lucide-react'

interface LineToolsModalProps {
  open: boolean
  locale: 'zh' | 'en'
  onClose: () => void
  onFilterLines: (mode: 'keep' | 'remove', pattern: string, matchCase: boolean, useRegex: boolean) => void
  onExtractMatches: (pattern: string, matchCase: boolean, useRegex: boolean) => void
  onWrapLines: (prefix: string, suffix: string) => void
  onQuickLineOp: (op: 'sortNum' | 'sortLen' | 'reverse' | 'numberLines') => void
}

export function LineToolsModal(props: LineToolsModalProps) {
  const [pattern, setPattern] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [prefix, setPrefix] = useState('')
  const [suffix, setSuffix] = useState('')

  if (!props.open) return null
  const zh = props.locale === 'zh'

  return (
    <div className="modal-backdrop" onMouseDown={props.onClose}>
      <div className="modal-card line-tools-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <div className="modal-title">{zh ? '行过滤与批量变换工具箱' : 'Line Filter & Batch Transform'}</div>
          <button type="button" className="mini-btn" onClick={props.onClose}><X size={14} /></button>
        </div>

        <div className="lt-section">
          <div className="settings-label">{zh ? '按关键词 / 正则过滤或提取' : 'Filter or Extract by Pattern'}</div>
          <div className="lg-input-shell">
            <Filter size={13} className="lg-input-ic" />
            <input
              placeholder={zh ? '输入关键词或正则表达式（如 ERROR 或 \\d+\\.\\d+\\.\\d+\\.\\d+）' : 'Keyword or regex…'}
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
            />
            {pattern && (
              <button type="button" className="lg-inline-btn" onClick={() => setPattern('')}>
                <X size={12} />
              </button>
            )}
          </div>
          <div className="lg-chips">
            <button
              type="button"
              className={'lg-chip ' + (matchCase ? 'active' : '')}
              onClick={() => setMatchCase((v) => !v)}
            >
              <span className="lg-chip-sym">Aa</span>
              <span>{zh ? '区分大小写' : 'Match Case'}</span>
            </button>
            <button
              type="button"
              className={'lg-chip ' + (useRegex ? 'active' : '')}
              onClick={() => setUseRegex((v) => !v)}
            >
              <span className="lg-chip-sym">.*</span>
              <span>{zh ? '正则表达式' : 'Regex'}</span>
            </button>
          </div>
          <div className="lt-btn-row">
            <button
              type="button"
              className="lg-act-btn primary"
              onClick={() => props.onFilterLines('keep', pattern, matchCase, useRegex)}
            >
              {zh ? '仅保留匹配行' : 'Keep Matching'}
            </button>
            <button
              type="button"
              className="lg-act-btn"
              onClick={() => props.onFilterLines('remove', pattern, matchCase, useRegex)}
            >
              {zh ? '删除匹配行' : 'Remove Matching'}
            </button>
            <button
              type="button"
              className="lg-act-btn"
              onClick={() => props.onExtractMatches(pattern, matchCase, useRegex)}
            >
              {zh ? '提取命中到新标签' : 'Extract to New Tab'}
            </button>
          </div>
        </div>

        <div className="lt-section">
          <div className="settings-label">{zh ? '每行批量添加前缀 / 后缀' : 'Add Prefix / Suffix to Every Line'}</div>
          <div className="lt-pair">
            <div className="lg-input-shell" style={{ flex: 1, height: 30 }}>
              <input
                placeholder={zh ? '行首前缀…' : 'Prefix…'}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
              />
            </div>
            <div className="lg-input-shell" style={{ flex: 1, height: 30 }}>
              <input
                placeholder={zh ? '行尾后缀…' : 'Suffix…'}
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
              />
            </div>
            <button type="button" className="lg-act-btn primary" onClick={() => props.onWrapLines(prefix, suffix)}>
              {zh ? '应用' : 'Apply'}
            </button>
          </div>
        </div>

        <div className="lt-section">
          <div className="settings-label">{zh ? '快捷行变换' : 'Quick Line Transforms'}</div>
          <div className="lt-btn-row">
            <button type="button" className="lg-act-btn" onClick={() => props.onQuickLineOp('sortNum')}>
              {zh ? '按数值排序' : 'Sort Numerically'}
            </button>
            <button type="button" className="lg-act-btn" onClick={() => props.onQuickLineOp('sortLen')}>
              {zh ? '按长度排序' : 'Sort by Length'}
            </button>
            <button type="button" className="lg-act-btn" onClick={() => props.onQuickLineOp('reverse')}>
              {zh ? '反转行顺序' : 'Reverse Lines'}
            </button>
            <button type="button" className="lg-act-btn" onClick={() => props.onQuickLineOp('numberLines')}>
              {zh ? '添加行号前缀' : 'Number Lines'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
