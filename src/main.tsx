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
import { I18N, type Locale } from './lib/i18n'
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

const APP_VERSION = '0.1.19'
const SESSION_KEY = 'notepad-session-v3'
const LOCALE_KEY = 'notepad-locale'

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

function makeEmptyTab(index: number, prefix: string): Tab {
  return {
    id: crypto.randomUUID(),
    name: `${prefix}-${index}`,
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
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem(LOCALE_KEY)
    return saved === 'en' ? 'en' : 'zh'
  })
  const t = I18N[locale]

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
    return [makeEmptyTab(1, I18N.zh.untitled)]
  })
  const [active, setActive] = useState<string>(() => tabs[0]?.id ?? '')
  const [dark, setDark] = useState(true)
  const [wordWrap, setWordWrap] = useState(false)
  const [showFind, setShowFind] = useState(false)
  const [showTools, setShowTools] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [showLangMenu, setShowLangMenu] = useState(false)
  const [updateInfo, setUpdateInfo] = useState<{
    tag: string
    url: string
    assetUrl?: string
    assetName?: string
  } | null>(null)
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
  const current = useMemo(() => tabs.find((tab) => tab.id === active) ?? tabs[0], [tabs, active])

  const notify = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 3200)
  }, [])

  useEffect(() => {
    localStorage.setItem(LOCALE_KEY, locale)
  }, [locale])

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
      setTabs((prev) => prev.map((tab) => (tab.id === current.id ? { ...tab, ...patch } : tab)))
    },
    [current.id]
  )

  const createTab = useCallback(() => {
    const nextTab = makeEmptyTab(tabs.length + 1, t.untitled)
    setTabs((prev) => [...prev, nextTab])
    setActive(nextTab.id)
  }, [t.untitled, tabs.length])

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const next = prev.filter((tab) => tab.id !== id)
        if (next.length === 0) {
          const fresh = makeEmptyTab(1, t.untitled)
          setActive(fresh.id)
          return [fresh]
        }
        if (id === active) {
          const closedIdx = prev.findIndex((tab) => tab.id === id)
          const target = next[Math.min(closedIdx, next.length - 1)]
          setActive(target.id)
        }
        return next
      })
    },
    [active, t.untitled]
  )

  const openOpenedFile = useCallback(
    (opened: { path: string; name: string; content: string; encoding: string; lineEnding: string }) => {
      setTabs((prev) => {
        const existing = prev.find((tab) => tab.path && tab.path === opened.path)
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
        if (prev.length === 1 && !prev[0].path && !prev[0].dirty && prev[0].content === '') {
          setActive(id)
          return [newTab]
        }
        setActive(id)
        return [...prev, newTab]
      })
      notify(t.opened(opened.name))
    },
    [notify, t]
  )

  useEffect(() => {
    void getStartupFiles().then((paths) => {
      for (const path of paths) {
        void openFileByPath(path)
          .then((opened) => openOpenedFile(opened))
          .catch(() => {})
      }
    })
  }, [openOpenedFile])

  useEffect(() => {
    window.__NOTEPAD_OPEN_PATH__ = (path: string) => {
      void openFileByPath(path)
        .then((opened) => openOpenedFile(opened))
        .catch((err) => notify(t.openFailed(err instanceof Error ? err.message : String(err))))
    }
    return () => {
      delete window.__NOTEPAD_OPEN_PATH__
    }
  }, [notify, openOpenedFile, t])

  const handleOpenFile = useCallback(async () => {
    try {
      const opened = await pickAndOpenFile()
      if (!opened) return
      openOpenedFile(opened)
    } catch (err) {
      notify(t.openFailed(err instanceof Error ? err.message : String(err)))
    }
  }, [notify, openOpenedFile, t])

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
      notify(t.saved(saved.name))
    } catch (err) {
      notify(t.saveFailed(err instanceof Error ? err.message : String(err)))
    }
  }, [current, notify, t, updateCurrent])

  const handleSave = useCallback(async () => {
    try {
      if (current.path && isTauri()) {
        await saveFile(current.path, current.content, current.encoding)
        updateCurrent({ dirty: false })
        notify(t.saved(current.name))
        return
      }
      if (isTauri()) {
        await handleSaveAs()
        return
      }
      updateCurrent({ dirty: false })
      notify(t.savedSession)
    } catch (err) {
      notify(t.saveFailed(err instanceof Error ? err.message : String(err)))
    }
  }, [current, handleSaveAs, notify, t, updateCurrent])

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
      notify(t.downloading(updateInfo.tag))
      try {
        const msg = await downloadAndInstallUpdate(updateInfo.assetUrl, updateInfo.assetName)
        notify(msg)
      } catch (err) {
        notify(t.updateFailed(err instanceof Error ? err.message : String(err)))
        await openExternalUrl(updateInfo.url)
      } finally {
        setUpdating(false)
      }
      return
    }
    await openExternalUrl(updateInfo.url)
  }, [notify, t, updateInfo, updating])

  const handleCheckUpdates = useCallback(async () => {
    setShowTools(false)
    notify(t.checkingUpdates)
    try {
      const info = await fetchLatestRelease()
      if (info) {
        setUpdateInfo(info)
        notify(t.updateAvailable(info.tag))
      } else {
        notify(t.upToDate(APP_VERSION))
      }
    } catch {
      notify(t.updateUnavailable)
    }
  }, [fetchLatestRelease, notify, t])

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
            notify(t.formattedJson)
            return
          case 'minifyJson':
            next = JSON.stringify(JSON.parse(current.content))
            updateCurrent({ content: next, dirty: true, language: 'JSON' })
            notify(t.minifiedJson)
            return
          case 'sort':
            next = [...lines].sort((a, b) => a.localeCompare(b)).join(eol)
            msg = t.sortedLines
            break
          case 'dedupe': {
            const unique = Array.from(new Set(lines))
            next = unique.join(eol)
            msg = t.removedDupes(lines.length - unique.length)
            break
          }
          case 'removeEmpty': {
            const kept = lines.filter((l) => l.trim().length > 0)
            next = kept.join(eol)
            msg = t.removedEmpty(lines.length - kept.length)
            break
          }
          case 'trim':
            next = lines.map((l) => l.replace(/[ \t]+$/, '')).join(eol)
            msg = t.trimmed
            break
          case 'upper':
            next = current.content.toUpperCase()
            msg = t.toUpper
            break
          case 'lower':
            next = current.content.toLowerCase()
            msg = t.toLower
            break
        }
        updateCurrent({ content: next, dirty: true })
        notify(msg)
      } catch {
        notify(t.invalidJson)
      }
    },
    [current.content, current.lineEnding, notify, t, updateCurrent]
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
    notify(t.replacedOne)
  }, [current.content, matchIdx, matches, notify, replaceText, t, updateCurrent])

  const replaceAll = useCallback(() => {
    if (!findText || matches.length === 0) return
    try {
      const flags = matchCase ? 'g' : 'gi'
      const regex = new RegExp(useRegex ? findText : escapeRegExp(findText), flags)
      const nextContent = current.content.replace(regex, replaceText)
      updateCurrent({ content: nextContent, dirty: true })
      notify(t.replacedMany(matches.length))
    } catch {
      notify(t.invalidRegex)
    }
  }, [current.content, findText, matchCase, matches.length, notify, replaceText, t, updateCurrent, useRegex])

  const toggleLineEnding = useCallback(() => {
    const nextEnding: 'LF' | 'CRLF' = current.lineEnding === 'LF' ? 'CRLF' : 'LF'
    const normalized = current.content.replace(/\r\n|\r|\n/g, nextEnding === 'CRLF' ? '\r\n' : '\n')
    updateCurrent({ content: normalized, lineEnding: nextEnding, dirty: true })
    notify(t.eolChanged(nextEnding))
  }, [current.content, current.lineEnding, notify, t, updateCurrent])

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
  }, [closeTab, createTab, current.id, handleOpenFile, handleSave, handleSaveAs, mac, showFind, showLangMenu, showTools])

  const lineCount = useMemo(() => (current.content.match(/\n/g) || []).length + 1, [current.content])
  const isMarkdown = current.language === 'Markdown'
  const previewHtml = useMemo(
    () => (isMarkdown && showPreview ? renderMarkdown(current.content) : ''),
    [current.content, isMarkdown, showPreview]
  )
  const displayLang = (lang: string) => (lang === 'Plain Text' ? t.plainText : lang)

  return (
    <div className={dark ? 'app dark' : 'app'}>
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
          {tabs.map((tab) => (
            <div
              key={tab.id}
              role="tab"
              tabIndex={0}
              aria-selected={tab.id === current.id}
              className={'tab ' + (tab.id === current.id ? 'active' : '')}
              onClick={() => setActive(tab.id)}
              onMouseDown={(e) => {
                if (e.button === 1) {
                  e.preventDefault()
                  closeTab(tab.id)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setActive(tab.id)
              }}
              title={tab.path || tab.name}
            >
              <span className="tab-name">{tab.name}</span>
              {tab.dirty && <span className="dirty-dot" />}
              <button
                type="button"
                className="tab-close"
                title={t.close}
                onClick={(e) => {
                  e.stopPropagation()
                  closeTab(tab.id)
                }}
              >
                <X size={12} />
              </button>
            </div>
          ))}
          <button className="icon-btn new-tab" title={`${t.newTab} (${mac ? '⌘N' : 'Ctrl+N'})`} onClick={createTab}>
            <Plus size={14} />
          </button>
        </div>

        <div className="bar-actions">
          {isMarkdown && (
            <button
              className={'icon-btn ' + (showPreview ? 'on' : '')}
              title={`${t.mdPreview} (${mac ? '⇧⌘V' : 'Ctrl+Shift+V'})`}
              onClick={() => setShowPreview((v) => !v)}
            >
              <Eye size={15} />
            </button>
          )}
          <button
            className={'icon-btn ' + (showFind ? 'on' : '')}
            title={`${t.findReplace} (${mac ? '⌘F' : 'Ctrl+F'})`}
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
              title={t.menu}
              onClick={() => setShowTools((v) => !v)}
            >
              <MoreHorizontal size={16} />
            </button>
            {showTools && (
              <div className="popover glass-float">
                <button onClick={() => { setShowTools(false); void handleOpenFile() }}>
                  <span>{t.openFile}</span><kbd>{mac ? '⌘O' : 'Ctrl+O'}</kbd>
                </button>
                <button onClick={() => { setShowTools(false); void handleSave() }}>
                  <span>{t.save}</span><kbd>{mac ? '⌘S' : 'Ctrl+S'}</kbd>
                </button>
                <button onClick={() => void handleSaveAs()}>
                  <span>{t.saveAs}</span><kbd>{mac ? '⇧⌘S' : 'Ctrl+Shift+S'}</kbd>
                </button>
                <div className="pop-sep" />
                {isMarkdown && (
                  <button onClick={() => { setShowPreview((v) => !v); setShowTools(false) }}>
                    <span>{t.mdPreview}</span><em>{showPreview ? t.on : t.off}</em>
                  </button>
                )}
                <button onClick={() => { setWordWrap((v) => !v); setShowTools(false) }}>
                  <span>{t.wordWrap}</span><em>{wordWrap ? t.on : t.off}</em>
                </button>
                <button onClick={() => { setDark((v) => !v); setShowTools(false) }}>
                  <span>{t.appearance}</span><em>{dark ? t.dark : t.light}</em>
                </button>
                <button onClick={() => { setLocale((l) => (l === 'zh' ? 'en' : 'zh')); setShowTools(false) }}>
                  <span>{t.uiLang}</span><em>{locale === 'zh' ? '中文' : 'English'}</em>
                </button>
                <div className="pop-sep" />
                <button onClick={() => runTool('formatJson')}><span>{t.formatJson}</span></button>
                <button onClick={() => runTool('minifyJson')}><span>{t.minifyJson}</span></button>
                <button onClick={() => runTool('sort')}><span>{t.sortLines}</span></button>
                <button onClick={() => runTool('dedupe')}><span>{t.dedupeLines}</span></button>
                <button onClick={() => runTool('removeEmpty')}><span>{t.removeEmpty}</span></button>
                <button onClick={() => runTool('trim')}><span>{t.trimSpaces}</span></button>
                <button onClick={() => runTool('upper')}><span>{t.upper}</span></button>
                <button onClick={() => runTool('lower')}><span>{t.lower}</span></button>
                <div className="pop-sep" />
                <button onClick={() => void handleCheckUpdates()}>
                  <span>{t.checkUpdates}</span><em>v{APP_VERSION}</em>
                </button>
              </div>
            )}
          </div>
        </div>

        {isTauri() && (
          <div className="win-controls">
            <button className="win-btn" title={t.minimize} onClick={() => void minimizeWindow()}>
              <Minus size={13} />
            </button>
            <button className="win-btn" title={t.maximize} onClick={() => void toggleMaximizeWindow()}>
              <Square size={11} />
            </button>
            <button className="win-btn close-btn" title={t.close} onClick={() => void closeWindow()}>
              <X size={14} />
            </button>
          </div>
        )}
      </header>

      <main className="editor-stage">
        {showFind && (
          <div className="find-float glass-float">
            <div className="find-row">
              <input
                ref={findInputRef}
                placeholder={t.findPlaceholder}
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') jumpToMatch(e.shiftKey ? -1 : 1)
                }}
              />
              <button
                className={'mini-toggle ' + (matchCase ? 'on' : '')}
                title={t.matchCase}
                onClick={() => setMatchCase((v) => !v)}
              >
                Aa
              </button>
              <button
                className={'mini-toggle ' + (useRegex ? 'on' : '')}
                title={t.regex}
                onClick={() => setUseRegex((v) => !v)}
              >
                .*
              </button>
              <span className="match-badge">
                {findText ? (matches.length ? `${(matchIdx % matches.length) + 1}/${matches.length}` : '0/0') : ''}
              </span>
              <button className="mini-btn" title={t.prev} onClick={() => jumpToMatch(-1)}>
                <ChevronUp size={14} />
              </button>
              <button className="mini-btn" title={t.next} onClick={() => jumpToMatch(1)}>
                <ChevronDown size={14} />
              </button>
              <button className="mini-btn" title={`${t.close} (Esc)`} onClick={() => setShowFind(false)}>
                <X size={14} />
              </button>
            </div>
            <div className="find-row">
              <input
                placeholder={t.replacePlaceholder}
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
              />
              <button className="mini-action" onClick={replaceCurrent}>
                {t.replace}
              </button>
              <button className="mini-action" onClick={replaceAll}>
                {t.replaceAll}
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
          <aside className="md-preview" dangerouslySetInnerHTML={{ __html: previewHtml }} />
        )}
      </main>

      <footer className="statusbar">
        <span className="status-path" title={current.path || current.name}>
          {toast || current.path || t.ready}
        </span>
        <div className="status-meta">
          {updateInfo && (
            <button
              className="update-pill"
              disabled={updating}
              title={t.updateAvailable(updateInfo.tag)}
              onClick={() => void handleInstallUpdate()}
            >
              <ArrowUpCircle size={12} />
              <span>{updating ? t.updating : t.updateTo(updateInfo.tag)}</span>
            </button>
          )}
          <span>{t.lnCol(cursor.line, cursor.col, cursor.selected)}</span>
          <span>{t.lines(lineCount)}</span>
          <div className="lang-wrap" ref={langMenuRef}>
            <button
              className="status-btn lang-trigger"
              title={t.selectLang}
              onClick={() => setShowLangMenu((v) => !v)}
            >
              {!current.languageManual && <span className="auto-dot" title={t.autoDetected} />}
              <span>{displayLang(current.language)}</span>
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
                    <span>{displayLang(lang)}</span>
                    {lang === current.language && <Check size={12} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span>{current.encoding}</span>
          <button className="status-btn" title={t.switchEol} onClick={toggleLineEnding}>
            {current.lineEnding}
          </button>
        </div>
      </footer>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
