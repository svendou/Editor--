import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ListTree } from 'lucide-react'
import { extractMarkdownHeadings } from '../lib/markdownExport'
import { isTauri, readImageDataUrl } from '../lib/tauri'

interface MarkdownPreviewProps {
  content: string
  previewHtml: string
  filePath?: string
  fullMode: boolean
  locale: 'zh' | 'en'
  readingMetaText: string
  copiedCodeText: string
  previewRef: React.RefObject<HTMLElement | null>
  onNotify: (msg: string) => void
  onExportHtml: () => void
  onToggleTaskCheckbox?: (index: number) => void
  findQuery?: string
  findCase?: boolean
  findMatchIdx?: number
  findJumpKey?: string
}

export const MarkdownPreview = React.memo(function MarkdownPreview({
  content,
  previewHtml,
  filePath,
  fullMode,
  locale,
  readingMetaText,
  copiedCodeText,
  previewRef,
  onNotify,
  onExportHtml,
  onToggleTaskCheckbox,
  findQuery = '',
  findCase = false,
  findMatchIdx = 0,
  findJumpKey = '',
}: MarkdownPreviewProps) {
  const [showToc, setShowToc] = useState(false)
  const imgCacheRef = useRef<Map<string, string>>(new Map())

  const headings = useMemo(() => extractMarkdownHeadings(content), [content])

  useEffect(() => {
    if (!filePath || !isTauri()) return
    const container = previewRef.current
    if (!container) return
    const sep = filePath.includes('\\') ? '\\' : '/'
    const idx = filePath.lastIndexOf(sep)
    if (idx <= 0) return
    const baseDir = filePath.slice(0, idx)
    const imgs = Array.from(container.querySelectorAll<HTMLImageElement>('img[data-local-src]'))
    if (imgs.length === 0) return
    let cancelled = false
    for (const img of imgs) {
      const rel = img.getAttribute('data-local-src')
      if (!rel) continue
      const cacheKey = `${baseDir}::${rel}`
      const cached = imgCacheRef.current.get(cacheKey)
      if (cached) {
        img.src = cached
        continue
      }
      void readImageDataUrl(baseDir, rel)
        .then((dataUrl) => {
          if (cancelled || !dataUrl) return
          imgCacheRef.current.set(cacheKey, dataUrl)
          img.src = dataUrl
        })
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
  }, [filePath, previewHtml, previewRef])

  // Highlight & scroll to Ctrl+F matches inside Markdown preview pane
  useEffect(() => {
    const container = previewRef.current
    if (!container) return
    const article = container.querySelector('.md-doc')
    if (!article) return

    // Unwrap any existing search highlight marks
    const existing = Array.from(article.querySelectorAll('mark.md-find-hl'))
    for (const mk of existing) {
      const parent = mk.parentNode
      if (parent) {
        parent.replaceChild(document.createTextNode(mk.textContent || ''), mk)
        parent.normalize()
      }
    }

    const q = findQuery.trim()
    if (!q) return

    const needle = findCase ? q : q.toLowerCase()
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT)
    const textNodes: Text[] = []
    let node: Node | null
    while ((node = walker.nextNode())) {
      const val = node.nodeValue || ''
      const hay = findCase ? val : val.toLowerCase()
      if (hay.includes(needle)) textNodes.push(node as Text)
    }

    const marks: HTMLElement[] = []
    for (const tn of textNodes) {
      const val = tn.nodeValue || ''
      const hay = findCase ? val : val.toLowerCase()
      const frag = document.createDocumentFragment()
      let pos = 0
      while (pos < val.length) {
        const hit = hay.indexOf(needle, pos)
        if (hit === -1) {
          frag.appendChild(document.createTextNode(val.slice(pos)))
          break
        }
        if (hit > pos) frag.appendChild(document.createTextNode(val.slice(pos, hit)))
        const mk = document.createElement('mark')
        mk.className = 'md-find-hl'
        mk.textContent = val.slice(hit, hit + q.length)
        frag.appendChild(mk)
        marks.push(mk)
        pos = hit + q.length
      }
      tn.parentNode?.replaceChild(frag, tn)
    }

    if (marks.length > 0) {
      const safeIdx = ((findMatchIdx % marks.length) + marks.length) % marks.length
      const activeMark = marks[safeIdx]
      activeMark.classList.add('active')
      activeMark.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [previewHtml, findQuery, findCase, findMatchIdx, findJumpKey, previewRef])

  const scrollToHeading = (headingIndex: number) => {
    const container = previewRef.current
    if (!container) return
    const nodes = container.querySelectorAll('.md-doc h1, .md-doc h2, .md-doc h3, .md-doc h4')
    const target = nodes[headingIndex] as HTMLElement | undefined
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <aside
      ref={previewRef}
      className={'md-preview ' + (fullMode ? 'md-preview-full' : '')}
      onClick={(e) => {
        const target = e.target as HTMLElement | null
        if (target && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox' && onToggleTaskCheckbox) {
          const container = previewRef.current
          if (container) {
            const boxes = Array.from(container.querySelectorAll('.md-doc input[type="checkbox"]'))
            const idx = boxes.indexOf(target)
            if (idx >= 0) onToggleTaskCheckbox(idx)
          }
          return
        }
        const btn = target?.closest?.('.md-copy-btn') as HTMLButtonElement | null
        if (!btn) return
        const code = btn.closest('.md-code-block')?.querySelector('pre code')?.textContent ?? ''
        if (!code) return
        void navigator.clipboard.writeText(code).then(() => {
          const prev = btn.textContent
          btn.textContent = '✓'
          onNotify(copiedCodeText)
          window.setTimeout(() => {
            btn.textContent = prev || 'Copy'
          }, 1200)
        })
      }}
    >
      <div className="md-preview-bar">
        <div className="md-meta-pill">{readingMetaText}</div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {headings.length > 0 && (
            <button
              type="button"
              className={'mini-action' + (showToc ? ' active' : '')}
              onClick={() => setShowToc((v) => !v)}
            >
              <ListTree size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
              {locale === 'zh' ? `目录 (${headings.length})` : `TOC (${headings.length})`}
            </button>
          )}
          <button
            type="button"
            className="mini-action"
            onClick={async () => {
              try {
                if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
                  const htmlBlob = new Blob([previewHtml], { type: 'text/html' })
                  const textBlob = new Blob([content], { type: 'text/plain' })
                  await navigator.clipboard.write([
                    new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob }),
                  ])
                } else {
                  await navigator.clipboard.writeText(content)
                }
                onNotify(
                  locale === 'zh'
                    ? '已复制富文本（可直接粘贴到飞书 / Word / Notion）'
                    : 'Copied rich text'
                )
              } catch {
                await navigator.clipboard.writeText(content)
                onNotify(locale === 'zh' ? '已复制 Markdown 文本' : 'Copied Markdown text')
              }
            }}
          >
            {locale === 'zh' ? '复制富文本' : 'Copy Rich Text'}
          </button>
          <button type="button" className="mini-action" onClick={onExportHtml}>
            {locale === 'zh' ? '导出 HTML' : 'Export HTML'}
          </button>
        </div>
      </div>

      {showToc && headings.length > 0 && (
        <nav className="md-toc-drawer">
          {headings.map((h) => (
            <button
              key={`${h.index}-${h.text}`}
              type="button"
              className={'md-toc-item level-' + h.level}
              onClick={() => scrollToHeading(h.index)}
            >
              {h.text}
            </button>
          ))}
        </nav>
      )}

      <article className="md-doc" dangerouslySetInnerHTML={{ __html: previewHtml }} />
    </aside>
  )
})
