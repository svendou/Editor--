import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen, RefreshCw, X } from 'lucide-react'
import type { TreeEntry } from '../lib/tauri'

interface FileTreeProps {
  rootPath: string
  entries: TreeEntry[]
  activePath?: string
  locale: 'zh' | 'en'
  onOpenFile: (path: string) => void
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

function TreeNode({
  entry,
  depth,
  activePath,
  forceExpand,
  onOpenFile,
}: {
  entry: TreeEntry
  depth: number
  activePath?: string
  forceExpand: boolean
  onOpenFile: (path: string) => void
}) {
  const [expanded, setExpanded] = useState(depth < 1)
  const isOpen = forceExpand || expanded

  if (entry.isDir) {
    return (
      <div>
        <button
          className="tree-row"
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          onClick={() => setExpanded((v) => !v)}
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
            />
          ))}
      </div>
    )
  }

  return (
    <button
      className={'tree-row ' + (activePath === entry.path ? 'active' : '')}
      style={{ paddingLeft: `${22 + depth * 14}px` }}
      onClick={() => onOpenFile(entry.path)}
      title={entry.path}
    >
      <FileText size={12} className="tree-file-ic" />
      <span className="tree-name">{entry.name}</span>
    </button>
  )
}

export function FileTree({
  rootPath,
  entries,
  activePath,
  locale,
  onOpenFile,
  onPickFolder,
  onRefresh,
  onClose,
}: FileTreeProps) {
  const zh = locale === 'zh'
  const [filter, setFilter] = useState('')
  const rootName = rootPath ? rootPath.split(/[\\/]/).pop() || rootPath : zh ? '未打开文件夹' : 'No Folder'
  const filtered = useMemo(() => filterEntries(entries, filter.trim()), [entries, filter])

  return (
    <aside className="file-tree">
      <div className="tree-head">
        <span className="tree-title" title={rootPath}>
          {rootName}
        </span>
        <div className="tree-head-btns">
          <button className="mini-btn" title={zh ? '打开文件夹' : 'Open Folder'} onClick={onPickFolder}>
            <FolderOpen size={13} />
          </button>
          {rootPath && (
            <button className="mini-btn" title={zh ? '刷新' : 'Refresh'} onClick={onRefresh}>
              <RefreshCw size={12} />
            </button>
          )}
          <button className="mini-btn" title={zh ? '收起 (Ctrl+B)' : 'Hide (Ctrl+B)'} onClick={onClose}>
            <X size={13} />
          </button>
        </div>
      </div>

      {rootPath ? (
        <>
          <div className="tree-filter-wrap">
            <input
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
                />
              ))
            )}
          </div>
        </>
      ) : (
        <div className="tree-empty-state">
          <p>{zh ? '打开文件夹即可快速浏览并切换编辑文件' : 'Open a folder to browse files quickly'}</p>
          <button className="mini-action primary" onClick={onPickFolder}>
            {zh ? '打开文件夹…' : 'Open Folder…'}
          </button>
        </div>
      )}
    </aside>
  )
}
