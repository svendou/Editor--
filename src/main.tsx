import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Minus,
  MoreHorizontal,
  Plus,
  Search,
  Square,
  X,
} from 'lucide-react'
import { CodeEditor, type CursorInfo } from './components/CodeEditor'
import { SUPPORTED_LANGUAGES, detectLanguage } from './lib/detectLanguage'
import { renderMarkdown } from './lib/renderMarkdown'
import {
  closeWindow,
  downloadAndInstallUpdate,
  getStartupFiles,
  isMacOS,
  isTauri,
  isWindows,
  minimizeWindow,
  openExternalUrl,
  openFileByPath,
  pickAndOpenFile,
  saveFile,
  saveFileAs,
  setWindowTitle,
  startWindowDragging,
  toggleMaximizeWindow,
} from './lib/tauri'
import './styles/liquid-glass.css'

const APP_VERSION = '0.1.18'
const SESSION_KEY = 'notepad-session-v3'

type Tab = {
  id: string
  name: string
  path?: string
  content: string
  dirty: boolean
  language: string
  languageManual?: boolean
  encoding: string
  lineEnding: 'LF' | 'CRLF' | 'CR'
}

function makeEmptyTab(index = 1): Tab {
  return {
    id: crypto.randomUUID(),
    name: `Untitled-${index}`,
    content: '',
    dirty: false,
    language: 'Plain Text',
    languageManual: false,
    encoding: 'UTF-8',
    lineEnding: 'LF',
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function findMatches(
  content: string,
  query: string,
  matchCase: boolean,
  useRegex: boolean
): Array<{ from: number; to: number }> {
  if (!query) return []
  try {
    const flags = matchCase ? 'g' : 'gi'
    const regex = new RegExp(useRegex ? query : escapeRegExp(query), flags)
    const results: Array<{ from: number; to: number }> = []
    let match: RegExpExecArray | null
    while ((match = regex.exec(content)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1
        continue
      }
      results.push({ from: match.index, to: match.index + match[0].length })
      if (results.length >= 5000) break
    }
    return results
  } catch {
    return []
  }
}

function App() {
  const [tabs, setTabs] = useState<Tab[]>(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as Tab[]
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {
      // Ignore invalid persisted session
    }
    return [makeEmptyTab(1)]
  })
  const [active, setActive] = useState<string>(() => tabs[0]?.id ?? '')
  const [dark, setDark] = useState(true)
  const [wordWrap, setWordWrap] = useState(false)
  const [showFind, setShowFind] = useState(false)
  const [showTools, setShowTools] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [showLangMenu, setShowLangMenu] = useState(false)
  const [updateInfo, setUpdateInfo] = useState<{ tag: string; url: string; assetUrl?: string; assetName?: string } | null>(null)
  const [updating, setUpdating] = useState(false)
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [matchIdx, setMatchIdx] = useState(0)
  const [selectionRange, setSelectionRange] = useState<{ from: number; to: number } | null>(null)
  const [cursor, setCursor] = useState<CursorInfo>({ line: 1, col: 1, selected: 0 })
  const [toast, setToast] = useState('')
  const findInputRef = useRef<HTMLInputElement>(null)
  const toolsRef = useRef<HTMLDivElement>(null)
  const langMenuRef = useRef<HTMLDivElement>(null)
  const toastTimer = useRef<number | null>(null)

  const mac = useMemo(() => isMacOS(), [])
  const current = useMemo(() => tabs.find((t) => t.id === active) ?? tabs[0], [tabs, active])

  const notify = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 3200)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(tabs))
    } catch {
      // Ignore storage quota errors
    }
  }, [tabs])

  useEffect(() => {
    const mark = current.dirty ? ' •' : ''
    void setWindowTitle(`${current.name}${mark} — NotePad`)
  }, [current.dirty, current.name])

  useEffect(() => {
    if (!showTools && !showLangMenu) return
    const onDocClick = (e: MouseEvent) => {
      if (showTools && toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setShowTools(false)
      }
      if (showLangMenu && langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setShowLangMenu(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [showTools, showLangMenu])

  const updateCurrent = useCallback(
    (patch: Partial<Tab>) => {
      setTabs((prev) => prev.map((t) => (t.id === current.id ? { ...t, ...patch } : t)))
    },
    [current.id]
  )

  const createTab = useCallback(() => {
    const nextTab = makeEmptyTab(tabs.length + 1)
    setTabs((prev) => [...prev, nextTab])
    setActive(nextTab.id)
  }, [tabs.length])

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const next = prev.filter((t) => t.id !== id)
        if (next.length === 0) {
          const fresh = makeEmptyTab(1)
          setActive(fresh.id)
          return [fresh]
        }
        if (id === active) {
          const closedIdx = prev.findIndex((t) => t.id === id)
          const target = next[Math.min(closedIdx, next.length - 1)]
          setActive(target.id)
        }
        return next
      })
    },
    [active]
  )

  const openOpenedFile = useCallback(
    (opened: { path: string; name: string; content: string; encoding: string; lineEnding: string }) => {
      setTabs((prev) => {
        const existing = prev.find((t) => t.path && t.path === opened.path)
        if (existing) {
          setActive(existing.id)
          return prev
        }
        const id = crypto.randomUUID()
        const lineEnding = opened.lineEnding === 'CRLF' || opened.lineEnding === 'CR' ? opened.lineEnding : 'LF'
        const newTab: Tab = {
          id,
          name: opened.name,
          path: opened.path,
          content: opened.content,
          dirty: false,
          language: detectLanguage(opened.name, opened.content),
          languageManual: false,
          encoding: opened.encoding || 'UTF-8',
          lineEnding,
        }
        // Replace single untouched empty Untitled tab for clean Sublime/Notepad++ behavior
        if (prev.length === 1 && !prev[0].path && !prev[0].dirty && prev[0].content === '') {
          setActive(id)
          return [newTab]
        }
        setActive(id)
        return [...prev, newTab]
      })
      notify(`Opened ${opened.name}`)
    },
    [notify]
  )

  // Open files passed via CLI / Right-click / Open With on startup
  useEffect(() => {
    void getStartupFiles().then((paths) => {
      for (const path of paths) {
        void openFileByPath(path)
          .then((opened) => openOpenedFile(opened))
          .catch(() => {})
      }
    })
  }, [openOpenedFile])

  // Native drag-and-drop bridge from Rust
  useEffect(() => {
    window.__NOTEPAD_OPEN_PATH__ = (path: string) => {
      void openFileByPath(path)
        .then((opened) => openOpenedFile(opened))
        .catch((err) => notify(`Open failed: ${err instanceof Error ? err.message : String(err)}`))
    }
    return () => {
      delete window.__NOTEPAD_OPEN_PATH__
    }
  }, [notify, openOpenedFile])

  const handleOpenFile = useCallback(async () => {
    try {
      const opened = await pickAndOpenFile()
      if (!opened) return
      openOpenedFile(opened)
    } catch (err) {
      notify(`Open failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [notify, openOpenedFile])

  const handleSaveAs = useCallback(async () => {
    setShowTools(false)
    try {
      const saved = await saveFileAs(current.name, current.content, current.encoding)
      if (!saved) return
      const nextLang = current.languageManual
        ? current.language
        : detectLanguage(saved.name, current.content)
      updateCurrent({
        name: saved.name,
        path: saved.path,
        dirty: false,
        language: nextLang,
      })
      notify(`Saved ${saved.name}`)
    } catch (err) {
      notify(`Save failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [current, notify, updateCurrent])

  const handleSave = useCallback(async () => {
    try {
      if (current.path && isTauri()) {
        await saveFile(current.path, current.content, current.encoding)
        updateCurrent({ dirty: false })
        notify(`Saved ${current.name}`)
        return
      }
      if (isTauri()) {
        await handleSaveAs()
        return
      }
      updateCurrent({ dirty: false })
      notify('Saved to session')
    } catch (err) {
      notify(`Save failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [current, handleSaveAs, notify, updateCurrent])

  const fetchLatestRelease = useCallback(async () => {
    const res = await fetch('https://api.github.com/repos/svendou/NotepadForMac/releases/latest')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const release = (await res.json()) as {
      tag_name?: string
      html_url?: string
      assets?: Array<{ name: string; browser_download_url: string }>
    }
    const tag = release.tag_name ?? ''
    if (!tag || tag === `v${APP_VERSION}`) return null
    const assets = release.assets ?? []
    const win = isWindows()
    const match = win
      ? assets.find((a) => a.name.endsWith('-setup.exe')) ?? assets.find((a) => a.name.endsWith('.msi'))
      : mac
        ? assets.find((a) => a.name.endsWith('.dmg'))
        : assets.find((a) => a.name.endsWith('.AppImage'))
    return {
      tag,
      url: release.html_url ?? 'https://github.com/svendou/NotepadForMac/releases/latest',
      assetUrl: match?.browser_download_url,
      assetName: match?.name,
    }
  }, [mac])

  // Silent background check for updates on launch
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLatestRelease()
        .then((info) => {
          if (info) setUpdateInfo(info)
        })
        .catch(() => {})
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [fetchLatestRelease])

  const handleInstallUpdate = useCallback(async () => {
    if (!updateInfo || updating) return
    if (isTauri() && updateInfo.assetUrl && updateInfo.assetName) {
      setUpdating(true)
      notify(`Downloading ${updateInfo.tag}…`)
      try {
        const msg = await downloadAndInstallUpdate(updateInfo.assetUrl, updateInfo.assetName)
        notify(msg)
      } catch (err) {
        notify(`Update failed: ${err instanceof Error ? err.message : String(err)}`)
        await openExternalUrl(updateInfo.url)
      } finally {
        setUpdating(false)
      }
      return
    }
    await openExternalUrl(updateInfo.url)
  }, [notify, updateInfo, updating])

  const handleCheckUpdates = useCallback(async () => {
    setShowTools(false)
    notify('Checking updates…')
    try {
      const info = await fetchLatestRelease()
      if (info) {
        setUpdateInfo(info)
        notify(`Update available: ${info.tag} — click bottom bar to install`)
      } else {
        notify(`Up to date (v${APP_VERSION})`)
      }
    } catch {
      notify('Update check unavailable')
    }
  }, [fetchLatestRelease, notify])

  // Notepad++ everyday text tools
  const runTool = useCallback(
    (action: 'formatJson' | 'minifyJson' | 'sort' | 'dedupe' | 'removeEmpty' | 'trim' | 'upper' | 'lower') => {
      setShowTools(false)
      const eol = current.lineEnding === 'CRLF' ? '\r\n' : '\n'
      const lines = current.content.split(/\r\n|\r|\n/)
      try {
        let next = current.content
        let msg = ''
        switch (action) {
          case 'formatJson':
            next = JSON.stringify(JSON.parse(current.content), null, 2)
            updateCurrent({ content: next, dirty: true, language: 'JSON' })
            notify('Formatted JSON')
            return
          case 'minifyJson':
            next = JSON.stringify(JSON.parse(current.content))
            updateCurrent({ content: next, dirty: true, language: 'JSON' })
            notify('Minified JSON')
            return
          case 'sort':
            next = [...lines].sort((a, b) => a.localeCompare(b)).join(eol)
            msg = 'Sorted lines A → Z'
            break
          case 'dedupe': {
            const unique = Array.from(new Set(lines))
            next = unique.join(eol)
            msg = `Removed ${lines.length - unique.length} duplicate line(s)`
            break
          }
          case 'removeEmpty': {
            const kept = lines.filter((l) => l.trim().length > 0)
            next = kept.join(eol)
            msg = `Removed ${lines.length - kept.length} empty line(s)`
            break
          }
          case 'trim':
            next = lines.map((l) => l.replace(/[ \t]+$/, '')).join(eol)
            msg = 'Trimmed trailing spaces'
            break
          case 'upper':
            next = current.content.toUpperCase()
            msg = 'Converted to UPPERCASE'
            break
          case 'lower':
            next = current.content.toLowerCase()
            msg = 'Converted to lowercase'
            break
        }
        updateCurrent({ content: next, dirty: true })
        notify(msg)
      } catch {
        notify('Invalid JSON content')
      }
    },
    [current.content, current.lineEnding, notify, updateCurrent]
  )

  const matches = useMemo(
    () => findMatches(current.content, findText, matchCase, useRegex),
    [current.content, findText, matchCase, useRegex]
  )

  useEffect(() => {
    setMatchIdx(0)
  }, [findText, matchCase, useRegex, current.id])

  const jumpToMatch = useCallback(
    (direction: 1 | -1) => {
      if (matches.length === 0) return
      const next = (matchIdx + direction + matches.length) % matches.length
      setMatchIdx(next)
      setSelectionRange(matches[next])
    },
    [matchIdx, matches]
  )

  const replaceCurrent = useCallback(() => {
    if (matches.length === 0) return
    const target = matches[matchIdx % matches.length]
    const nextContent =
      current.content.slice(0, target.from) + replaceText + current.content.slice(target.to)
    updateCurrent({ content: nextContent, dirty: true })
    notify('Replaced 1 match')
  }, [current.content, matchIdx, matches, notify, replaceText, updateCurrent])

  const replaceAll = useCallback(() => {
    if (!findText || matches.length === 0) return
    try {
      const flags = matchCase ? 'g' : 'gi'
      const regex = new RegExp(useRegex ? findText : escapeRegExp(findText), flags)
      const nextContent = current.content.replace(regex, replaceText)
      updateCurrent({ content: nextContent, dirty: true })
      notify(`Replaced ${matches.length} match(es)`)
    } catch {
      notify('Invalid regular expression')
    }
  }, [current.content, findText, matchCase, matches.length, notify, replaceText, updateCurrent, useRegex])

  const toggleLineEnding = useCallback(() => {
    const nextEnding: 'LF' | 'CRLF' = current.lineEnding === 'LF' ? 'CRLF' : 'LF'
    const normalized = current.content.replace(/\r\n|\r|\n/g, nextEnding === 'CRLF' ? '\r\n' : '\n')
    updateCurrent({ content: normalized, lineEnding: nextEnding, dirty: true })
    notify(`Line endings: ${nextEnding}`)
  }, [current.content, current.lineEnding, notify, updateCurrent])

  const handleEditorChange = useCallback(
    (nextContent: string) => {
      if (current.languageManual) {
        updateCurrent({ content: nextContent, dirty: true })
      } else {
        const detected = detectLanguage(current.name, nextContent)
        updateCurrent({ content: nextContent, dirty: true, language: detected })
      }
    },
    [current.languageManual, current.name, updateCurrent]
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = mac ? e.metaKey : e.ctrlKey
      if (mod && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void handleSave()
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void handleSaveAs()
      } else if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        void handleOpenFile()
      } else if (mod && (e.key.toLowerCase() === 'n' || e.key.toLowerCase() === 't')) {
        e.preventDefault()
        createTab()
      } else if (mod && e.key.toLowerCase() === 'w') {
        e.preventDefault()
        closeTab(current.id)
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        setShowPreview((v) => !v)
      } else if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setShowFind(true)
        setTimeout(() => findInputRef.current?.focus(), 0)
      } else if (e.key === 'Escape') {
        if (showFind) setShowFind(false)
        if (showTools) setShowTools(false)
        if (showLangMenu) setShowLangMenu(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeTab, createTab, current.id, handleOpenFile, handleSave, handleSaveAs, mac, showFind, showTools])

  const lineCount = useMemo(() => (current.content.match(/\n/g) || []).length + 1, [current.content])
  const isMarkdown = current.language === 'Markdown'
  const previewHtml = useMemo(
    () => (isMarkdown && showPreview ? renderMarkdown(current.content) : ''),
    [current.content, isMarkdown, showPreview]
  )

  return (
    <div className={dark ? 'app dark' : 'app'}>
      {/* Single sleek Liquid Glass tab strip */}
      <header
        className="tabstrip"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && e.button === 0) void startWindowDragging()
        }}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) void toggleMaximizeWindow()
        }}
      >
        <div
          className="app-mark"
          title={`NotePad v${APP_VERSION}`}
          onMouseDown={(e) => {
            if (e.button === 0) void startWindowDragging()
          }}
        >
          N
        </div>
        <div
          className="tabs-scroll"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && e.button === 0) void startWindowDragging()
          }}
          onDoubleClick={(e) => {
            if (e.target === e.currentTarget) createTab()
          }}
        >
          {tabs.map((t) => (
            <div
              key={t.id}
              role="tab"
              tabIndex={0}
              aria-selected={t.id === current.id}
              className={'tab ' + (t.id === current.id ? 'active' : '')}
              onClick={() => setActive(t.id)}
              onMouseDown={(e) => {
                if (e.button === 1) {
                  e.preventDefault()
                  closeTab(t.id)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setActive(t.id)
              }}
              title={t.path || t.name}
            >
              <span className="tab-name">{t.name}</span>
              {t.dirty && <span className="dirty-dot" />}
              <button
                type="button"
                className="tab-close"
                title="Close"
                onClick={(e) => {
                  e.stopPropagation()
                  closeTab(t.id)
                }}
              >
                <X size={12} />
              </button>
            </div>
          ))}
          <button className="icon-btn new-tab" title={`New Tab (${mac ? '⌘N' : 'Ctrl+N'})`} onClick={createTab}>
            <Plus size={14} />
          </button>
        </div>

        <div className="bar-actions">
          {isMarkdown && (
            <button
              className={'icon-btn ' + (showPreview ? 'on' : '')}
              title={`Markdown Preview (${mac ? '⇧⌘V' : 'Ctrl+Shift+V'})`}
              onClick={() => setShowPreview((v) => !v)}
            >
              <Eye size={15} />
            </button>
          )}
          <button
            className={'icon-btn ' + (showFind ? 'on' : '')}
            title={`Find & Replace (${mac ? '⌘F' : 'Ctrl+F'})`}
            onClick={() => {
              setShowFind((v) => !v)
              setTimeout(() => findInputRef.current?.focus(), 0)
            }}
          >
            <Search size={14} />
          </button>

          <div className="tools-wrap" ref={toolsRef}>
            <button
              className={'icon-btn ' + (showTools ? 'on' : '')}
              title="Menu"
              onClick={() => setShowTools((v) => !v)}
            >
              <MoreHorizontal size={16} />
            </button>
            {showTools && (
              <div className="popover glass-float">
                <button onClick={() => { setShowTools(false); void handleOpenFile() }}>
                  <span>Open File…</span><kbd>{mac ? '⌘O' : 'Ctrl+O'}</kbd>
                </button>
                <button onClick={() => { setShowTools(false); void handleSave() }}>
                  <span>Save</span><kbd>{mac ? '⌘S' : 'Ctrl+S'}</kbd>
                </button>
                <button onClick={() => void handleSaveAs()}>
                  <span>Save As…</span><kbd>{mac ? '⇧⌘S' : 'Ctrl+Shift+S'}</kbd>
                </button>
                <div className="pop-sep" />
                {isMarkdown && (
                  <button onClick={() => { setShowPreview((v) => !v); setShowTools(false) }}>
                    <span>Markdown Preview</span><em>{showPreview ? 'On' : 'Off'}</em>
                  </button>
                )}
                <button onClick={() => { setWordWrap((v) => !v); setShowTools(false) }}>
                  <span>Word Wrap</span><em>{wordWrap ? 'On' : 'Off'}</em>
                </button>
                <button onClick={() => { setDark((v) => !v); setShowTools(false) }}>
                  <span>Appearance</span><em>{dark ? 'Dark' : 'Light'}</em>
                </button>
                <div className="pop-sep" />
                <button onClick={() => runTool('formatJson')}><span>Format JSON</span></button>
                <button onClick={() => runTool('minifyJson')}><span>Minify JSON</span></button>
                <button onClick={() => runTool('sort')}><span>Sort Lines (A → Z)</span></button>
                <button onClick={() => runTool('dedupe')}><span>Remove Duplicate Lines</span></button>
                <button onClick={() => runTool('removeEmpty')}><span>Remove Empty Lines</span></button>
                <button onClick={() => runTool('trim')}><span>Trim Trailing Spaces</span></button>
                <button onClick={() => runTool('upper')}><span>UPPERCASE</span></button>
                <button onClick={() => runTool('lower')}><span>lowercase</span></button>
                <div className="pop-sep" />
                <button onClick={() => void handleCheckUpdates()}>
                  <span>Check for Updates</span><em>v{APP_VERSION}</em>
                </button>
              </div>
            )}
          </div>
        </div>
        {isTauri() && (
          <div className="win-controls">
            <button className="win-btn" title="Minimize" onClick={() => void minimizeWindow()}>
              <Minus size={13} />
            </button>
            <button className="win-btn" title="Maximize" onClick={() => void toggleMaximizeWindow()}>
              <Square size={11} />
            </button>
            <button className="win-btn close-btn" title="Close" onClick={() => void closeWindow()}>
              <X size={14} />
            </button>
          </div>
        )}
      </header>

      {/* Full-bleed Editor Canvas with floating Find overlay */}
      <main className="editor-stage">
        {showFind && (
          <div className="find-float glass-float">
            <div className="find-row">
              <input
                ref={findInputRef}
                placeholder="Find…"
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') jumpToMatch(e.shiftKey ? -1 : 1)
                }}
              />
              <button
                className={'mini-toggle ' + (matchCase ? 'on' : '')}
                title="Match Case"
                onClick={() => setMatchCase((v) => !v)}
              >
                Aa
              </button>
              <button
                className={'mini-toggle ' + (useRegex ? 'on' : '')}
                title="Regex"
                onClick={() => setUseRegex((v) => !v)}
              >
                .*
              </button>
              <span className="match-badge">
                {findText ? (matches.length ? `${(matchIdx % matches.length) + 1}/${matches.length}` : '0/0') : ''}
              </span>
              <button className="mini-btn" title="Previous" onClick={() => jumpToMatch(-1)}>
                <ChevronUp size={14} />
              </button>
              <button className="mini-btn" title="Next" onClick={() => jumpToMatch(1)}>
                <ChevronDown size={14} />
              </button>
              <button className="mini-btn" title="Close (Esc)" onClick={() => setShowFind(false)}>
                <X size={14} />
              </button>
            </div>
            <div className="find-row">
              <input
                placeholder="Replace…"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
              />
              <button className="mini-action" onClick={replaceCurrent}>
                Replace
              </button>
              <button className="mini-action" onClick={replaceAll}>
                All
              </button>
            </div>
          </div>
        )}

        <CodeEditor
          tabId={current.id}
          value={current.content}
          language={current.language}
          dark={dark}
          wordWrap={wordWrap}
          selectionRange={selectionRange}
          onChange={handleEditorChange}
          onCursorChange={setCursor}
        />
        {isMarkdown && showPreview && (
          <aside
            className="md-preview"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        )}
      </main>

      {/* Ultra-slim single-line status bar */}
      <footer className="statusbar">
        <span className="status-path" title={current.path || current.name}>
          {toast || current.path || 'Ready'}
        </span>
        <div className="status-meta">
          <span>
            Ln {cursor.line}, Col {cursor.col}
            {cursor.selected > 0 ? ` (${cursor.selected} sel)` : ''}
          </span>
          <span>{lineCount} lines</span>
          {updateInfo && (
            <button
              className="update-pill"
              disabled={updating}
              title={`Click to download and install ${updateInfo.tag}`}
              onClick={() => void handleInstallUpdate()}
            >
              <ArrowUpCircle size={12} />
              <span>{updating ? 'Updating…' : `Update ${updateInfo.tag}`}</span>
            </button>
          )}
          <div className="lang-wrap" ref={langMenuRef}>
            <button
              className="status-btn lang-trigger"
              title="Select Syntax Language"
              onClick={() => setShowLangMenu((v) => !v)}
            >
              {!current.languageManual && <span className="auto-dot" title="Auto-detected" />}
              <span>{current.language}</span>
              <ChevronUp size={11} />
            </button>
            {showLangMenu && (
              <div className="lang-popover glass-float">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    className={lang === current.language ? 'selected' : ''}
                    onClick={() => {
                      updateCurrent({ language: lang, languageManual: true })
                      setShowLangMenu(false)
                    }}
                  >
                    <span>{lang}</span>
                    {lang === current.language && <Check size={12} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span>{current.encoding}</span>
          <button className="status-btn" title="Switch LF / CRLF" onClick={toggleLineEnding}>
            {current.lineEnding}
          </button>
        </div>
      </footer>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
