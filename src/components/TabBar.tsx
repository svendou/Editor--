import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Lock, Minus, Pin, Plus, Square, X } from 'lucide-react'
import type { Locale } from '../lib/i18n'
import {
  closeWindow,
  isTauri,
  isWindowMaximized,
  minimizeWindow,
  startWindowDragging,
  toggleMaximizeWindow,
} from '../lib/tauri'
import type { Tab } from '../types/editor'

function RestoreIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.25">
      <rect x="1.5" y="3.5" width="7" height="7" rx="1" />
      <path d="M3.5 3.5V2.2A.7.7 0 0 1 4.2 1.5H9.8A.7.7 0 0 1 10.5 2.2V7.8A.7.7 0 0 1 9.8 8.5H8.5" />
    </svg>
  )
}

interface TabBarProps {
  tabs: Tab[]
  activeId: string
  mac: boolean
  locale: Locale
  appVersion: string
  logoUrl: string
  tabsScrollRef: React.RefObject<HTMLDivElement | null>
  dragTabId: string | null
  renamingTabId: string | null
  renameVal: string
  labels: {
    close: string
    minimize: string
    maximize: string
    newTab: string
  }
  onSelectTab: (id: string) => void
  onCreateTab: () => void
  onRequestCloseTab: (id: string) => void
  onDragStart: (id: string) => void
  onDragOverTab: (id: string) => void
  onDragEnd: () => void
  onOpenTabCtxMenu: (x: number, y: number, tabId: string) => void
  onStartRename: (tab: Tab) => void
  onRenameValChange: (val: string) => void
  onCommitRename: (id: string) => void
  onCancelRename: () => void
}

export function TabBar({
  tabs,
  activeId,
  mac,
  locale,
  appVersion,
  logoUrl,
  tabsScrollRef,
  dragTabId,
  renamingTabId,
  renameVal,
  labels,
  onSelectTab,
  onCreateTab,
  onRequestCloseTab,
  onDragStart,
  onDragOverTab,
  onDragEnd,
  onOpenTabCtxMenu,
  onStartRename,
  onRenameValChange,
  onCommitRename,
  onCancelRename,
}: TabBarProps) {
  const [isMaximized, setIsMaximized] = useState(false)
  const [showTabList, setShowTabList] = useState(false)
  const [tabFilter, setTabFilter] = useState('')
  const tabListRef = useRef<HTMLDivElement>(null)

  const filteredTabs = useMemo(() => {
    const q = tabFilter.trim().toLowerCase()
    if (!q) return tabs
    return tabs.filter((tb) => tb.name.toLowerCase().includes(q) || (tb.path || '').toLowerCase().includes(q))
  }, [tabs, tabFilter])

  useEffect(() => {
    if (!showTabList) return
    const onDown = (ev: MouseEvent) => {
      if (tabListRef.current && !tabListRef.current.contains(ev.target as Node)) {
        setShowTabList(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [showTabList])

  const syncMaximized = useCallback(() => {
    if (!isTauri()) return
    void isWindowMaximized().then((m) => setIsMaximized(m))
  }, [])

  useEffect(() => {
    syncMaximized()
    if (!isTauri()) return
    let timer: number | null = null
    const onResize = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(syncMaximized, 80)
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [syncMaximized])

  const handleToggleMaximize = useCallback(async () => {
    const next = await toggleMaximizeWindow()
    setIsMaximized(next)
  }, [])

  const handleEmptyAreaMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget || e.button !== 0) return
    if (e.detail >= 2) {
      e.preventDefault()
      void handleToggleMaximize()
    } else {
      void startWindowDragging()
    }
  }

  return (
    <header
      className="tabstrip"
      onMouseDown={handleEmptyAreaMouseDown}
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget) void handleToggleMaximize()
      }}
    >
      {isTauri() && mac && (
        <div className="mac-lights">
          <button className="mac-dot red" title={labels.close} onClick={() => void closeWindow()} />
          <button className="mac-dot yellow" title={labels.minimize} onClick={() => void minimizeWindow()} />
          <button className="mac-dot green" title={labels.maximize} onClick={() => void handleToggleMaximize()} />
        </div>
      )}

      <img
        src={logoUrl}
        alt="Editor--"
        className="app-mark-img"
        draggable={false}
        title={`Editor-- v${appVersion}`}
        onMouseDown={(e) => {
          if (e.button === 0 && e.detail === 1) void startWindowDragging()
          else if (e.button === 0 && e.detail >= 2) void handleToggleMaximize()
        }}
      />

      <div
        ref={tabsScrollRef}
        className="tabs-scroll"
        onMouseDown={handleEmptyAreaMouseDown}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) void handleToggleMaximize()
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.currentTarget.scrollLeft += e.deltaY
          }
        }}
      >
        {tabs.map((tab) => (
          <div
            key={tab.id}
            role="tab"
            tabIndex={0}
            draggable
            aria-selected={tab.id === activeId}
            className={
              'tab ' +
              (tab.id === activeId ? 'active' : '') +
              (tab.pinned ? ' pinned' : '') +
              (dragTabId === tab.id ? ' dragging' : '')
            }
            onDragStart={() => onDragStart(tab.id)}
            onDragOver={(e) => {
              e.preventDefault()
              if (dragTabId && dragTabId !== tab.id) onDragOverTab(tab.id)
            }}
            onDragEnd={onDragEnd}
            onClick={() => onSelectTab(tab.id)}
            onContextMenu={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onOpenTabCtxMenu(
                Math.min(e.clientX, window.innerWidth - 200),
                Math.min(e.clientY, window.innerHeight - 190),
                tab.id
              )
            }}
            onMouseDown={(e) => {
              if (e.button === 1) {
                e.preventDefault()
                onRequestCloseTab(tab.id)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectTab(tab.id)
            }}
            title={tab.path || tab.name}
          >
            {tab.pinned && <Pin size={10} className="pin-ic" />}
            {tab.readOnly && <Lock size={10} className="ro-ic" />}
            {renamingTabId === tab.id ? (
              <input
                className="tab-rename-input"
                autoFocus
                value={renameVal}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onRenameValChange(e.target.value)}
                onBlur={() => onCommitRename(tab.id)}
                onKeyDown={(e) => {
                  e.stopPropagation()
                  if (e.key === 'Enter') onCommitRename(tab.id)
                  else if (e.key === 'Escape') onCancelRename()
                }}
              />
            ) : (
              <span
                className="tab-name"
                onDoubleClick={(e) => {
                  if (tab.path) return
                  e.stopPropagation()
                  onStartRename(tab)
                }}
                title={!tab.path ? (locale === 'zh' ? '双击重命名草稿标签' : 'Double-click to rename') : tab.path}
              >
                {tab.name}
              </span>
            )}
            {tab.dirty && <span className="dirty-dot" />}
            <button
              type="button"
              className="tab-close"
              title={labels.close}
              onClick={(e) => {
                e.stopPropagation()
                onRequestCloseTab(tab.id)
              }}
            >
              <X size={12} />
            </button>
          </div>
        ))}
        <button className="icon-btn new-tab" title={`${labels.newTab} (${mac ? '⌘N' : 'Ctrl+N'})`} onClick={onCreateTab}>
          <Plus size={14} />
        </button>
        {tabs.length >= 2 && (
          <div className="tab-switcher-wrap" ref={tabListRef}>
            <button
              type="button"
              className={'icon-btn new-tab' + (showTabList ? ' active' : '')}
              title={locale === 'zh' ? `所有标签 (${tabs.length})` : `All tabs (${tabs.length})`}
              onClick={() => {
                setShowTabList((v) => !v)
                setTabFilter('')
              }}
            >
              <ChevronDown size={13} />
            </button>
            {showTabList && (
              <div className="tab-switcher-pop glass-float" onMouseDown={(e) => e.stopPropagation()}>
                <input
                  className="tab-switcher-input"
                  autoFocus
                  value={tabFilter}
                  onChange={(e) => setTabFilter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowTabList(false)
                    else if (e.key === 'Enter' && filteredTabs[0]) {
                      onSelectTab(filteredTabs[0].id)
                      setShowTabList(false)
                    }
                  }}
                  placeholder={locale === 'zh' ? `筛选 ${tabs.length} 个已开标签…` : `Filter ${tabs.length} open tabs…`}
                />
                <div className="tab-switcher-list">
                  {filteredTabs.map((tb) => (
                    <button
                      key={tb.id}
                      type="button"
                      className={'tab-switcher-item' + (tb.id === activeId ? ' active' : '')}
                      onClick={() => {
                        onSelectTab(tb.id)
                        setShowTabList(false)
                      }}
                    >
                      <span className="ts-name">
                        {tb.pinned && <Pin size={10} style={{ marginRight: 4 }} />}
                        {tb.name}
                      </span>
                      {tb.dirty && <span className="dirty-dot" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {isTauri() && !mac && (
        <div className="win-controls">
          <button className="win-btn" title={labels.minimize} onClick={() => void minimizeWindow()}>
            <Minus size={13} />
          </button>
          <button
            className="win-btn"
            title={isMaximized ? (locale === 'zh' ? '还原' : 'Restore') : labels.maximize}
            onClick={() => void handleToggleMaximize()}
          >
            {isMaximized ? <RestoreIcon /> : <Square size={11} />}
          </button>
          <button className="win-btn close" title={labels.close} onClick={() => void closeWindow()}>
            <X size={13} />
          </button>
        </div>
      )}
    </header>
  )
}
