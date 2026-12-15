import { useEffect, useRef, useState } from 'react'
import { FolderOpen, X } from 'lucide-react'

export type FindTab = 'find' | 'replace' | 'files' | 'mark'
export type SearchMode = 'normal' | 'extended' | 'regex'

export interface FindDialogProps {
  open: boolean
  activeTab: FindTab
  onTabChange: (tab: FindTab) => void
  onClose: () => void
  locale: 'zh' | 'en'
  findText: string
  onFindTextChange: (val: string) => void
  replaceText: string
  onReplaceTextChange: (val: string) => void
  findHistory: string[]
  replaceHistory: string[]
  matchCase: boolean
  onMatchCaseChange: (v: boolean) => void
  wholeWord: boolean
  onWholeWordChange: (v: boolean) => void
  wrapAround: boolean
  onWrapAroundChange: (v: boolean) => void
  backward: boolean
  onBackwardChange: (v: boolean) => void
  inSelection: boolean
  onInSelectionChange: (v: boolean) => void
  searchMode: SearchMode
  onSearchModeChange: (m: SearchMode) => void
  dotAll: boolean
  onDotAllChange: (v: boolean) => void
  dirPath: string
  onDirPathChange: (v: string) => void
  dirFilters: string
  onDirFiltersChange: (v: string) => void
  includeSubdirs: boolean
  onIncludeSubdirsChange: (v: boolean) => void
  onPickFolder: () => void
  onFindNext: () => void
  onFindPrev: () => void
  onCount: () => void
  onFindAllCurrent: () => void
  onFindAllOpenTabs: () => void
  onReplaceOne: () => void
  onReplaceAllCurrent: () => void
  onReplaceAllOpenTabs: () => void
  onFindInFiles: () => void
  onReplaceInFiles: () => void
  onMarkAll: () => void
  onClearMarks: () => void
  onCopyMarked: () => void
  statusText: string
  searchingDir: boolean
  findInputRef: React.RefObject<HTMLInputElement | null>
  replaceInputRef: React.RefObject<HTMLInputElement | null>
}

export function FindDialog(props: FindDialogProps) {
  const { open, activeTab, onTabChange, onClose, locale } = props
  const zh = locale === 'zh'
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [focused, setFocused] = useState(true)
  const [autoFade, setAutoFade] = useState(true)
  const dragging = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return
      setPos({
        x: dragging.current.origX + (e.clientX - dragging.current.startX),
        y: dragging.current.origY + (e.clientY - dragging.current.startY),
      })
    }
    const onUp = () => {
      dragging.current = null
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  if (!open) return null

  return (
    <div
      className={'npp-find-dialog glass-float ' + (!focused && autoFade ? 'unfocused' : '')}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false)
        }
      }}
    >
      {/* Draggable header + 4 Notepad++ tabs */}
      <div
        className="npp-find-header"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          dragging.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y }
        }}
      >
        <div className="npp-find-tabs">
          <button className={activeTab === 'find' ? 'active' : ''} onClick={() => onTabChange('find')}>
            {zh ? '查找' : 'Find'}
          </button>
          <button className={activeTab === 'replace' ? 'active' : ''} onClick={() => onTabChange('replace')}>
            {zh ? '替换' : 'Replace'}
          </button>
          <button className={activeTab === 'files' ? 'active' : ''} onClick={() => onTabChange('files')}>
            {zh ? '文件中查找' : 'Find in Files'}
          </button>
          <button className={activeTab === 'mark' ? 'active' : ''} onClick={() => onTabChange('mark')}>
            {zh ? '标记' : 'Mark'}
          </button>
        </div>
        <button className="mini-btn" title={zh ? '关闭 (Esc)' : 'Close (Esc)'} onClick={onClose}>
          <X size={14} />
        </button>
      </div>

      {/* Body: Left inputs & options + Right action buttons */}
      <div className="npp-find-body">
        <div className="npp-find-left">
          <div className="npp-field">
            <label>{zh ? '查找目标:' : 'Find what:'}</label>
            <input
              ref={props.findInputRef}
              list="npp-find-history"
              value={props.findText}
              onChange={(e) => props.onFindTextChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (activeTab === 'files') props.onFindInFiles()
                  else if (activeTab === 'mark') props.onMarkAll()
                  else if (e.shiftKey) props.onFindPrev()
                  else props.onFindNext()
                }
              }}
            />
            <datalist id="npp-find-history">
              {props.findHistory.map((h) => (
                <option key={h} value={h} />
              ))}
            </datalist>
          </div>

          {(activeTab === 'replace' || activeTab === 'files') && (
            <div className="npp-field">
              <label>{zh ? '替换为:' : 'Replace with:'}</label>
              <input
                ref={props.replaceInputRef}
                list="npp-replace-history"
                value={props.replaceText}
                onChange={(e) => props.onReplaceTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && activeTab === 'replace') props.onReplaceOne()
                }}
              />
              <datalist id="npp-replace-history">
                {props.replaceHistory.map((h) => (
                  <option key={h} value={h} />
                ))}
              </datalist>
            </div>
          )}

          {activeTab === 'files' && (
            <>
              <div className="npp-field">
                <label>{zh ? '文件过滤:' : 'Filters:'}</label>
                <input
                  placeholder="*.* / *.ts *.py *.md"
                  value={props.dirFilters}
                  onChange={(e) => props.onDirFiltersChange(e.target.value)}
                />
              </div>
              <div className="npp-field">
                <label>{zh ? '目录:' : 'Directory:'}</label>
                <div className="npp-dir-row">
                  <input
                    placeholder={zh ? '选择要搜索的文件夹…' : 'Select folder…'}
                    value={props.dirPath}
                    onChange={(e) => props.onDirPathChange(e.target.value)}
                  />
                  <button className="mini-action" title={zh ? '浏览目录' : 'Browse'} onClick={props.onPickFolder}>
                    <FolderOpen size={13} />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Checkboxes + Search Modes */}
          <div className="npp-options-grid">
            <div className="npp-checks">
              {activeTab !== 'files' && (
                <label className="npp-check">
                  <input
                    type="checkbox"
                    checked={props.backward}
                    onChange={(e) => props.onBackwardChange(e.target.checked)}
                  />
                  <span>{zh ? '反向查找' : 'Backward direction'}</span>
                </label>
              )}
              <label className="npp-check">
                <input
                  type="checkbox"
                  checked={props.wholeWord}
                  onChange={(e) => props.onWholeWordChange(e.target.checked)}
                />
                <span>{zh ? '全词匹配' : 'Match whole word only'}</span>
              </label>
              <label className="npp-check">
                <input
                  type="checkbox"
                  checked={props.matchCase}
                  onChange={(e) => props.onMatchCaseChange(e.target.checked)}
                />
                <span>{zh ? '匹配大小写' : 'Match case'}</span>
              </label>
              {activeTab !== 'files' ? (
                <label className="npp-check">
                  <input
                    type="checkbox"
                    checked={props.wrapAround}
                    onChange={(e) => props.onWrapAroundChange(e.target.checked)}
                  />
                  <span>{zh ? '循环查找' : 'Wrap around'}</span>
                </label>
              ) : (
                <label className="npp-check">
                  <input
                    type="checkbox"
                    checked={props.includeSubdirs}
                    onChange={(e) => props.onIncludeSubdirsChange(e.target.checked)}
                  />
                  <span>{zh ? '包含子目录' : 'In all sub-folders'}</span>
                </label>
              )}
              {activeTab !== 'files' && (
                <label className="npp-check">
                  <input
                    type="checkbox"
                    checked={props.inSelection}
                    onChange={(e) => props.onInSelectionChange(e.target.checked)}
                  />
                  <span>{zh ? '选取范围内' : 'In selection'}</span>
                </label>
              )}
            </div>

            <div className="npp-mode-box">
              <div className="npp-box-title">{zh ? '查找模式' : 'Search Mode'}</div>
              <label className="npp-radio">
                <input
                  type="radio"
                  name="npp-mode"
                  checked={props.searchMode === 'normal'}
                  onChange={() => props.onSearchModeChange('normal')}
                />
                <span>{zh ? '普通' : 'Normal'}</span>
              </label>
              <label className="npp-radio">
                <input
                  type="radio"
                  name="npp-mode"
                  checked={props.searchMode === 'extended'}
                  onChange={() => props.onSearchModeChange('extended')}
                />
                <span>{zh ? '扩展 (\\n, \\r, \\t, \\0)' : 'Extended (\\n, \\r, \\t)'}</span>
              </label>
              <div className="npp-regex-row">
                <label className="npp-radio">
                  <input
                    type="radio"
                    name="npp-mode"
                    checked={props.searchMode === 'regex'}
                    onChange={() => props.onSearchModeChange('regex')}
                  />
                  <span>{zh ? '正则表达式' : 'Regular expression'}</span>
                </label>
                <label className={'npp-check ' + (props.searchMode !== 'regex' ? 'disabled' : '')}>
                  <input
                    type="checkbox"
                    disabled={props.searchMode !== 'regex'}
                    checked={props.dotAll}
                    onChange={(e) => props.onDotAllChange(e.target.checked)}
                  />
                  <span>{zh ? '. 匹配换行' : '. matches newline'}</span>
                </label>
              </div>
              <label className="npp-check fade-opt">
                <input
                  type="checkbox"
                  checked={autoFade}
                  onChange={(e) => setAutoFade(e.target.checked)}
                />
                <span>{zh ? '失去焦点后半透明' : 'Transparent on blur'}</span>
              </label>
            </div>
          </div>
        </div>

        {/* Right vertical action buttons (classic Notepad++ workflow) */}
        <div className="npp-find-actions">
          {activeTab === 'find' && (
            <>
              <button className="npp-btn primary" onClick={props.onFindNext}>
                {zh ? '查找下一个' : 'Find Next'}
              </button>
              <button className="npp-btn" onClick={props.onCount}>
                {zh ? '计数' : 'Count'}
              </button>
              <button className="npp-btn" onClick={props.onFindAllCurrent}>
                {zh ? '在当前文件中查找' : 'Find All in Current'}
              </button>
              <button className="npp-btn" onClick={props.onFindAllOpenTabs}>
                {zh ? '查找所有打开文件' : 'Find All in Open Tabs'}
              </button>
              <button className="npp-btn" onClick={onClose}>
                {zh ? '关闭' : 'Close'}
              </button>
            </>
          )}

          {activeTab === 'replace' && (
            <>
              <button className="npp-btn primary" onClick={props.onFindNext}>
                {zh ? '查找下一个' : 'Find Next'}
              </button>
              <button className="npp-btn" onClick={props.onReplaceOne}>
                {zh ? '替换' : 'Replace'}
              </button>
              <button className="npp-btn" onClick={props.onReplaceAllCurrent}>
                {zh ? '全部替换' : 'Replace All'}
              </button>
              <button className="npp-btn" onClick={props.onReplaceAllOpenTabs}>
                {zh ? '替换所有打开文件' : 'Replace All in Open'}
              </button>
              <button className="npp-btn" onClick={onClose}>
                {zh ? '关闭' : 'Close'}
              </button>
            </>
          )}

          {activeTab === 'files' && (
            <>
              <button
                className="npp-btn primary"
                disabled={props.searchingDir}
                onClick={props.onFindInFiles}
              >
                {props.searchingDir ? (zh ? '搜索中…' : 'Searching…') : zh ? '全部查找' : 'Find All'}
              </button>
              <button
                className="npp-btn"
                disabled={props.searchingDir}
                onClick={props.onReplaceInFiles}
              >
                {zh ? '在文件中替换' : 'Replace in Files'}
              </button>
              <button className="npp-btn" onClick={onClose}>
                {zh ? '关闭' : 'Close'}
              </button>
            </>
          )}

          {activeTab === 'mark' && (
            <>
              <button className="npp-btn primary" onClick={props.onMarkAll}>
                {zh ? '标记全部' : 'Mark All'}
              </button>
              <button className="npp-btn" onClick={props.onClearMarks}>
                {zh ? '清除所有标记' : 'Clear all marks'}
              </button>
              <button className="npp-btn" onClick={props.onCopyMarked}>
                {zh ? '复制标记文本' : 'Copy Marked Text'}
              </button>
              <button className="npp-btn" onClick={onClose}>
                {zh ? '关闭' : 'Close'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Dialog status footer */}
      <div className="npp-find-status">
        {props.statusText || (zh ? '提示：可拖动顶部栏移动窗口' : 'Tip: Drag header to move dialog')}
      </div>
    </div>
  )
}
