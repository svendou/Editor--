import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Braces, ChevronDown, ChevronRight, Copy, FilePlus2, X } from 'lucide-react'
import {
  filterDataTree,
  findKeyLineInText,
  parseStructuredDataTree,
  queryJsonPath,
  type DataTreeNode,
} from '../lib/dataTree'

interface DataTreeModalProps {
  open: boolean
  locale: 'zh' | 'en'
  content: string
  language: string
  onJumpLine: (line: number) => void
  onExportTab?: (title: string, text: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

const TreeRow: React.FC<{
  node: DataTreeNode
  depth: number
  collapsed: Set<string>
  forceExpand: boolean
  zh: boolean
  onToggle: (path: string) => void
  onJump: (key: string) => void
  onCopy: (label: string, val: string) => void
}> = ({ node, depth, collapsed, forceExpand, zh, onToggle, onJump, onCopy }) => {
  const hasChildren = Boolean(node.children && node.children.length > 0)
  const isOpen = hasChildren && (forceExpand || !collapsed.has(node.path))

  return (
    <>
      <div
        className="dt-row"
        style={{ paddingLeft: 10 + depth * 16 }}
        onClick={() => (hasChildren ? onToggle(node.path) : onJump(node.key))}
      >
        <span className="dt-chevron">
          {hasChildren ? (isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />) : null}
        </span>
        <span className="dt-key">{node.key}</span>
        <span className={'dt-kind kind-' + node.kind}>{node.preview}</span>
        <span className="dt-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="mini-btn"
            title={zh ? `复制路径: ${node.path}` : `Copy path: ${node.path}`}
            onClick={() => onCopy(zh ? '路径' : 'path', node.path)}
          >
            $.
          </button>
          <button
            type="button"
            className="mini-btn"
            title={zh ? '复制值' : 'Copy value'}
            onClick={() => onCopy(zh ? '值' : 'value', node.rawValue)}
          >
            <Copy size={11} />
          </button>
        </span>
      </div>
      {isOpen &&
        node.children?.map((child) => (
          <TreeRow
            key={child.path}
            node={child}
            depth={depth + 1}
            collapsed={collapsed}
            forceExpand={forceExpand}
            zh={zh}
            onToggle={onToggle}
            onJump={onJump}
            onCopy={onCopy}
          />
        ))}
    </>
  )
}

export const DataTreeModal = React.memo(function DataTreeModal({
  open,
  locale,
  content,
  language,
  onJumpLine,
  onExportTab,
  onNotify,
  onClose,
}: DataTreeModalProps) {
  const zh = locale === 'zh'
  const [mode, setMode] = useState<'tree' | 'jsonpath'>('tree')
  const [query, setQuery] = useState('')
  const [jpExpr, setJpExpr] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setCollapsed(new Set())
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  const parsed = useMemo(
    () => (open ? parseStructuredDataTree(content, language) : { root: null, rawRoot: undefined, format: null }),
    [open, content, language]
  )

  const filteredRoot = useMemo(() => {
    if (!parsed.root) return null
    return filterDataTree(parsed.root, query)
  }, [parsed.root, query])

  const jpResults = useMemo(() => {
    if (!open || mode !== 'jsonpath' || parsed.rawRoot === undefined || !jpExpr.trim()) return []
    return queryJsonPath(parsed.rawRoot, jpExpr)
  }, [open, mode, parsed.rawRoot, jpExpr])

  if (!open) return null

  const togglePath = (path: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const collectContainerPaths = (node: DataTreeNode, out: string[]) => {
    if (node.children && node.children.length > 0) {
      if (node.path !== '$') out.push(node.path)
      for (const c of node.children) collectContainerPaths(c, out)
    }
  }

  const jpFormatted = jpResults
    .map((v) => (typeof v === 'string' ? v : JSON.stringify(v)))
    .join('\n')

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card glass-float dt-modal"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          }
        }}
      >
        <div className="modal-head-row">
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <Braces size={15} />
            <span>{zh ? '结构化数据树 & JSONPath 提取' : 'Data Tree & JSONPath'}</span>
            {parsed.format && <span className="clip-count-pill">{parsed.format}</span>}
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <div className="md-mode-group">
              <button type="button" className={mode === 'tree' ? 'active' : ''} onClick={() => setMode('tree')}>
                {zh ? '树形视图' : 'Tree'}
              </button>
              <button type="button" className={mode === 'jsonpath' ? 'active' : ''} onClick={() => setMode('jsonpath')}>
                JSONPath
              </button>
            </div>
            {mode === 'tree' && parsed.root && (
              <>
                <button type="button" className="mini-action" onClick={() => setCollapsed(new Set())}>
                  {zh ? '展开' : 'Expand'}
                </button>
                <button
                  type="button"
                  className="mini-action"
                  onClick={() => {
                    const all: string[] = []
                    if (parsed.root) collectContainerPaths(parsed.root, all)
                    setCollapsed(new Set(all))
                  }}
                >
                  {zh ? '折叠' : 'Collapse'}
                </button>
              </>
            )}
            <button type="button" className="mini-btn" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        {mode === 'tree' ? (
          <>
            <input
              ref={inputRef}
              className="modal-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={zh ? '搜索 Key、Value 或路径… (点击节点跳转源码，$. 复制路径)' : 'Search keys, values or paths…'}
            />
            <div className="dt-tree-body">
              {!parsed.root ? (
                <div className="clip-empty">
                  {zh
                    ? `当前文档无法解析为 JSON / YAML / Python 字典：${parsed.error ?? ''}`
                    : `Document cannot be parsed as JSON / YAML / Python Dict: ${parsed.error ?? ''}`}
                </div>
              ) : !filteredRoot ? (
                <div className="clip-empty">{zh ? '无匹配节点' : 'No matching nodes'}</div>
              ) : (
                <TreeRow
                  node={filteredRoot}
                  depth={0}
                  collapsed={collapsed}
                  forceExpand={query.trim().length > 0}
                  zh={zh}
                  onToggle={togglePath}
                  onJump={(key) => {
                    const line = findKeyLineInText(content, key)
                    onJumpLine(line)
                    onClose()
                  }}
                  onCopy={async (label, val) => {
                    await navigator.clipboard.writeText(val)
                    onNotify(zh ? `已复制${label}` : `Copied ${label}`)
                  }}
                />
              )}
            </div>
          </>
        ) : (
          <>
            <input
              ref={inputRef}
              className="modal-input"
              style={{ fontFamily: 'var(--font-mono, monospace)' }}
              value={jpExpr}
              onChange={(e) => setJpExpr(e.target.value)}
              placeholder={zh ? '输入路径表达式，如 $.items[*].price 或 ..id …' : 'Enter JSONPath, e.g. $.items[*].price or ..id …'}
            />
            <div className="col-preview-box" style={{ flex: 1 }}>
              <div className="col-preview-lbl">
                {zh ? `提取结果（共 ${jpResults.length} 项）：` : `Extracted (${jpResults.length} items):`}
              </div>
              <pre className="col-preview-pre" style={{ maxHeight: '42vh' }}>
                {jpResults.length > 0
                  ? jpFormatted
                  : zh
                    ? '输入路径表达式实时批量提取字段值（支持 * 通配与 .. 递归查找）'
                    : 'Enter a JSONPath expression to extract values (supports * and ..)'}
              </pre>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="lg-act-btn"
                disabled={jpResults.length === 0}
                onClick={async () => {
                  await navigator.clipboard.writeText(jpFormatted)
                  onNotify(zh ? `已复制 ${jpResults.length} 条提取结果` : `Copied ${jpResults.length} items`)
                }}
              >
                <Copy size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                {zh ? '复制结果' : 'Copy'}
              </button>
              {onExportTab && (
                <button
                  type="button"
                  className="lg-act-btn primary"
                  disabled={jpResults.length === 0}
                  onClick={() => {
                    onExportTab('jsonpath-extracted.txt', jpFormatted)
                    onClose()
                  }}
                >
                  <FilePlus2 size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                  {zh ? '导出到新标签' : 'Export to Tab'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
})
