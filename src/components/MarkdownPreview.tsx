import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ListTree, X } from 'lucide-react'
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

function expandAncestorDetails(el: Element | null): void {
  let cur = el?.closest('details') ?? null
  while (cur) {
    ;(cur as HTMLDetailsElement).open = true
    cur = cur.parentElement?.closest('details') ?? null
  }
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
  // Default open on the left in Full Preview ("查看") mode; closed by default in narrow Split ("分屏") mode
  const [tocOpenFull, setTocOpenFull] = useState(true)
  const [tocOpenSplit, setTocOpenSplit] = useState(false)
  const [activeHeadingIdx, setActiveHeadingIdx] = useState(0)

  const showToc = fullMode ? tocOpenFull : tocOpenSplit
  const toggleToc = useCallback(() => {
    if (fullMode) setTocOpenFull((v) => !v)
    else setTocOpenSplit((v) => !v)
  }, [fullMode])

  const imgCacheRef = useRef<Map<string, string>>(new Map())
  const openDetailsRef = useRef<Set<number>>(new Set())
  const scrollRafRef = useRef<number | null>(null)

  const headings = useMemo(() => extractMarkdownHeadings(content), [content])
  const minHeadingLevel = useMemo(() => {
    if (headings.length === 0) return 1
    let min = 4
    for (const h of headings) {
      if (h.level < min) min = h.level
    }
    return min
  }, [headings])

  // Restore user-expanded <details> blocks across live-preview re-renders
  useEffect(() => {
    const container = previewRef.current
    if (!container) return
    const allDetails = Array.from(container.querySelectorAll<HTMLDetailsElement>('.md-doc details.md-details'))
    allDetails.forEach((d, idx) => {
      if (openDetailsRef.current.has(idx)) {
        d.open = true
      }
    })
  }, [previewHtml, previewRef])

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

  // Localize Mermaid toggle button labels on render
  useEffect(() => {
    const container = previewRef.current
    if (!container) return
    const btns = Array.from(container.querySelectorAll<HTMLButtonElement>('.md-mm-toggle'))
    for (const b of btns) {
      const card = b.closest('.md-mermaid-card')
      const isCode = card?.getAttribute('data-view') === 'code'
      b.textContent = isCode
        ? locale === 'zh'
          ? '图表'
          : 'Diagram'
        : locale === 'zh'
          ? '源码'
          : 'Code'
    }
  }, [previewHtml, locale, previewRef])

  // Highlight & scroll to Ctrl+F matches inside Markdown preview pane
  useEffect(() => {
    const container = previewRef.current
    if (!container) return
    const article = container.querySelector('.md-doc')
    if (!article) return

    const existing = Array.from(article.querySelectorAll('mark.md-find-hl'))
    for (const mk of existing) {
      const parent = mk.parentNode
      if (parent) {
        parent.replaceChild(document.createTextNode(mk.textContent || ''), mk)
        parent.normalize()
      }
    }
    const existingSpecial = Array.from(article.querySelectorAll('.md-find-special-hit'))
    for (const el of existingSpecial) {
      el.classList.remove('md-find-special-hit', 'active')
    }

    const q = findQuery.trim()
    if (!q) return

    const needle = findCase ? q : q.toLowerCase()
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT)
    const textNodes: Text[] = []
    const specialTargets = new Set<Element>()
    let node: Node | null
    while ((node = walker.nextNode())) {
      const parentEl = (node as Text).parentElement
      if (!parentEl) continue
      if (
        parentEl.closest('.md-code-head') ||
        parentEl.closest('.md-mermaid-card[data-view="diagram"] .md-mermaid-src') ||
        parentEl.closest('.md-mermaid-card[data-view="code"] .md-mermaid-stage')
      ) {
        continue
      }
      const val = node.nodeValue || ''
      const hay = findCase ? val : val.toLowerCase()
      if (!hay.includes(needle)) continue

      const xmlHost = parentEl.closest('svg, math')
      if (xmlHost) {
        const hitTarget =
          parentEl.closest('.mm-node, .mm-edge-label, .mm-seq-note, .md-math-block, .md-math-inline') ?? xmlHost
        specialTargets.add(hitTarget)
        continue
      }
      textNodes.push(node as Text)
    }

    const marks: Element[] = []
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

    for (const sp of specialTargets) {
      sp.classList.add('md-find-special-hit')
      marks.push(sp)
    }

    if (marks.length > 0) {
      const safeIdx = ((findMatchIdx % marks.length) + marks.length) % marks.length
      const activeMark = marks[safeIdx]
      activeMark.classList.add('active')
      expandAncestorDetails(activeMark)
      activeMark.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [previewHtml, findQuery, findCase, findMatchIdx, findJumpKey, previewRef])

  const handlePreviewScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null
      const container = previewRef.current
      if (!container) return
      const nodes = container.querySelectorAll<HTMLElement>('.md-doc h1, .md-doc h2, .md-doc h3, .md-doc h4')
      if (nodes.length === 0) return
      const containerTop = container.getBoundingClientRect().top
      let currentIdx = 0
      for (let i = 0; i < nodes.length; i++) {
        const relTop = nodes[i].getBoundingClientRect().top - containerTop
        if (relTop <= 88) {
          currentIdx = i
        } else {
          break
        }
      }
      setActiveHeadingIdx(currentIdx)
    })
  }, [previewRef])

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current)
      }
    }
  }, [])

  const scrollToHeading = (headingIndex: number) => {
    const container = previewRef.current
    if (!container) return
    const nodes = container.querySelectorAll('.md-doc h1, .md-doc h2, .md-doc h3, .md-doc h4')
    const target = nodes[headingIndex] as HTMLElement | undefined
    if (target) {
      expandAncestorDetails(target)
      setActiveHeadingIdx(headingIndex)
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <aside className={'md-preview ' + (fullMode ? 'md-preview-full' : '')}>
      {showToc && headings.length > 0 && (
        <nav className="md-toc-sidebar" aria-label={locale === 'zh' ? '文档目录' : 'Outline'}>
          <div className="md-toc-head">
            <span className="md-toc-title">
              <ListTree size={13} />
              {locale === 'zh' ? `目录 (${headings.length})` : `Outline (${headings.length})`}
            </span>
            <button
              type="button"
              className="md-toc-close"
              title={locale === 'zh' ? '收起目录' : 'Hide Outline'}
              onClick={toggleToc}
            >
              <X size={13} />
            </button>
          </div>
          <div className="md-toc-list">
            {headings.map((h) => {
              const relDepth = Math.min(3, Math.max(0, h.level - minHeadingLevel))
              return (
                <button
                  key={`${h.index}-${h.text}`}
                  type="button"
                  title={h.text}
                  className={
                    'md-toc-item depth-' + relDepth + (activeHeadingIdx === h.index ? ' active' : '')
                  }
                  onClick={() => scrollToHeading(h.index)}
                >
                  {h.text}
                </button>
              )
            })}
          </div>
        </nav>
      )}

      <div
        ref={previewRef as React.RefObject<HTMLDivElement>}
        className="md-preview-main"
        onScroll={handlePreviewScroll}
        onClick={(e) => {
          const target = e.target as HTMLElement | null
          if (
            target &&
            target.tagName === 'INPUT' &&
            (target as HTMLInputElement).type === 'checkbox' &&
            onToggleTaskCheckbox
          ) {
            const container = previewRef.current
            if (container) {
              const boxes = Array.from(container.querySelectorAll('.md-doc input[type="checkbox"]'))
              const idx = boxes.indexOf(target)
              if (idx >= 0) onToggleTaskCheckbox(idx)
            }
            return
          }

          // Track <details> open/close state so live typing in split mode preserves opened disclosures
          const summaryEl = target?.closest?.('summary.md-summary')
          if (summaryEl) {
            const detailsEl = summaryEl.parentElement as HTMLDetailsElement | null
            const container = previewRef.current
            if (detailsEl && container) {
              const allDetails = Array.from(container.querySelectorAll<HTMLDetailsElement>('.md-doc details.md-details'))
              const dIdx = allDetails.indexOf(detailsEl)
              if (dIdx >= 0) {
                window.setTimeout(() => {
                  if (detailsEl.open) openDetailsRef.current.add(dIdx)
                  else openDetailsRef.current.delete(dIdx)
                }, 0)
              }
            }
            return
          }

          // Mermaid Diagram <-> Source toggle
          const toggleBtn = target?.closest?.('.md-mm-toggle') as HTMLButtonElement | null
          if (toggleBtn) {
            const card = toggleBtn.closest('.md-mermaid-card') as HTMLElement | null
            if (card) {
              const nextView = card.getAttribute('data-view') === 'code' ? 'diagram' : 'code'
              card.setAttribute('data-view', nextView)
              toggleBtn.textContent =
                nextView === 'code'
                  ? locale === 'zh'
                    ? '图表'
                    : 'Diagram'
                  : locale === 'zh'
                    ? '源码'
                    : 'Code'
            }
            return
          }

          // Mermaid Zoom controls (− / 100% / +)
          const zoomBtn = target?.closest?.('.md-mm-zoom') as HTMLButtonElement | null
          if (zoomBtn) {
            const card = zoomBtn.closest('.md-mermaid-card') as HTMLElement | null
            const svg = card?.querySelector('.md-mermaid-stage svg') as SVGSVGElement | null
            if (card && svg) {
              const cur = Number(card.getAttribute('data-zoom') || '100') || 100
              const act = zoomBtn.getAttribute('data-mm-zoom')
              const next =
                act === 'in' ? Math.min(240, cur + 20) : act === 'out' ? Math.max(40, cur - 20) : 100
              card.setAttribute('data-zoom', String(next))
              const vb = svg.getAttribute('viewBox')?.trim().split(/\s+/)
              const baseW = vb && vb.length === 4 ? Number(vb[2]) : 0
              if (baseW > 0) {
                if (next === 100) {
                  svg.style.width = '100%'
                  svg.style.maxWidth = `${baseW}px`
                } else {
                  svg.style.width = `${Math.round((baseW * next) / 100)}px`
                  svg.style.maxWidth = 'none'
                }
              }
              const labelEl = card.querySelector('.md-mm-zoom-label')
              if (labelEl) labelEl.textContent = `${next}%`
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
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {headings.length > 0 && (
              <button
                type="button"
                className={'mini-action' + (showToc ? ' active' : '')}
                onClick={toggleToc}
              >
                <ListTree size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
                {locale === 'zh' ? `目录 (${headings.length})` : `Outline (${headings.length})`}
              </button>
            )}
            <div className="md-meta-pill">{readingMetaText}</div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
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

        <article className="md-doc" dangerouslySetInnerHTML={{ __html: previewHtml }} />
      </div>
    </aside>
  )
})
