import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FolderOpen,
  Replace,
  Search,
  X,
} from 'lucide-react'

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
  matchCount?: number
  currentMatch?: number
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

  let regexInvalid = false
  if (props.searchMode === 'regex' && props.findText.length > 0) {
    try {
      new RegExp(props.findText, props.dotAll ? 's' : '')
    } catch {
      regexInvalid = true
    }
  }

  const showLiveCount =
    props.findText.length > 0 &&
    activeTab !== 'files' &&
    typeof props.matchCount === 'number'

  return (
    <div
      className={'lg-find-dialog glass-float ' + (!focused && autoFade ? 'unfocused' : '')}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false)
        }
      }}
    >
      {/* Draggable macOS Liquid Glass Header */}
      <div
        className="lg-find-head"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          dragging.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y }
        }}
      >
        <div className="lg-seg-control" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'find'}
            className={activeTab === 'find' ? 'active' : ''}
            onClick={() => onTabChange('find')}
          >
            {zh ? '查找' : 'Find'}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'replace'}
            className={activeTab === 'replace' ? 'active' : ''}
            onClick={() => onTabChange('replace')}
          >
            {zh ? '替换' : 'Replace'}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'files'}
            className={activeTab === 'files' ? 'active' : ''}
            onClick={() => onTabChange('files')}
          >
            {zh ? '文件中查找' : 'In Files'}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'mark'}
            className={activeTab === 'mark' ? 'active' : ''}
            onClick={() => onTabChange('mark')}
          >
            {zh ? '标记' : 'Mark'}
          </button>
        </div>

        <div className="lg-find-head-right">
          <button
            type="button"
            className={'lg-icon-toggle ' + (autoFade ? 'active' : '')}
            title={zh ? '失焦时半透明' : 'Fade when unfocused'}
            onClick={() => setAutoFade((v) => !v)}
          >
            {autoFade ? <Eye size={13} /> : <EyeOff size={13} />}
          </button>
          <button
            type="button"
            className="mini-btn"
            title={zh ? '关闭 (Esc)' : 'Close (Esc)'}
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Inputs Area */}
      <div className="lg-find-body">
        <div className="lg-input-shell">
          <Search size={14} className="lg-input-ic" />
          <input
            ref={props.findInputRef}
            list="npp-find-history"
            placeholder={zh ? '输入查找内容…' : 'Find…'}
            value={props.findText}
            onChange={(e) => props.onFindTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (activeTab === 'files') props.onFindInFiles()
                else if (activeTab === 'mark') props.onMarkAll()
                else if (e.shiftKey) props.onFindPrev()
                else props.onFindNext()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                onClose()
              }
            }}
          />
          {regexInvalid ? (
            <span className="lg-match-badge empty" title={zh ? '正则表达式语法无效' : 'Invalid regular expression'}>
              {zh ? '正则错误' : 'Bad Regex'}
            </span>
          ) : showLiveCount ? (
            <span className={'lg-match-badge ' + (props.matchCount === 0 ? 'empty' : '')}>
              {props.matchCount === 0
                ? zh ? '无匹配' : '0'
                : `${props.currentMatch ?? 1} / ${props.matchCount}`}
            </span>
          ) : null}
          {props.findText && (
            <button
              type="button"
              className="lg-inline-btn"
              title={zh ? '清空' : 'Clear'}
              onClick={() => props.onFindTextChange('')}
            >
              <X size={12} />
            </button>
          )}
          {activeTab !== 'files' && (
            <div className="lg-step-btns">
              <button
                type="button"
                className="lg-inline-btn"
                title={zh ? '上一个 (Shift+Enter)' : 'Previous (Shift+Enter)'}
                onClick={props.onFindPrev}
              >
                <ChevronUp size={14} />
              </button>
              <button
                type="button"
                className="lg-inline-btn"
                title={zh ? '下一个 (Enter)' : 'Next (Enter)'}
                onClick={props.onFindNext}
              >
                <ChevronDown size={14} />
              </button>
            </div>
          )}
          <datalist id="npp-find-history">
            {props.findHistory.map((h) => (
              <option key={h} value={h} />
            ))}
          </datalist>
        </div>

        {(activeTab === 'replace' || activeTab === 'files') && (
          <div className="lg-input-shell">
            <Replace size={14} className="lg-input-ic" />
            <input
              ref={props.replaceInputRef}
              list="npp-replace-history"
              placeholder={zh ? '替换为…' : 'Replace with…'}
              value={props.replaceText}
              onChange={(e) => props.onReplaceTextChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (activeTab === 'replace') props.onReplaceOne()
                  else props.onReplaceInFiles()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  onClose()
                }
              }}
            />
            {props.replaceText && (
              <button
                type="button"
                className="lg-inline-btn"
                title={zh ? '清空' : 'Clear'}
                onClick={() => props.onReplaceTextChange('')}
              >
                <X size={12} />
              </button>
            )}
            <datalist id="npp-replace-history">
              {props.replaceHistory.map((h) => (
                <option key={h} value={h} />
              ))}
            </datalist>
          </div>
        )}

        {activeTab === 'files' && (
          <div className="lg-files-row">
            <div className="lg-input-shell lg-dir-shell">
              <FolderOpen size={13} className="lg-input-ic" />
              <input
                placeholder={zh ? '目标文件夹路径…' : 'Folder path…'}
                value={props.dirPath}
                onChange={(e) => props.onDirPathChange(e.target.value)}
              />
              <button
                type="button"
                className="lg-inline-btn"
                title={zh ? '选择文件夹' : 'Browse folder'}
                onClick={props.onPickFolder}
              >
                …
              </button>
            </div>
            <div className="lg-input-shell lg-filter-shell">
              <input
                placeholder={zh ? '过滤 (*.ts;*.md)' : 'Filter (*.ts;*.md)'}
                value={props.dirFilters}
                onChange={(e) => props.onDirFiltersChange(e.target.value)}
              />
            </div>
            <button
              type="button"
              className={'lg-chip ' + (props.includeSubdirs ? 'active' : '')}
              onClick={() => props.onIncludeSubdirsChange(!props.includeSubdirs)}
            >
              {zh ? '含子目录' : 'Subdirs'}
            </button>
          </div>
        )}

        {/* Mode Segmented Control + Liquid Glass Option Chips (Zero native checkboxes/radios!) */}
        <div className="lg-options-bar">
          <div className="lg-seg-control compact" title={zh ? '查找模式' : 'Search mode'}>
            <button
              type="button"
              className={props.searchMode === 'normal' ? 'active' : ''}
              onClick={() => props.onSearchModeChange('normal')}
            >
              {zh ? '普通' : 'Normal'}
            </button>
            <button
              type="button"
              className={props.searchMode === 'extended' ? 'active' : ''}
              onClick={() => props.onSearchModeChange('extended')}
              title={zh ? '支持 \\n \\r \\t \\0 转义' : 'Extended (\\n, \\r, \\t, \\0)'}
            >
              {zh ? '扩展 \\n' : 'Ext \\n'}
            </button>
            <button
              type="button"
              className={props.searchMode === 'regex' ? 'active' : ''}
              onClick={() => props.onSearchModeChange('regex')}
            >
              {zh ? '正则 .*' : 'Regex'}
            </button>
          </div>

          <div className="lg-chips">
            <button
              type="button"
              className={'lg-chip ' + (props.matchCase ? 'active' : '')}
              title={zh ? '区分大小写' : 'Match Case'}
              onClick={() => props.onMatchCaseChange(!props.matchCase)}
            >
              <span className="lg-chip-sym">Aa</span>
              <span>{zh ? '大小写' : 'Case'}</span>
            </button>
            <button
              type="button"
              className={'lg-chip ' + (props.wholeWord ? 'active' : '')}
              title={zh ? '全词匹配' : 'Whole Word'}
              onClick={() => props.onWholeWordChange(!props.wholeWord)}
            >
              <span className="lg-chip-sym">W</span>
              <span>{zh ? '全词' : 'Word'}</span>
            </button>
            {activeTab !== 'files' && (
              <button
                type="button"
                className={'lg-chip ' + (props.wrapAround ? 'active' : '')}
                title={zh ? '到达末尾后循环查找' : 'Wrap Around'}
                onClick={() => props.onWrapAroundChange(!props.wrapAround)}
              >
                <span>{zh ? '循环' : 'Wrap'}</span>
              </button>
            )}
            {(activeTab === 'find' || activeTab === 'replace') && (
              <button
                type="button"
                className={'lg-chip ' + (props.backward ? 'active' : '')}
                title={zh ? '向上反向查找' : 'Backward Direction'}
                onClick={() => props.onBackwardChange(!props.backward)}
              >
                <span>{zh ? '反向' : 'Back'}</span>
              </button>
            )}
            {activeTab !== 'files' && (
              <button
                type="button"
                className={'lg-chip ' + (props.inSelection ? 'active' : '')}
                title={zh ? '仅在选中范围内查找/替换' : 'In Selection'}
                onClick={() => props.onInSelectionChange(!props.inSelection)}
              >
                <span>{zh ? '选区内' : 'Selection'}</span>
              </button>
            )}
            {props.searchMode === 'regex' && (
              <button
                type="button"
                className={'lg-chip ' + (props.dotAll ? 'active' : '')}
                title={zh ? '. 匹配换行符 (dotAll)' : '. matches newline'}
                onClick={() => props.onDotAllChange(!props.dotAll)}
              >
                <span>{zh ? '. 换行' : 'DotAll'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Horizontal Footer Action Bar */}
      <div className="lg-find-foot">
        <span className="lg-find-status" title={props.statusText}>
          {props.statusText || (zh ? 'Enter 下一个 · Shift+Enter 上一个 · 拖动顶部可移动' : 'Enter next · Shift+Enter prev')}
        </span>
        <div className="lg-find-actions">
          {activeTab === 'find' && (
            <>
              <button type="button" className="lg-act-btn" onClick={props.onCount}>
                {zh ? '计数' : 'Count'}
              </button>
              <button type="button" className="lg-act-btn" onClick={props.onFindAllCurrent}>
                {zh ? '当前文件全部' : 'All Current'}
              </button>
              <button type="button" className="lg-act-btn" onClick={props.onFindAllOpenTabs}>
                {zh ? '所有标签' : 'All Tabs'}
              </button>
              <button type="button" className="lg-act-btn primary" onClick={props.onFindNext}>
                {zh ? '查找下一个' : 'Find Next'}
              </button>
            </>
          )}

          {activeTab === 'replace' && (
            <>
              <button type="button" className="lg-act-btn" onClick={props.onReplaceAllOpenTabs}>
                {zh ? '替换所有标签' : 'All Tabs'}
              </button>
              <button type="button" className="lg-act-btn" onClick={props.onReplaceAllCurrent}>
                {zh ? '全部替换' : 'Replace All'}
              </button>
              <button type="button" className="lg-act-btn" onClick={props.onReplaceOne}>
                {zh ? '替换' : 'Replace'}
              </button>
              <button type="button" className="lg-act-btn primary" onClick={props.onFindNext}>
                {zh ? '下一个' : 'Next'}
              </button>
            </>
          )}

          {activeTab === 'files' && (
            <>
              <button
                type="button"
                className="lg-act-btn"
                disabled={props.searchingDir}
                onClick={props.onReplaceInFiles}
              >
                {zh ? '文件中替换' : 'Replace in Files'}
              </button>
              <button
                type="button"
                className="lg-act-btn primary"
                disabled={props.searchingDir}
                onClick={props.onFindInFiles}
              >
                {props.searchingDir ? (zh ? '搜索中…' : 'Searching…') : zh ? '全部查找' : 'Find All'}
              </button>
            </>
          )}

          {activeTab === 'mark' && (
            <>
              <button type="button" className="lg-act-btn" onClick={props.onClearMarks}>
                {zh ? '清除标记' : 'Clear'}
              </button>
              <button type="button" className="lg-act-btn" onClick={props.onCopyMarked}>
                {zh ? '复制标记' : 'Copy Marked'}
              </button>
              <button type="button" className="lg-act-btn primary" onClick={props.onMarkAll}>
                {zh ? '标记全部' : 'Mark All'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
