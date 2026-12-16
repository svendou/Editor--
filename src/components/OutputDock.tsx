import React from 'react'
import { X } from 'lucide-react'
import type { ScriptRunResult } from '../lib/tauri'
import type { SearchResultEntry } from '../lib/searchEngine'

interface OutputDockProps {
  locale: 'zh' | 'en'
  scriptOutput: { title: string; running: boolean; res?: ScriptRunResult; error?: string } | null
  onCloseScript: () => void
  onCopyScriptOutput: () => void
  searchResults: { title: string; items: SearchResultEntry[] } | null
  resultsHeight: number
  resultsLimit: number
  onResizeResults: (nextHeight: number) => void
  onLoadMoreResults: () => void
  onCopySearchResults: () => void
  onCloseSearchResults: () => void
  onJumpResult: (item: SearchResultEntry) => void
  labels: {
    copyResults: string
    close: string
    noMatches: string
  }
}

export const OutputDock = React.memo(function OutputDock({
  locale,
  scriptOutput,
  onCloseScript,
  onCopyScriptOutput,
  searchResults,
  resultsHeight,
  resultsLimit,
  onResizeResults,
  onLoadMoreResults,
  onCopySearchResults,
  onCloseSearchResults,
  onJumpResult,
  labels,
}: OutputDockProps) {
  return (
    <>
      {scriptOutput && (
        <section className="results-dock script-dock">
          <div className="results-dock-head">
            <span>
              {scriptOutput.title}
              {scriptOutput.running && (locale === 'zh' ? ' — 运行中…' : ' — Running…')}
              {scriptOutput.res && (
                <em className={'script-exit ' + (scriptOutput.res.exitCode === 0 ? 'ok' : 'fail')}>
                  exit {scriptOutput.res.exitCode} · {scriptOutput.res.durationMs}ms
                </em>
              )}
            </span>
            <div className="results-dock-actions">
              {scriptOutput.res && (
                <button type="button" className="mini-action" onClick={onCopyScriptOutput}>
                  {locale === 'zh' ? '复制输出' : 'Copy'}
                </button>
              )}
              <button type="button" className="mini-btn" onClick={onCloseScript}>
                <X size={13} />
              </button>
            </div>
          </div>
          <pre className="script-output-body">
            {scriptOutput.running ? (
              locale === 'zh' ? '正在执行脚本…' : 'Executing script…'
            ) : scriptOutput.error ? (
              <span className="script-err">{scriptOutput.error}</span>
            ) : (
              <>
                {scriptOutput.res?.stdout}
                {scriptOutput.res?.stderr && <span className="script-err">{scriptOutput.res.stderr}</span>}
                {!scriptOutput.res?.stdout && !scriptOutput.res?.stderr && (
                  <span className="script-empty">{locale === 'zh' ? '(无标准输出)' : '(no output)'}</span>
                )}
              </>
            )}
          </pre>
        </section>
      )}

      {searchResults && (
        <section className="results-dock" style={{ height: resultsHeight }}>
          <div
            className="results-resizer"
            onMouseDown={(e) => {
              e.preventDefault()
              const startY = e.clientY
              const startH = resultsHeight
              const onMove = (ev: MouseEvent) => {
                onResizeResults(Math.max(110, Math.min(460, startH + (startY - ev.clientY))))
              }
              const onUp = () => {
                window.removeEventListener('mousemove', onMove)
                window.removeEventListener('mouseup', onUp)
              }
              window.addEventListener('mousemove', onMove)
              window.addEventListener('mouseup', onUp)
            }}
          />
          <div className="results-dock-head">
            <span>{searchResults.title}</span>
            <div className="results-dock-actions">
              {searchResults.items.length > 0 && (
                <button type="button" className="mini-action" onClick={onCopySearchResults}>
                  {labels.copyResults}
                </button>
              )}
              <button type="button" className="mini-btn" title={labels.close} onClick={onCloseSearchResults}>
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="results-dock-list">
            {searchResults.items.length === 0 ? (
              <div className="results-empty">{labels.noMatches}</div>
            ) : (
              searchResults.items.slice(0, resultsLimit).map((item, idx) => (
                <button
                  key={`${item.path || item.tabId}-${item.from}-${idx}`}
                  type="button"
                  className="find-result-item"
                  onClick={() => onJumpResult(item)}
                >
                  <span className="res-loc">{item.name}:{item.line}</span>
                  <span className="res-text">{item.lineText}</span>
                </button>
              ))
            )}
            {searchResults.items.length > resultsLimit && (
              <div className="lg-load-more">
                <span>
                  {locale === 'zh'
                    ? `已显示 ${resultsLimit} / ${searchResults.items.length} 条结果`
                    : `Showing ${resultsLimit} of ${searchResults.items.length} results`}
                </span>
                <button type="button" className="lg-act-btn" onClick={onLoadMoreResults}>
                  {locale === 'zh' ? '加载更多 (+300)' : 'Load +300'}
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  )
})
