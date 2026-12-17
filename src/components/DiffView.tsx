import { useMemo, useState } from 'react'
import { ArrowLeftRight, Copy, Filter, X } from 'lucide-react'
import { computeInlineDiff, computeLineDiff, normalizeSemanticJson, type InlineSegment } from '../lib/diffLines'

interface DiffViewProps {
  leftTitle: string
  rightTitle: string
  leftText: string
  rightText: string
  locale: 'zh' | 'en'
  onApplyRight?: (text: string) => void
  onClose: () => void
}

export function DiffView({
  leftTitle,
  rightTitle,
  leftText,
  rightText,
  locale,
  onApplyRight,
  onClose,
}: DiffViewProps) {
  const zh = locale === 'zh'
  const [swapped, setSwapped] = useState(false)
  const [changesOnly, setChangesOnly] = useState(false)
  const [semanticJson, setSemanticJson] = useState(false)
  const [copied, setCopied] = useState(false)
  const [visibleLimit, setVisibleLimit] = useState(800)

  const aTitle = swapped ? rightTitle : leftTitle
  const bTitle = swapped ? leftTitle : rightTitle
  const rawAText = swapped ? rightText : leftText
  const rawBText = swapped ? leftText : rightText
  const aText = useMemo(() => (semanticJson ? normalizeSemanticJson(rawAText) : rawAText), [rawAText, semanticJson])
  const bText = useMemo(() => (semanticJson ? normalizeSemanticJson(rawBText) : rawBText), [rawBText, semanticJson])

  const diff = useMemo(() => computeLineDiff(aText, bText), [aText, bText])

  const inlineMap = useMemo(() => {
    const map = new Map<number, InlineSegment[]>()
    const ls = diff.lines
    for (let i = 0; i < ls.length - 1; i++) {
      if (ls[i].kind === 'del' && ls[i + 1].kind === 'add') {
        const pair = computeInlineDiff(ls[i].text, ls[i + 1].text)
        map.set(i, pair.left)
        map.set(i + 1, pair.right)
        i += 1
      }
    }
    return map
  }, [diff.lines])

  const visibleRows = useMemo(() => {
    if (!changesOnly) {
      return diff.lines.map((row, idx) => ({ type: 'line' as const, row, idx }))
    }
    // Keep changed lines + 2 context lines around each change
    const keep = new Set<number>()
    diff.lines.forEach((row, idx) => {
      if (row.kind !== 'equal') {
        for (let k = Math.max(0, idx - 2); k <= Math.min(diff.lines.length - 1, idx + 2); k += 1) {
          keep.add(k)
        }
      }
    })
    const out: Array<
      | { type: 'line'; row: (typeof diff.lines)[number]; idx: number }
      | { type: 'gap'; skipped: number; idx: number }
    > = []
    let skipped = 0
    diff.lines.forEach((row, idx) => {
      if (keep.has(idx)) {
        if (skipped > 0) {
          out.push({ type: 'gap', skipped, idx })
          skipped = 0
        }
        out.push({ type: 'line', row, idx })
      } else {
        skipped += 1
      }
    })
    if (skipped > 0) {
      out.push({ type: 'gap', skipped, idx: diff.lines.length })
    }
    return out
  }, [changesOnly, diff.lines])

  const handleCopyPatch = async () => {
    const header = `--- ${aTitle}\n+++ ${bTitle}\n`
    const body = diff.lines
      .map((row) => `${row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' '}${row.text}`)
      .join('\n')
    try {
      await navigator.clipboard.writeText(header + body)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <section className="diff-view">
      <div className="diff-header">
        <div className="diff-titles">
          <span className="diff-label">{aTitle}</span>
          <span className="diff-arrow">↔</span>
          <span className="diff-label">{bTitle}</span>
          <span className="diff-stat add">+{diff.added}</span>
          <span className="diff-stat del">-{diff.removed}</span>
        </div>
        <div className="diff-actions">
          <button
            type="button"
            className={'mini-action' + (semanticJson ? ' active' : '')}
            onClick={() => setSemanticJson((v) => !v)}
            title={zh ? '忽略 JSON 键顺序与空白，只对比语义差异' : 'Ignore JSON key order & whitespace'}
          >
            {zh ? '忽略键序 (JSON)' : 'Semantic JSON'}
          </button>
          {onApplyRight && (
            <button
              type="button"
              className="mini-action"
              onClick={() => {
                onApplyRight(bText)
                onClose()
              }}
            >
              {zh ? '应用右侧版本' : 'Apply Right'}
            </button>
          )}
          <button
            className={'mini-action' + (changesOnly ? ' active' : '')}
            onClick={() => setChangesOnly((v) => !v)}
          >
            <Filter size={12} /> {zh ? '仅看差异' : 'Changes Only'}
          </button>
          <button className="mini-action" onClick={() => setSwapped((v) => !v)}>
            <ArrowLeftRight size={12} /> {zh ? '互换' : 'Swap'}
          </button>
          <button className="mini-action" onClick={() => void handleCopyPatch()}>
            <Copy size={12} /> {copied ? (zh ? '已复制' : 'Copied') : zh ? '复制补丁' : 'Copy Patch'}
          </button>
          <button className="mini-action" onClick={onClose}>
            <X size={13} /> {zh ? '退出对比' : 'Exit Diff'}
          </button>
        </div>
      </div>
      <div className="diff-body">
        {diff.added === 0 && diff.removed === 0 ? (
          <div className="diff-identical">
            {zh ? '两份内容完全一致，无差异' : 'No differences — both contents are identical'}
          </div>
        ) : (
          <>
            {visibleRows.slice(0, visibleLimit).map((entry) =>
              entry.type === 'gap' ? (
                <div key={`gap-${entry.idx}`} className="diff-gap">
                  ··· {zh ? `已折叠 ${entry.skipped} 行未变更内容` : `${entry.skipped} unchanged lines hidden`} ···
                </div>
              ) : (
                <div key={entry.idx} className={'diff-row ' + entry.row.kind}>
                  <span className="diff-num">{entry.row.leftNum ?? ''}</span>
                  <span className="diff-num">{entry.row.rightNum ?? ''}</span>
                  <span className="diff-sign">
                    {entry.row.kind === 'add' ? '+' : entry.row.kind === 'del' ? '-' : ' '}
                  </span>
                  <span className="diff-code">{entry.row.text || ' '}</span>
                </div>
              )
            )}
            {visibleRows.length > visibleLimit && (
              <div className="lg-load-more">
                <span>
                  {zh
                    ? `已显示 ${visibleLimit} / ${visibleRows.length} 行`
                    : `Showing ${visibleLimit} of ${visibleRows.length} rows`}
                </span>
                <button type="button" className="lg-act-btn" onClick={() => setVisibleLimit((v) => v + 800)}>
                  {zh ? '加载更多 (+800)' : 'Load +800'}
                </button>
                <button type="button" className="lg-act-btn" onClick={() => setVisibleLimit(visibleRows.length)}>
                  {zh ? '显示全部' : 'Show All'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
