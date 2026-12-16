import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { readFileChunk, searchLargeFile, type LargeSearchHit } from '../lib/tauri'

interface ChunkViewerProps {
  title: string
  path: string
  totalBytes: number
  initialContent: string
  locale: 'zh' | 'en'
}

const CHUNK_SIZE = 262_144 // 256 KB per page

function formatSize(bytes: number): string {
  if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(2)} GB`
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

export function ChunkViewer({ title, path, totalBytes, initialContent, locale }: ChunkViewerProps) {
  const zh = locale === 'zh'
  const [text, setText] = useState(initialContent)
  const [offset, setOffset] = useState(0)
  const [size, setSize] = useState(totalBytes)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [hits, setHits] = useState<LargeSearchHit[] | null>(null)

  useEffect(() => {
    setText(initialContent)
    setOffset(0)
    setSize(totalBytes)
    setHits(null)
  }, [initialContent, path, totalBytes])

  const loadOffset = async (nextOffset: number) => {
    setLoading(true)
    try {
      const clamped = Math.max(0, Math.min(nextOffset, Math.max(0, size - 1)))
      const res = await readFileChunk(path, clamped, CHUNK_SIZE)
      setText(res.text)
      setOffset(res.offset)
      setSize(res.totalBytes)
    } finally {
      setLoading(false)
    }
  }

  const runSearch = async () => {
    const q = query.trim()
    if (!q) return
    setSearching(true)
    try {
      const res = await searchLargeFile(path, q, false, 200)
      setHits(res)
    } finally {
      setSearching(false)
    }
  }

  const pct = size > 0 ? Math.min(100, Math.round((offset / Math.max(1, size - CHUNK_SIZE)) * 100)) : 0

  return (
    <section className="chunk-viewer">
      <div className="diff-header chunk-head">
        <div className="diff-titles">
          <span className="diff-label">{title}</span>
          <span className="diff-stat add">
            {formatSize(size)} · {zh ? '超大文件流式只读模式' : 'Streaming Huge-File Mode'}
          </span>
          <span className="chunk-pos">
            {formatSize(offset)} / {formatSize(size)} ({pct}%)
          </span>
        </div>
        <div className="diff-actions">
          <button type="button" className="mini-action" disabled={loading || offset === 0} onClick={() => void loadOffset(0)}>
            {zh ? '首页' : 'Start'}
          </button>
          <button
            type="button"
            className="mini-action"
            disabled={loading || offset === 0}
            onClick={() => void loadOffset(Math.max(0, offset - CHUNK_SIZE))}
          >
            <ChevronLeft size={13} /> {zh ? '上一页' : 'Prev'}
          </button>
          <button
            type="button"
            className="mini-action"
            disabled={loading || offset + CHUNK_SIZE >= size}
            onClick={() => void loadOffset(offset + CHUNK_SIZE)}
          >
            {zh ? '下一页' : 'Next'} <ChevronRight size={13} />
          </button>
          <button
            type="button"
            className="mini-action"
            disabled={loading}
            onClick={() => void loadOffset(Math.max(0, size - CHUNK_SIZE))}
          >
            {zh ? '尾部 (Tail)' : 'Tail'}
          </button>
        </div>
      </div>

      <div className="chunk-toolbar">
        <input
          className="lg-slider chunk-slider"
          type="range"
          min={0}
          max={Math.max(1, size - CHUNK_SIZE)}
          step={CHUNK_SIZE}
          value={Math.min(offset, Math.max(1, size - CHUNK_SIZE))}
          onChange={(e) => void loadOffset(Number(e.target.value))}
          title={zh ? '拖动跳转到文件任意位置' : 'Drag to seek anywhere in file'}
        />
        <div className="lg-input-shell chunk-search-shell">
          <Search size={13} className="lg-input-ic" />
          <input
            placeholder={zh ? 'Rust 极速流式搜索全文件…' : 'Stream-search entire file…'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void runSearch()
            }}
          />
          {query && (
            <button type="button" className="lg-inline-btn" onClick={() => { setQuery(''); setHits(null) }}>
              <X size={12} />
            </button>
          )}
        </div>
        <button type="button" className="lg-act-btn primary" disabled={searching} onClick={() => void runSearch()}>
          {searching ? (zh ? '搜索中…' : 'Searching…') : zh ? '全文件搜索' : 'Search All'}
        </button>
      </div>

      {hits && (
        <div className="chunk-hits">
          <div className="chunk-hits-head">
            <span>
              {zh
                ? `流式搜索命中 ${hits.length} 条（最多显示 200 条，点击跳转）`
                : `Found ${hits.length} hit(s) (max 200, click to jump)`}
            </span>
            <button type="button" className="mini-btn" onClick={() => setHits(null)}>
              <X size={12} />
            </button>
          </div>
          <div className="chunk-hits-list">
            {hits.length === 0 ? (
              <div className="results-empty">{zh ? '未找到匹配内容' : 'No matches found'}</div>
            ) : (
              hits.map((h, i) => (
                <button
                  key={`${h.byteOffset}-${i}`}
                  className="find-result-item"
                  onClick={() => void loadOffset(Math.max(0, h.byteOffset - 512))}
                >
                  <span className="res-loc">L{h.line}</span>
                  <span className="res-text">{h.preview}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <pre className="chunk-body">{loading ? (zh ? '正在加载分片…' : 'Loading chunk…') : text}</pre>
    </section>
  )
}
