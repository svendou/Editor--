import { useEffect, useMemo, useState } from 'react'
import { Copy, X } from 'lucide-react'
import { isTauri, readFileHex, type HexDump, type HexRow } from '../lib/tauri'

interface HexViewProps {
  title: string
  path?: string | null
  content: string
  locale: 'zh' | 'en'
  onClose: () => void
}

function buildHexFromString(text: string): HexDump {
  const full = new TextEncoder().encode(text)
  const limit = 131072
  const slice = full.slice(0, limit)
  const rows: HexRow[] = []
  for (let i = 0; i < slice.length; i += 16) {
    const chunk = slice.slice(i, i + 16)
    const offset = i.toString(16).toUpperCase().padStart(8, '0')
    let hex = ''
    let ascii = ''
    for (let j = 0; j < chunk.length; j++) {
      if (j === 8) hex += ' '
      hex += chunk[j].toString(16).toUpperCase().padStart(2, '0') + ' '
      ascii += chunk[j] >= 0x20 && chunk[j] <= 0x7e ? String.fromCharCode(chunk[j]) : '.'
    }
    rows.push({ offset, hex: hex.trimEnd(), ascii })
  }
  return {
    rows,
    totalBytes: full.length,
    shownBytes: slice.length,
    truncated: full.length > slice.length,
  }
}

export function HexView({ title, path, content, locale, onClose }: HexViewProps) {
  const zh = locale === 'zh'
  const [dump, setDump] = useState<HexDump | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const [visibleLimit, setVisibleLimit] = useState(600)

  useEffect(() => {
    let alive = true
    if (path && isTauri()) {
      void readFileHex(path, 131072)
        .then((res) => {
          if (alive) setDump(res)
        })
        .catch((err) => {
          if (alive) setError(err instanceof Error ? err.message : String(err))
        })
    } else {
      setDump(buildHexFromString(content))
    }
    return () => {
      alive = false
    }
  }, [content, path])

  const filteredRows = useMemo(() => {
    if (!dump) return []
    const q = query.trim().toLowerCase()
    if (!q) return dump.rows
    return dump.rows.filter(
      (r) =>
        r.offset.toLowerCase().includes(q) ||
        r.hex.toLowerCase().includes(q) ||
        r.ascii.toLowerCase().includes(q)
    )
  }, [dump, query])

  const handleCopy = async () => {
    if (!filteredRows.length) return
    const text = filteredRows.map((r) => `${r.offset}  ${r.hex.padEnd(48, ' ')}  ${r.ascii}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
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
          <span className="diff-label">HEX — {title}</span>
          {dump && (
            <span className="diff-stat add">
              {dump.shownBytes} / {dump.totalBytes} B{dump.truncated ? (zh ? '（预览前 128KB）' : ' (first 128KB)') : ''}
            </span>
          )}
        </div>
        <div className="diff-actions">
          <input
            className="hex-filter-input"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setVisibleLimit(600) }}
            placeholder={zh ? '过滤 Hex / ASCII / 偏移…' : 'Filter Hex / ASCII / Offset…'}
          />
          <button className="mini-action" onClick={() => void handleCopy()}>
            <Copy size={12} /> {copied ? (zh ? '已复制' : 'Copied') : zh ? '复制 Hex' : 'Copy Hex'}
          </button>
          <button className="mini-action" onClick={onClose}>
            <X size={13} /> {zh ? '退出 Hex 视图' : 'Exit Hex View'}
          </button>
        </div>
      </div>
      <div className="hex-body">
        <div className="hex-row hex-head">
          <span className="hex-off">OFFSET</span>
          <span className="hex-bytes">00 01 02 03 04 05 06 07  08 09 0A 0B 0C 0D 0E 0F</span>
          <span className="hex-ascii">ASCII</span>
        </div>
        {error ? (
          <div className="results-empty">{error}</div>
        ) : !dump ? (
          <div className="results-empty">{zh ? '加载中…' : 'Loading…'}</div>
        ) : filteredRows.length === 0 ? (
          <div className="results-empty">{zh ? '无匹配字节行' : 'No matching hex rows'}</div>
        ) : (
          <>
            {filteredRows.slice(0, visibleLimit).map((row) => (
              <div key={row.offset} className="hex-row">
                <span className="hex-off">{row.offset}</span>
                <span className="hex-bytes">{row.hex}</span>
                <span className="hex-ascii">{row.ascii}</span>
              </div>
            ))}
            {filteredRows.length > visibleLimit && (
              <div className="lg-load-more">
                <span>
                  {zh
                    ? `已显示 ${visibleLimit} / ${filteredRows.length} 行`
                    : `Showing ${visibleLimit} of ${filteredRows.length} rows`}
                </span>
                <button type="button" className="lg-act-btn" onClick={() => setVisibleLimit((v) => v + 600)}>
                  {zh ? '加载更多 (+600)' : 'Load +600'}
                </button>
                <button type="button" className="lg-act-btn" onClick={() => setVisibleLimit(filteredRows.length)}>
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
