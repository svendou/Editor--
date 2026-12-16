import { useEffect, useMemo, useState } from 'react'
import { Bookmark, ChevronDown, ChevronRight, FileText, Folder, FolderOpen, Hash, RefreshCw, X } from 'lucide-react'
import type { DocSymbol } from '../lib/extractSymbols'
import { createFsEntry, deleteFsEntry, isTauri, renameFsEntry, type TreeEntry } from '../lib/tauri'

interface FileTreeProps {
  rootPath: string
  entries: TreeEntry[]
  activePath?: string
  symbols: DocSymbol[]
  bookmarks: number[]
  gitRoot?: string
  gitFiles?: Record<string, string>
  locale: 'zh' | 'en'
  onOpenFile: (path: string) => void
  onJumpLine: (line: number) => void
  onPickFolder: () => void
  onRefresh: () => void
  onClose: () => void
}

function filterEntries(entries: TreeEntry[], q: string): TreeEntry[] {
  if (!q) return entries
  const lower = q.toLowerCase()
  const out: TreeEntry[] = []
  for (const e of entries) {
    if (e.isDir) {
      const sub = filterEntries(e.children, q)
      if (sub.length > 0 || e.name.toLowerCase().includes(lower)) {
        out.push({ ...e, children: sub })
      }
    } else if (e.name.toLowerCase().includes(lower)) {
      out.push(e)
    }
  }
  return out
}

function parentOf(path: string): string {
  const sep = path.includes('\\') ? '\\' : '/'
  const idx = path.lastIndexOf(sep)
  return idx > 0 ? path.slice(0, idx) : path
}

function TreeNode({
  entry,
  depth,
  activePath,
  forceExpand,
  onOpenFile,
  onContext,
  gitRoot,
  gitFiles,
}: {
  entry: TreeEntry
  depth: number
  activePath?: string
  forceExpand: boolean
  onOpenFile: (path: string) => void
  onContext: (e: React.MouseEvent, entry: TreeEntry) => void
  gitRoot?: string
  gitFiles?: Record<string, string>
}) {
  const [expanded, setExpanded] = useState(depth < 1)
  const isOpen = forceExpand || expanded

  if (entry.isDir) {
    return (
      <div>
        <button
          className="tree-row tree-dir"
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          onClick={() => setExpanded((v) => !v)}
          onContextMenu={(e) => onContext(e, entry)}
          title={entry.path}
        >
          {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          {isOpen ? <FolderOpen size={13} className="tree-folder-ic" /> : <Folder size={13} className="tree-folder-ic" />}
          <span className="tree-name">{entry.name}</span>
        </button>
        {isOpen &&
          entry.children.map((child) => (
            <TreeNode
              key={child.path}
              entry={child}
              depth={depth + 1}
              activePath={activePath}
              forceExpand={forceExpand}
              onOpenFile={onOpenFile}
              onContext={onContext}
              gitRoot={gitRoot}
              gitFiles={gitFiles}
            />
          ))}
      </div>
    )
  }

  let gitBadge = ''
  if (gitRoot && gitFiles) {
    const norm = entry.path.replace(/\\/g, '/').toLowerCase()
    const rootLow = gitRoot.replace(/\\/g, '/').toLowerCase()
    if (norm.startsWith(rootLow + '/')) {
      gitBadge = gitFiles[norm.slice(rootLow.length + 1)] ?? ''
    }
  }

  return (
    <button
      className={'tree-row tree-file ' + (activePath === entry.path ? 'active' : '')}
      style={{ paddingLeft: `${22 + depth * 14}px` }}
      onClick={() => onOpenFile(entry.path)}
      onContextMenu={(e) => onContext(e, entry)}
      title={entry.path}
    >
      <FileText size={12} className="tree-file-ic" />
      <span className="tree-name">{entry.name}</span>
      {gitBadge && <span className={'git-badge git-' + gitBadge.toLowerCase()}>{gitBadge}</span>}
    </button>
  )
}

export function FileTree({
  rootPath,
  entries,
  activePath,
  symbols,
  bookmarks,
  gitRoot,
  gitFiles,
  locale,
  onOpenFile,
  onJumpLine,
  onPickFolder,
  onRefresh,
  onClose,
}: FileTreeProps) {
  const zh = locale === 'zh'
  const [tab, setTab] = useState<'files' | 'outline'>('files')
  const [filter, setFilter] = useState('')
  const [outlineFilter, setOutlineFilter] = useState('')
  const [ctx, setCtx] = useState<{ x: number; y: number; entry: TreeEntry } | null>(null)
  const [dialog, setDialog] = useState<
    | { kind: 'newFile' | 'newFolder'; parentDir: string }
    | { kind: 'rename'; entry: TreeEntry }
    | { kind: 'delete'; entry: TreeEntry }
    | null
  >(null)
  const [inputVal, setInputVal] = useState('')
  const [errMsg, setErrMsg] = useState('')

  useEffect(() => {
    if (!ctx) return
    const close = () => setCtx(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [ctx])

  const filtered = useMemo(() => filterEntries(entries, filter.trim()), [entries, filter])
  const folderName = rootPath ? rootPath.split(/[\\/]/).filter(Boolean).pop() || rootPath : ''

  const handleContext = (e: React.MouseEvent, entry: TreeEntry) => {
    e.preventDefault()
    e.stopPropagation()
    setCtx({
      x: Math.min(e.clientX, window.innerWidth - 190),
      y: Math.min(e.clientY, window.innerHeight - 190),
      entry,
    })
  }

  const submitDialog = async () => {
    if (!dialog || !isTauri()) return
    setErrMsg('')
    try {
      if (dialog.kind === 'newFile' || dialog.kind === 'newFolder') {
        const created = await createFsEntry(dialog.parentDir, inputVal, dialog.kind === 'newFolder')
        setDialog(null)
        onRefresh()
        if (dialog.kind === 'newFile') onOpenFile(created)
      } else if (dialog.kind === 'rename') {
        await renameFsEntry(dialog.entry.path, inputVal)
        setDialog(null)
        onRefresh()
      } else if (dialog.kind === 'delete') {
        await deleteFsEntry(dialog.entry.path)
        setDialog(null)
        onRefresh()
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <aside className="file-tree">
      <div className="tree-header">
        <div className="sidebar-tabs">
          <button className={tab === 'files' ? 'active' : ''} onClick={() => setTab('files')}>
            {zh ? '文件' : 'Files'}
          </button>
          <button className={tab === 'outline' ? 'active' : ''} onClick={() => setTab('outline')}>
            {zh ? '大纲' : 'Outline'}
          </button>
        </div>
        <div className="tree-actions">
          {tab === 'files' && rootPath && (
            <button className="mini-btn" title={zh ? '刷新目录' : 'Refresh'} onClick={onRefresh}>
              <RefreshCw size={12} />
            </button>
          )}
          {tab === 'files' && (
            <button className="mini-btn" title={zh ? '切换文件夹' : 'Open Folder'} onClick={onPickFolder}>
              <FolderOpen size={12} />
            </button>
          )}
          <button className="mini-btn" title={zh ? '关闭侧边栏' : 'Close Sidebar'} onClick={onClose}>
            <X size={13} />
          </button>
        </div>
      </div>

      {tab === 'files' ? (
        rootPath ? (
          <>
            <div className="tree-subbar" title={rootPath}>{folderName}</div>
            <div className="tree-filter-wrap">
              <input
                className="tree-filter"
                placeholder={zh ? '过滤文件名…' : 'Filter files…'}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
            <div className="tree-list">
              {filtered.length === 0 ? (
                <div className="tree-empty">{zh ? '无匹配文件' : 'No matching files'}</div>
              ) : (
                filtered.map((entry) => (
                  <TreeNode
                    key={entry.path}
                    entry={entry}
                    depth={0}
                    activePath={activePath}
                    forceExpand={filter.trim().length > 0}
                    onOpenFile={onOpenFile}
                    onContext={handleContext}
                    gitRoot={gitRoot}
                    gitFiles={gitFiles}
                  />
                ))
              )}
            </div>
          </>
        ) : (
          <div className="tree-empty-state">
            <p>{zh ? '打开文件夹即可快速浏览并切换编辑文件' : 'Open a folder to browse files quickly'}</p>
            <button type="button" className="lg-act-btn primary" onClick={onPickFolder}>
              {zh ? '打开文件夹…' : 'Open Folder…'}
            </button>
          </div>
        )
      ) : (
        <div className="tree-list">
          {bookmarks.length > 0 && (
            <div className="outline-group">
              <div className="outline-section-title">
                <Bookmark size={11} /> {zh ? `书签 (${bookmarks.length})` : `Bookmarks (${bookmarks.length})`}
              </div>
              {bookmarks.map((ln) => (
                <button key={`bm-${ln}`} className="tree-row outline-row" onClick={() => onJumpLine(ln)}>
                  <em className="outline-badge">BM</em>
                  <span className="tree-name">{zh ? `第 ${ln} 行` : `Line ${ln}`}</span>
                </button>
              ))}
            </div>
          )}
          {symbols.length > 6 && (
            <div className="tree-filter-wrap">
              <input
                className="tree-filter"
                placeholder={zh ? '过滤符号 / 标题…' : 'Filter symbols…'}
                value={outlineFilter}
                onChange={(e) => setOutlineFilter(e.target.value)}
              />
            </div>
          )}
          <div className="outline-section-title">
            <Hash size={11} /> {zh ? `文档大纲 (${symbols.length})` : `Symbols (${symbols.length})`}
          </div>
          {symbols.length === 0 ? (
            <div className="tree-empty">{zh ? '当前文档暂无可提取符号' : 'No symbols found'}</div>
          ) : (
            symbols
              .filter((sym) => !outlineFilter.trim() || sym.name.toLowerCase().includes(outlineFilter.trim().toLowerCase()))
              .map((sym, idx) => {
                const indent = sym.kind === 'H2' ? 12 : sym.kind === 'H3' ? 22 : sym.kind === 'H4' ? 32 : 0
                return (
                  <button
                    key={`${sym.line}-${idx}`}
                    className="tree-row outline-row"
                    style={{ paddingLeft: `${10 + indent}px` }}
                    onClick={() => onJumpLine(sym.line)}
                    title={`L${sym.line}: ${sym.name}`}
                  >
                    <em className="outline-badge">{sym.kind}</em>
                    <span className="tree-name">{sym.name}</span>
                    <span className="outline-ln">L{sym.line}</span>
                  </button>
                )
              })
          )}
        </div>
      )}

      {ctx && (
        <div
          className="ctx-menu glass-float"
          style={{ left: ctx.x, top: ctx.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              const parentDir = ctx.entry.isDir ? ctx.entry.path : parentOf(ctx.entry.path)
              setCtx(null)
              setErrMsg('')
              setInputVal('')
              setDialog({ kind: 'newFile', parentDir })
            }}
          >
            <span>{zh ? '新建文件…' : 'New File…'}</span>
          </button>
          <button
            onClick={() => {
              const parentDir = ctx.entry.isDir ? ctx.entry.path : parentOf(ctx.entry.path)
              setCtx(null)
              setErrMsg('')
              setInputVal('')
              setDialog({ kind: 'newFolder', parentDir })
            }}
          >
            <span>{zh ? '新建文件夹…' : 'New Folder…'}</span>
          </button>
          <div className="pop-sep" />
          <button
            onClick={() => {
              const target = ctx.entry
              setCtx(null)
              setErrMsg('')
              setInputVal(target.name)
              setDialog({ kind: 'rename', entry: target })
            }}
          >
            <span>{zh ? '重命名…' : 'Rename…'}</span>
          </button>
          <button
            onClick={async () => {
              const rel =
                rootPath && ctx.entry.path.startsWith(rootPath)
                  ? ctx.entry.path.slice(rootPath.length).replace(/^[\\/]/, '')
                  : ctx.entry.path
              setCtx(null)
              await navigator.clipboard.writeText(rel)
            }}
          >
            <span>{zh ? '复制相对路径' : 'Copy Relative Path'}</span>
          </button>
          <div className="pop-sep" />
          <button
            onClick={() => {
              const target = ctx.entry
              setCtx(null)
              setErrMsg('')
              setDialog({ kind: 'delete', entry: target })
            }}
          >
            <span style={{ color: '#fb7185' }}>{zh ? '删除…' : 'Delete…'}</span>
          </button>
        </div>
      )}

      {dialog && (
        <div className="modal-backdrop" onMouseDown={() => setDialog(null)}>
          <div className="modal-card lg-compact-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
            <div className="settings-head">
              <div className="modal-title">
                {dialog.kind === 'newFile'
                  ? zh ? '新建文件' : 'New File'
                  : dialog.kind === 'newFolder'
                    ? zh ? '新建文件夹' : 'New Folder'
                    : dialog.kind === 'rename'
                      ? zh ? '重命名' : 'Rename'
                      : zh ? '确认删除' : 'Confirm Delete'}
              </div>
              <button type="button" className="mini-btn" onClick={() => setDialog(null)}><X size={14} /></button>
            </div>
            {dialog.kind === 'delete' ? (
              <p className="modal-desc">
                {zh
                  ? `确定要永久删除 “${dialog.entry.name}” 吗？此操作无法撤销。`
                  : `Permanently delete "${dialog.entry.name}"? This cannot be undone.`}
              </p>
            ) : (
              <div className="lg-goto-row">
                <div className="lg-input-shell" style={{ flex: 1 }}>
                  <input
                    autoFocus
                    placeholder={zh ? '输入名称…' : 'Enter name…'}
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void submitDialog()
                      else if (e.key === 'Escape') setDialog(null)
                    }}
                  />
                </div>
              </div>
            )}
            {errMsg && <p className="modal-desc" style={{ color: '#fb7185', marginTop: 6 }}>{errMsg}</p>}
            <div className="modal-actions" style={{ marginTop: 12 }}>
              <button type="button" className="lg-act-btn" onClick={() => setDialog(null)}>
                {zh ? '取消' : 'Cancel'}
              </button>
              <button
                type="button"
                className={'lg-act-btn ' + (dialog.kind === 'delete' ? 'danger' : 'primary')}
                onClick={() => void submitDialog()}
              >
                {dialog.kind === 'delete' ? (zh ? '删除' : 'Delete') : zh ? '确定' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}
