import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChevronDown,
  ChevronUp,
  Code2,
  FilePlus2,
  FileText,
  FolderOpen,
  Moon,
  PanelLeft,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sun,
  WrapText,
  X,
} from 'lucide-react'
import { CodeEditor, type CursorInfo } from './components/CodeEditor'
import { SUPPORTED_LANGUAGES, detectLanguage } from './lib/detectLanguage'
import { isMacOS, isTauri, openExternalUrl, pickAndOpenFile, saveFile, saveFileAs } from './lib/tauri'
import './styles/liquid-glass.css'

const APP_VERSION = '0.1.11'
const SESSION_KEY = 'notepad-session-v2'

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

const welcomeContent = `# Welcome to NotePad v${APP_VERSION}

A lightweight, cross-platform text & code editor crafted with a macOS **Liquid Glass** workspace.

## Highlights
- **Auto Syntax Detection**: Paste or open TypeScript, Python, Rust, JSON, HTML, CSS, Markdown, SQL, YAML, and more.
- **Native File I/O**: Open, Save, and Save As directly on macOS, Windows, and Linux.
- **Focused Editing**: CodeMirror 6 engine with folding, bracket matching, multi-cursor (Alt/Option + Drag), and regex Find & Replace.

\`\`\`ts
export function greet(name: string): string {
  return \`Hello, \${name}! Welcome to NotePad.\`
}
\`\`\`
`

const initialTab: Tab = {
  id: 'welcome',
  name: 'Welcome.md',
  content: welcomeContent,
  dirty: false,
  language: 'Markdown',
  languageManual: false,
  encoding: 'UTF-8',
  lineEnding: 'LF',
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
    return [initialTab]
  })
  const [active, setActive] = useState<string>(() => tabs[0]?.id ?? initialTab.id)
  const [dark, setDark] = useState(true)
  const [sidebar, setSidebar] = useState(true)
  const [wordWrap, setWordWrap] = useState(false)
  const [showFind, setShowFind] = useState(false)
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [matchIdx, setMatchIdx] = useState(0)
  const [selectionRange, setSelectionRange] = useState<{ from: number; to: number } | null>(null)
  const [cursor, setCursor] = useState<CursorInfo>({ line: 1, col: 1, selected: 0 })
  const [status, setStatus] = useState('Ready')
  const findInputRef = useRef<HTMLInputElement>(null)

  const mac = useMemo(() => isMacOS(), [])
  const current = useMemo(() => tabs.find((t) => t.id === active) ?? tabs[0], [tabs, active])

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(tabs))
    } catch {
      // Ignore storage quota errors
    }
  }, [tabs])

  const updateCurrent = useCallback(
    (patch: Partial<Tab>) => {
      setTabs((prev) => prev.map((t) => (t.id === current.id ? { ...t, ...patch } : t)))
    },
    [current.id]
  )

  const createTab = useCallback(() => {
    const id = crypto.randomUUID()
    setTabs((prev) => [
      ...prev,
      {
        id,
        name: `Untitled-${prev.length + 1}`,
        content: '',
        dirty: true,
        language: 'Plain Text',
        languageManual: false,
        encoding: 'UTF-8',
        lineEnding: 'LF',
      },
    ])
    setActive(id)
    setStatus('Created new document')
  }, [])

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const next = prev.filter((t) => t.id !== id)
        if (next.length === 0) {
          const fallback: Tab = { ...initialTab, id: crypto.randomUUID() }
          setActive(fallback.id)
          return [fallback]
        }
        if (id === active) {
          setActive(next[0].id)
        }
        return next
      })
    },
    [active]
  )

  const handleOpenFile = useCallback(async () => {
    try {
      const opened = await pickAndOpenFile()
      if (!opened) {
        setStatus('Open cancelled')
        return
      }
      const existing = tabs.find((t) => t.path && t.path === opened.path)
      if (existing) {
        setActive(existing.id)
        setStatus(`Switched to ${existing.name}`)
        return
      }
      const id = crypto.randomUUID()
      const lineEnding = opened.lineEnding === 'CRLF' || opened.lineEnding === 'CR' ? opened.lineEnding : 'LF'
      const language = detectLanguage(opened.name, opened.content)
      setTabs((prev) => [
        ...prev,
        {
          id,
          name: opened.name,
          path: opened.path,
          content: opened.content,
          dirty: false,
          language,
          languageManual: false,
          encoding: opened.encoding || 'UTF-8',
          lineEnding,
        },
      ])
      setActive(id)
      setStatus(`Opened ${opened.name}`)
    } catch (err) {
      setStatus(`Open failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [tabs])

  const handleSaveAs = useCallback(async () => {
    try {
      const saved = await saveFileAs(current.name, current.content, current.encoding)
      if (!saved) {
        setStatus('Save cancelled')
        return
      }
      const nextLang = current.languageManual
        ? current.language
        : detectLanguage(saved.name, current.content)
      updateCurrent({
        name: saved.name,
        path: saved.path,
        dirty: false,
        language: nextLang,
      })
      setStatus(`Saved as ${saved.name}`)
    } catch (err) {
      setStatus(`Save failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [current, updateCurrent])

  const handleSave = useCallback(async () => {
    try {
      if (current.path && isTauri()) {
        await saveFile(current.path, current.content, current.encoding)
        updateCurrent({ dirty: false })
        setStatus(`Saved ${current.name}`)
        return
      }
      if (isTauri()) {
        await handleSaveAs()
        return
      }
      updateCurrent({ dirty: false })
      setStatus('Saved to local session')
    } catch (err) {
      setStatus(`Save failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [current, handleSaveAs, updateCurrent])

  const handleCheckUpdates = useCallback(async () => {
    setStatus('Checking for updates…')
    try {
      const res = await fetch('https://api.github.com/repos/svendou/NotepadForMac/releases/latest')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const release = (await res.json()) as { tag_name?: string; html_url?: string }
      const latestTag = release.tag_name ?? ''
      if (latestTag && latestTag !== `v${APP_VERSION}`) {
        setStatus(`New version available: ${latestTag}`)
        if (release.html_url) {
          await openExternalUrl(release.html_url)
        }
      } else {
        setStatus(`Up to date (v${APP_VERSION})`)
      }
    } catch {
      setStatus('Update check unavailable')
    }
  }, [])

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
    setStatus('Replaced 1 match')
  }, [current.content, matchIdx, matches, replaceText, updateCurrent])

  const replaceAll = useCallback(() => {
    if (!findText || matches.length === 0) return
    try {
      const flags = matchCase ? 'g' : 'gi'
      const regex = new RegExp(useRegex ? findText : escapeRegExp(findText), flags)
      const nextContent = current.content.replace(regex, replaceText)
      updateCurrent({ content: nextContent, dirty: true })
      setStatus(`Replaced ${matches.length} matches`)
    } catch {
      setStatus('Invalid regular expression')
    }
  }, [current.content, findText, matchCase, matches.length, replaceText, updateCurrent, useRegex])

  const toggleLineEnding = useCallback(() => {
    const nextEnding: 'LF' | 'CRLF' = current.lineEnding === 'LF' ? 'CRLF' : 'LF'
    const normalized = current.content.replace(/\r\n|\r|\n/g, nextEnding === 'CRLF' ? '\r\n' : '\n')
    updateCurrent({ content: normalized, lineEnding: nextEnding, dirty: true })
    setStatus(`Converted line endings to ${nextEnding}`)
  }, [current.content, current.lineEnding, updateCurrent])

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
      } else if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        createTab()
      } else if (mod && e.key.toLowerCase() === 'w') {
        e.preventDefault()
        closeTab(current.id)
      } else if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setShowFind(true)
        setTimeout(() => findInputRef.current?.focus(), 0)
      } else if (e.key === 'Escape' && showFind) {
        setShowFind(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeTab, createTab, current.id, handleOpenFile, handleSave, handleSaveAs, mac, showFind])

  const lineCount = useMemo(() => (current.content.match(/\n/g) || []).length + 1, [current.content])

  return (
    <div className={dark ? 'app dark' : 'app'}>
      <header className="topbar glass">
        <div className="brand">
          <div className="brand-mark">
            <Code2 size={16} />
          </div>
          <b>NotePad</b>
          <small>v{APP_VERSION}</small>
        </div>

        <div className="window-title" title={current.path || current.name}>
          {current.name}
          {current.dirty && <i>•</i>}
        </div>

        <div className="top-actions">
          <button title="Toggle Sidebar" onClick={() => setSidebar((v) => !v)}>
            <PanelLeft size={16} />
          </button>
          <button
            title={wordWrap ? 'Disable Word Wrap' : 'Enable Word Wrap'}
            className={wordWrap ? 'active-btn' : ''}
            onClick={() => setWordWrap((v) => !v)}
          >
            <WrapText size={16} />
          </button>
          <button title={dark ? 'Switch to Light Glass' : 'Switch to Dark Glass'} onClick={() => setDark((v) => !v)}>
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button title="Check for Updates" onClick={() => void handleCheckUpdates()}>
            <RefreshCw size={15} />
          </button>
        </div>
      </header>

      <div className="workspace">
        {sidebar && (
          <aside className="sidebar glass">
            <div className="side-head">
              <span>EXPLORER</span>
              <button title="New File" onClick={createTab}>
                <Plus size={15} />
              </button>
            </div>

            <div className="side-label">
              OPEN EDITORS <em>{tabs.length}</em>
            </div>
            <div className="side-list">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  className={'side-file ' + (t.id === current.id ? 'selected' : '')}
                  onClick={() => setActive(t.id)}
                  title={t.path || t.name}
                >
                  <FileText size={14} />
                  <span>{t.name}</span>
                  {t.dirty && <i>•</i>}
                </button>
              ))}
            </div>

            <div className="side-label section">ACTIONS</div>
            <button className="side-file" onClick={() => void handleOpenFile()}>
              <FolderOpen size={14} />
              <span>Open File…</span>
            </button>
            <button className="side-file" onClick={createTab}>
              <FilePlus2 size={14} />
              <span>New File</span>
            </button>
            <button className="side-file" onClick={() => void handleSaveAs()}>
              <Save size={14} />
              <span>Save As…</span>
            </button>
          </aside>
        )}

        <main className="main">
          <nav className="tabs glass">
            <div className="tabs-scroll">
              {tabs.map((t) => (
                <div
                  key={t.id}
                  role="tab"
                  tabIndex={0}
                  aria-selected={t.id === current.id}
                  className={'tab ' + (t.id === current.id ? 'active' : '')}
                  onClick={() => setActive(t.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setActive(t.id)
                  }}
                  title={t.path || t.name}
                >
                  <FileText size={13} />
                  <span className="tab-name">{t.name}</span>
                  {t.dirty && <i>•</i>}
                  <button
                    type="button"
                    className="close"
                    title="Close Tab"
                    onClick={(e) => {
                      e.stopPropagation()
                      closeTab(t.id)
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
              <button className="new-tab" title="New Tab" onClick={createTab}>
                <Plus size={15} />
              </button>
            </div>

            <button
              className="search-trigger"
              onClick={() => {
                setShowFind((v) => !v)
                setTimeout(() => findInputRef.current?.focus(), 0)
              }}
            >
              <Search size={14} /> Find <kbd>{mac ? '⌘F' : 'Ctrl+F'}</kbd>
            </button>
          </nav>

          {showFind && (
            <div className="findbar glass">
              <Search size={14} className="find-icon" />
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
                className={'toggle-pill ' + (matchCase ? 'on' : '')}
                title="Match Case"
                onClick={() => setMatchCase((v) => !v)}
              >
                Aa
              </button>
              <button
                className={'toggle-pill ' + (useRegex ? 'on' : '')}
                title="Use Regular Expression"
                onClick={() => setUseRegex((v) => !v)}
              >
                .*
              </button>
              <span className="match-count">
                {findText ? (matches.length ? `${(matchIdx % matches.length) + 1}/${matches.length}` : '0/0') : ''}
              </span>
              <button title="Previous Match" onClick={() => jumpToMatch(-1)}>
                <ChevronUp size={15} />
              </button>
              <button title="Next Match" onClick={() => jumpToMatch(1)}>
                <ChevronDown size={15} />
              </button>
              <input
                placeholder="Replace…"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
              />
              <button className="action-pill" onClick={replaceCurrent}>
                Replace
              </button>
              <button className="action-pill" onClick={replaceAll}>
                All
              </button>
              <button title="Close" onClick={() => setShowFind(false)}>
                <X size={15} />
              </button>
            </div>
          )}

          <section className="editor-shell">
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
          </section>

          <footer className="statusbar glass">
            <span className="status-left">
              <i className="dot" /> {status}
            </span>
            <div className="status-right">
              <span>
                Ln {cursor.line}, Col {cursor.col}
                {cursor.selected > 0 ? ` (${cursor.selected} sel)` : ''}
              </span>
              <span>{lineCount} lines</span>
              <label className="lang-picker" title="Syntax Language">
                {!current.languageManual && <em className="auto-badge">Auto</em>}
                <select
                  value={current.language}
                  onChange={(e) =>
                    updateCurrent({
                      language: e.target.value,
                      languageManual: true,
                    })
                  }
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </label>
              <span>{current.encoding}</span>
              <button title="Toggle LF / CRLF" onClick={toggleLineEnding}>
                {current.lineEnding}
              </button>
              <button className="save-btn" onClick={() => void handleSave()}>
                <Save size={12} /> Save
              </button>
            </div>
          </footer>
        </main>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
