import { Lock, Minus, Pin, Plus, Square, X } from 'lucide-react'
import type { Locale } from '../lib/i18n'
import {
  closeWindow,
  isTauri,
  minimizeWindow,
  startWindowDragging,
  toggleMaximizeWindow,
} from '../lib/tauri'
import type { Tab } from '../types/editor'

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
  return (
    <header
      className="tabstrip"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && e.button === 0) void startWindowDragging()
      }}
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget) void toggleMaximizeWindow()
      }}
    >
      {isTauri() && mac && (
        <div className="mac-lights">
          <button className="mac-dot red" title={labels.close} onClick={() => void closeWindow()} />
          <button className="mac-dot yellow" title={labels.minimize} onClick={() => void minimizeWindow()} />
          <button className="mac-dot green" title={labels.maximize} onClick={() => void toggleMaximizeWindow()} />
        </div>
      )}

      <img
        src={logoUrl}
        alt="Editor--"
        className="app-mark-img"
        draggable={false}
        title={`Editor-- v${appVersion}`}
        onMouseDown={(e) => {
          if (e.button === 0) void startWindowDragging()
        }}
      />

      <div
        ref={tabsScrollRef}
        className="tabs-scroll"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && e.button === 0) void startWindowDragging()
        }}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) onCreateTab()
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
      </div>

      {isTauri() && !mac && (
        <div className="win-controls">
          <button className="win-btn" title={labels.minimize} onClick={() => void minimizeWindow()}>
            <Minus size={13} />
          </button>
          <button className="win-btn" title={labels.maximize} onClick={() => void toggleMaximizeWindow()}>
            <Square size={11} />
          </button>
          <button className="win-btn close" title={labels.close} onClick={() => void closeWindow()}>
            <X size={13} />
          </button>
        </div>
      )}
    </header>
  )
}
