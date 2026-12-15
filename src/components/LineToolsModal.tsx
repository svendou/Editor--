import { useState } from 'react'
import { X } from 'lucide-react'

interface LineToolsModalProps {
  open: boolean
  locale: 'zh' | 'en'
  onClose: () => void
  onFilterLines: (mode: 'keep' | 'remove', pattern: string, matchCase: boolean, useRegex: boolean) => void
  onExtractMatches: (pattern: string, matchCase: boolean, useRegex: boolean) => void
  onWrapLines: (prefix: string, suffix: string) => void
  onQuickLineOp: (op: 'sortNum' | 'reverse' | 'numberLines') => void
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
          <button className="mini-btn" onClick={props.onClose}><X size={14} /></button>
        </div>

        <div className="lt-section">
          <div className="settings-label">{zh ? '按关键词 / 正则过滤或提取' : 'Filter or Extract by Pattern'}</div>
          <input
            placeholder={zh ? '输入关键词或正则表达式（如 ERROR 或 \\d+\\.\\d+\\.\\d+\\.\\d+）' : 'Keyword or regex…'}
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
          />
          <div className="lt-checks">
            <label className="npp-check">
              <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />
              <span>{zh ? '区分大小写' : 'Match case'}</span>
            </label>
            <label className="npp-check">
              <input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} />
              <span>{zh ? '正则表达式' : 'Regex'}</span>
            </label>
          </div>
          <div className="lt-btn-row">
            <button
              className="npp-btn primary"
              onClick={() => props.onFilterLines('keep', pattern, matchCase, useRegex)}
            >
              {zh ? '仅保留匹配行' : 'Keep Matching'}
            </button>
            <button
              className="npp-btn"
              onClick={() => props.onFilterLines('remove', pattern, matchCase, useRegex)}
            >
              {zh ? '删除匹配行' : 'Remove Matching'}
            </button>
            <button
              className="npp-btn"
              onClick={() => props.onExtractMatches(pattern, matchCase, useRegex)}
            >
              {zh ? '提取命中到新标签' : 'Extract to New Tab'}
            </button>
          </div>
        </div>

        <div className="lt-section">
          <div className="settings-label">{zh ? '每行批量添加前缀 / 后缀' : 'Add Prefix / Suffix to Every Line'}</div>
          <div className="lt-pair">
            <input
              placeholder={zh ? '行首前缀…' : 'Prefix…'}
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
            />
            <input
              placeholder={zh ? '行尾后缀…' : 'Suffix…'}
              value={suffix}
              onChange={(e) => setSuffix(e.target.value)}
            />
            <button className="npp-btn primary" onClick={() => props.onWrapLines(prefix, suffix)}>
              {zh ? '应用' : 'Apply'}
            </button>
          </div>
        </div>

        <div className="lt-section">
          <div className="settings-label">{zh ? '快捷行变换' : 'Quick Line Transforms'}</div>
          <div className="lt-btn-row">
            <button className="npp-btn" onClick={() => props.onQuickLineOp('sortNum')}>
              {zh ? '按数值排序' : 'Sort Numerically'}
            </button>
            <button className="npp-btn" onClick={() => props.onQuickLineOp('reverse')}>
              {zh ? '反转行顺序' : 'Reverse Lines'}
            </button>
            <button className="npp-btn" onClick={() => props.onQuickLineOp('numberLines')}>
              {zh ? '添加行号前缀' : 'Number Lines'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
