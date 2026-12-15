import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { isTauri, readFileHex, type HexDump, type HexRow } from '../lib/tauri'

interface HexViewProps {
  title: string
  path?: string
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
        <button className="mini-action" onClick={onClose}>
          <X size={13} /> {zh ? '退出 Hex 视图' : 'Exit Hex View'}
        </button>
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
        ) : (
          dump.rows.map((row) => (
            <div key={row.offset} className="hex-row">
              <span className="hex-off">{row.offset}</span>
              <span className="hex-bytes">{row.hex}</span>
              <span className="hex-ascii">{row.ascii}</span>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
