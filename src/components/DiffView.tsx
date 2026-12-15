import { useMemo } from 'react'
import { X } from 'lucide-react'
import { computeLineDiff } from '../lib/diffLines'

interface DiffViewProps {
  leftTitle: string
  rightTitle: string
  leftText: string
  rightText: string
  locale: 'zh' | 'en'
  onClose: () => void
}

export function DiffView({
  leftTitle,
  rightTitle,
  leftText,
  rightText,
  locale,
  onClose,
}: DiffViewProps) {
  const zh = locale === 'zh'
  const diff = useMemo(() => computeLineDiff(leftText, rightText), [leftText, rightText])

  return (
    <section className="diff-view">
      <div className="diff-header">
        <div className="diff-titles">
          <span className="diff-label">{leftTitle}</span>
          <span className="diff-arrow">↔</span>
          <span className="diff-label">{rightTitle}</span>
          <span className="diff-stat add">+{diff.added}</span>
          <span className="diff-stat del">-{diff.removed}</span>
        </div>
        <button className="mini-action" onClick={onClose}>
          <X size={13} /> {zh ? '退出对比' : 'Exit Diff'}
        </button>
      </div>
      <div className="diff-body">
        {diff.lines.map((row, idx) => (
          <div key={idx} className={'diff-row ' + row.kind}>
            <span className="diff-num">{row.leftNum ?? ''}</span>
            <span className="diff-num">{row.rightNum ?? ''}</span>
            <span className="diff-sign">
              {row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' '}
            </span>
            <span className="diff-code">{row.text || ' '}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
