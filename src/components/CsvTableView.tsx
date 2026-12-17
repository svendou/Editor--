import React, { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Search, Table2 } from 'lucide-react'
import {
  computeColumnStats,
  parseDelimitedTable,
  parseJsonLinesTable,
  serializeDelimitedTable,
  sortTableRows,
  tableToJson,
  tableToMarkdown,
  tableToSqlInsert,
} from '../lib/csvTable'

interface CsvTableViewProps {
  content: string
  fileName: string
  locale: 'zh' | 'en'
  onUpdateContent?: (nextContent: string) => void
  onExportTab?: (title: string, text: string, language: string) => void
  onNotify: (msg: string) => void
}

export const CsvTableView = React.memo(function CsvTableView({
  content,
  fileName,
  locale,
  onUpdateContent,
  onExportTab,
  onNotify,
}: CsvTableViewProps) {
  const zh = locale === 'zh'
  const [query, setQuery] = useState('')
  const [sortCol, setSortCol] = useState<number | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selectedCol, setSelectedCol] = useState<number | null>(null)
  const [limit, setLimit] = useState(200)
  const [editing, setEditing] = useState<{ row: number; col: number; val: string } | null>(null)

  const isJsonl = /\.(jsonl|ndjson)$/i.test(fileName)
  const table = useMemo(() => (isJsonl ? parseJsonLinesTable(content) : parseDelimitedTable(content, undefined, fileName)), [content, fileName, isJsonl])

  const indexedRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pairs = table.rows.map((cells, origIdx) => ({ cells, origIdx }))
    const filtered = q
      ? pairs.filter((p) => p.cells.some((cell) => cell.toLowerCase().includes(q)))
      : pairs
    if (sortCol === null) return filtered
    const sortedCells = sortTableRows(filtered.map((p) => p.cells), sortCol, sortDir)
    return sortedCells.map((cells) => ({
      cells,
      origIdx: table.rows.indexOf(cells),
    }))
  }, [table.rows, query, sortCol, sortDir])

  const colStats = useMemo(
    () => (selectedCol !== null ? computeColumnStats(indexedRows.map((r) => r.cells), selectedCol) : null),
    [indexedRows, selectedCol]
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

  const commitCellEdit = () => {
    if (!editing || !onUpdateContent) {
      setEditing(null)
      return
    }
    const nextRows = table.rows.map((r, i) =>
      i === editing.row ? r.map((c, j) => (j === editing.col ? editing.val : c)) : r
    )
    onUpdateContent(serializeDelimitedTable(table.headers, nextRows, table.delimiter))
    setEditing(null)
  }

  const baseName = fileName.replace(/\.(csv|tsv)$/i, '') || 'table'
  const currentRows = indexedRows.map((r) => r.cells)

  return (
    <section className="csv-view">
      <div className="csv-toolbar">
        <div className="csv-toolbar-left">
          <Table2 size={14} />
          <span className="csv-badge">
            {isJsonl ? 'JSONL' : table.delimiter === '\t' ? 'TSV' : 'CSV'} · {indexedRows.length} / {table.totalRows}{' '}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {onExportTab && table.headers.length > 0 && (
            <>
              <button
                type="button"
                className="mini-action"
                onClick={() => onExportTab(`${baseName}.json`, tableToJson(table.headers, currentRows), 'JSON')}
              >
                JSON
              </button>
              <button
                type="button"
                className="mini-action"
                onClick={() => onExportTab(`${baseName}.md`, tableToMarkdown(table.headers, currentRows), 'Markdown')}
              >
                Markdown
              </button>
              <button
                type="button"
                className="mini-action"
                onClick={() => onExportTab(`${baseName}.sql`, tableToSqlInsert(table.headers, currentRows, baseName), 'SQL')}
              >
                SQL
              </button>
            </>
          )}
          <div className="csv-search-wrap">
            <Search size={12} />
            <input
              className="csv-search-input"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setLimit(200)
              }}
              placeholder={zh ? '搜索任意单元格… (双击可编辑)' : 'Filter cells… (double-click to edit)'}
            />
          </div>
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
              {indexedRows.slice(0, limit).map((rowObj, rIdx) => (
                <tr key={rIdx}>
                  <td className="csv-rn">{rIdx + 1}</td>
                  {rowObj.cells.map((cell, cIdx) => {
                    const isEdit = editing && editing.row === rowObj.origIdx && editing.col === cIdx
                    return (
                      <td
                        key={cIdx}
                        className={selectedCol === cIdx ? 'selected' : ''}
                        title={zh ? '单击复制 · 双击编辑' : 'Click copy · Double-click edit'}
                        onClick={async () => {
                          if (isEdit) return
                          await navigator.clipboard.writeText(cell)
                          onNotify(zh ? '已复制单元格内容' : 'Copied cell')
                        }}
                        onDoubleClick={() => {
                          if (!onUpdateContent || isJsonl || rowObj.origIdx < 0) return
                          setEditing({ row: rowObj.origIdx, col: cIdx, val: cell })
                        }}
                      >
                        {isEdit ? (
                          <input
                            className="csv-cell-input"
                            autoFocus
                            value={editing.val}
                            onChange={(e) => setEditing({ ...editing, val: e.target.value })}
                            onBlur={commitCellEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                commitCellEdit()
                              } else if (e.key === 'Escape') {
                                setEditing(null)
                              }
                            }}
                          />
                        ) : (
                          cell
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {indexedRows.length > limit && (
          <div className="lg-load-more">
            <span>
              {zh
                ? `已显示 ${limit} / ${indexedRows.length} 行`
                : `Showing ${limit} / ${indexedRows.length} rows`}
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
