import React, { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Search, Table2 } from 'lucide-react'
import { computeColumnStats, parseDelimitedTable, sortTableRows } from '../lib/csvTable'

interface CsvTableViewProps {
  content: string
  fileName: string
  locale: 'zh' | 'en'
  onNotify: (msg: string) => void
}

export const CsvTableView = React.memo(function CsvTableView({
  content,
  fileName,
  locale,
  onNotify,
}: CsvTableViewProps) {
  const zh = locale === 'zh'
  const [query, setQuery] = useState('')
  const [sortCol, setSortCol] = useState<number | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selectedCol, setSelectedCol] = useState<number | null>(null)
  const [limit, setLimit] = useState(200)

  const table = useMemo(() => parseDelimitedTable(content, undefined, fileName), [content, fileName])

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = q
      ? table.rows.filter((r) => r.some((cell) => cell.toLowerCase().includes(q)))
      : table.rows
    if (sortCol === null) return base
    return sortTableRows(base, sortCol, sortDir)
  }, [table.rows, query, sortCol, sortDir])

  const colStats = useMemo(
    () => (selectedCol !== null ? computeColumnStats(filteredRows, selectedCol) : null),
    [filteredRows, selectedCol]
  )

  const handleHeaderClick = (colIdx: number) => {
    setSelectedCol(colIdx)
    if (sortCol === colIdx) {
      if (sortDir === 'asc') setSortDir('desc')
      else {
        setSortCol(null)
        setSortDir('asc')
      }
    } else {
      setSortCol(colIdx)
      setSortDir('asc')
    }
  }

  return (
    <section className="csv-view">
      <div className="csv-toolbar">
        <div className="csv-toolbar-left">
          <Table2 size={14} />
          <span className="csv-badge">
            {table.delimiter === '\t' ? 'TSV' : 'CSV'} · {filteredRows.length} / {table.totalRows}{' '}
            {zh ? '行' : 'rows'} · {table.headers.length} {zh ? '列' : 'cols'}
          </span>
          {colStats && selectedCol !== null && (
            <button
              type="button"
              className="csv-stats-pill"
              title={zh ? '点击复制总和' : 'Click to copy sum'}
              onClick={async () => {
                await navigator.clipboard.writeText(String(colStats.sum))
                onNotify(zh ? `已复制列总和：${colStats.sum}` : `Copied sum: ${colStats.sum}`)
              }}
            >
              {table.headers[selectedCol]}: Σ {colStats.sum} · μ {colStats.avg} · [{colStats.min} ~ {colStats.max}]
            </button>
          )}
        </div>
        <div className="csv-search-wrap">
          <Search size={12} />
          <input
            className="csv-search-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(200)
            }}
            placeholder={zh ? '搜索任意单元格…' : 'Filter table rows…'}
          />
        </div>
      </div>

      <div className="csv-scroll">
        {table.headers.length === 0 ? (
          <div className="clip-empty">{zh ? '空表格' : 'Empty table'}</div>
        ) : (
          <table className="csv-table">
            <thead>
              <tr>
                <th className="csv-rn">#</th>
                {table.headers.map((h, i) => (
                  <th
                    key={`${i}-${h}`}
                    className={selectedCol === i ? 'selected' : ''}
                    onClick={() => handleHeaderClick(i)}
                    title={zh ? '点击排序并统计数值列' : 'Click to sort & compute column stats'}
                  >
                    <span className="csv-th-inner">
                      <span>{h || `Col ${i + 1}`}</span>
                      {sortCol === i && (sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.slice(0, limit).map((row, rIdx) => (
                <tr key={rIdx}>
                  <td className="csv-rn">{rIdx + 1}</td>
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={selectedCol === cIdx ? 'selected' : ''}
                      title={zh ? '点击复制单元格' : 'Click to copy cell'}
                      onClick={async () => {
                        await navigator.clipboard.writeText(cell)
                        onNotify(zh ? '已复制单元格内容' : 'Copied cell')
                      }}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {filteredRows.length > limit && (
          <div className="lg-load-more">
            <span>
              {zh
                ? `已显示 ${limit} / ${filteredRows.length} 行`
                : `Showing ${limit} / ${filteredRows.length} rows`}
            </span>
            <button type="button" className="lg-act-btn" onClick={() => setLimit((v) => v + 300)}>
              {zh ? '加载更多 (+300)' : 'Load +300'}
            </button>
          </div>
        )}
      </div>
    </section>
  )
})
