import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpCircle,
  Check,
  ChevronUp,
  GitBranch,
  Lock,
  Minus,
  Pin,
  Plus,
  Search,
  Square,
  X,
} from 'lucide-react'
import { CodeEditor, type CursorInfo } from './components/CodeEditor'
import { CommandPalette, type PaletteCommand } from './components/CommandPalette'
const DiffView = lazy(() => import('./components/DiffView').then((m) => ({ default: m.DiffView })))
import { FileTree } from './components/FileTree'
const LineToolsModal = lazy(() => import('./components/LineToolsModal').then((m) => ({ default: m.LineToolsModal })))
import { MacroModal, runMacroSteps, type MacroStep } from './components/MacroModal'
import { QuickOpenModal, type QuickItem } from './components/QuickOpenModal'
import { SettingsModal, type ThemeId } from './components/SettingsModal'
const ShortcutsModal = lazy(() => import('./components/ShortcutsModal').then((m) => ({ default: m.ShortcutsModal })))
const SnippetsModal = lazy(() => import('./components/SnippetsModal').then((m) => ({ default: m.SnippetsModal })))
const ClipboardHistoryModal = lazy(() => import('./components/ClipboardHistoryModal').then((m) => ({ default: m.ClipboardHistoryModal })))
const DataTreeModal = lazy(() => import('./components/DataTreeModal').then((m) => ({ default: m.DataTreeModal })))
const LogFilterModal = lazy(() => import('./components/LogFilterModal').then((m) => ({ default: m.LogFilterModal })))
const CsvTableView = lazy(() => import('./components/CsvTableView').then((m) => ({ default: m.CsvTableView })))
const ColumnEditModal = lazy(() => import('./components/ColumnEditModal').then((m) => ({ default: m.ColumnEditModal })))
const RegexLabModal = lazy(() => import('./components/RegexLabModal').then((m) => ({ default: m.RegexLabModal })))
const CurlStudioModal = lazy(() => import('./components/CurlStudioModal').then((m) => ({ default: m.CurlStudioModal })))
const DocHealthModal = lazy(() => import('./components/DocHealthModal').then((m) => ({ default: m.DocHealthModal })))
const ThemeStudioModal = lazy(() => import('./components/ThemeStudioModal').then((m) => ({ default: m.ThemeStudioModal })))
const UserScriptsModal = lazy(() => import('./components/UserScriptsModal').then((m) => ({ default: m.UserScriptsModal })))
const CronModal = lazy(() => import('./components/CronModal').then((m) => ({ default: m.CronModal })))
const ExternalToolsModal = lazy(() => import('./components/ExternalToolsModal').then((m) => ({ default: m.ExternalToolsModal })))
import { maskSensitiveText, renderCodeCardSvg } from './lib/codeCard'
const RemoteSshModal = lazy(() => import('./components/RemoteSshModal').then((m) => ({ default: m.RemoteSshModal })))
const ColorStudioModal = lazy(() => import('./components/ColorStudioModal').then((m) => ({ default: m.ColorStudioModal })))
const BaseConverterModal = lazy(() => import('./components/BaseConverterModal').then((m) => ({ default: m.BaseConverterModal })))
const AiAssistantModal = lazy(() => import('./components/AiAssistantModal').then((m) => ({ default: m.AiAssistantModal })))
const GitHistoryModal = lazy(() => import('./components/GitHistoryModal').then((m) => ({ default: m.GitHistoryModal })))
const VaultModal = lazy(() => import('./components/VaultModal').then((m) => ({ default: m.VaultModal })))
import { exportProfileBundle, importProfileBundle } from './lib/profileSync'
import { applyCustomThemeToDom, loadCustomTheme, saveCustomTheme, type CustomThemeConfig } from './lib/themeEngine'
import { toggleMarkdownCheckboxAt } from './lib/docHealth'
import { FILE_TEMPLATES } from './lib/templates'
import { SessionsModal, loadSessions, persistSessions, type WorkspaceSession } from './components/SessionsModal'
import { MarkdownPreview } from './components/MarkdownPreview'
import { OutputDock } from './components/OutputDock'
import { UpdateModal } from './components/UpdateModal'
import { useClipboardHistory } from './hooks/useClipboardHistory'
import { useCrashRecovery } from './hooks/useCrashRecovery'
import { buildStandaloneHtml, inlineLocalImagesInHtml } from './lib/markdownExport'
import type { RecoveryDraft } from './lib/tauri'
import { FindDialog, type FindTab, type SearchMode } from './components/FindDialog'
import { ChunkViewer } from './components/ChunkViewer'
import { HexView } from './components/HexView'
import { StatusBar } from './components/StatusBar'
import { TabBar } from './components/TabBar'
import { buildSearchRegex, escapeRegExp, findMatches, unescapeExtended, type MatchItem, type SearchResultEntry } from './lib/searchEngine'
import { SUPPORTED_ENCODINGS, makeEmptyTab, type MdViewMode, type MenuKey, type Tab } from './types/editor'
import { SUPPORTED_LANGUAGES, detectLanguage } from './lib/detectLanguage'
import { extractSymbols } from './lib/extractSymbols'
import { detectIndentation, formatSql, formatXmlHtml, minifyXmlHtml } from './lib/formatCode'
import { I18N, type Locale } from './lib/i18n'
import {
  alignMarkdownTable,
  base64DecodeUtf8,
  base64EncodeUtf8,
  computeSelectionStats,
  countLineFrequencies,
  csvToMarkdownTable,
  convertTimestampOrDate,
  decodeJwtToken,
  extractUniqueEmails,
  extractUniqueIps,
  extractUniqueUrls,
  jsonStringEscape,
  jsonStringUnescape,
  linesToCommaList,
  linesToSqlIn,
  sortJsonKeys,
  stripAnsiCodes,
  toggleCamelSnake,
  unicodeEscape,
  unicodeUnescape,
  urlDecodeText,
  urlEncodeText,
} from './lib/devTools'
import { formatPythonDict, jsonToPythonDict, minifyPythonDict, pythonDictToJson } from './lib/pythonDict'
import { jsonToYaml, yamlToJson } from './lib/yamlJson'
import { validateDocumentSyntax, type SyntaxIssue } from './lib/validateSyntax'
import { estimateMarkdownReading, renderMarkdown } from './lib/renderMarkdown'
import {
  closeWindow,
  downloadAndInstallUpdate,
  getFileMtime,
  getStartupFiles,
  gitShowHead,
  gitWorkspaceStatus,
  openNewWindow,
  readImageDataUrl,
  runScript,
  saveBinaryAsset,
  type ScriptRunResult,
  type GitStatusInfo,
  isMacOS,
  isTauri,
  isWindows,
  minimizeWindow,
  openExternalUrl,
  openFileByPath,
  pickAndOpenFile,
  listDirectoryTree,
  pickFolder,
  revealInExplorer,
  type TreeEntry,
  replaceInDirectory,
  searchInDirectory,
  reopenFileWithEncoding,
  saveFile,
  saveFileAs,
  setWindowTitle,
  startWindowDragging,
  toggleMaximizeWindow,
} from './lib/tauri'
import logoUrl from './assets/logo.png'
import './styles/liquid-glass.css'

const APP_VERSION = '6.0.0'
const SESSION_KEY = 'notepad-session-v3'
const LOCALE_KEY = 'notepad-locale'
const FONT_KEY = 'editormm-font-size'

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
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('editormm-theme')
    if (saved === 'obsidian' || saved === 'nord' || saved === 'paper' || saved === 'crystal') return saved
    return saved === 'light' ? 'crystal' : 'obsidian'
  })
  const dark = theme === 'obsidian' || theme === 'nord'
  const [autoSave, setAutoSave] = useState(() => localStorage.getItem('editormm-autosave') === 'true')
  const [treeWidth, setTreeWidth] = useState<number>(() => {
    const w = Number(localStorage.getItem('editormm-tree-width'))
    return w >= 160 && w <= 420 ? w : 228
  })
  const [quickMode, setQuickMode] = useState<'files' | 'symbols' | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [zenMode, setZenMode] = useState(false)
  const [resultsHeight, setResultsHeight] = useState(200)
  const [resultsLimit, setResultsLimit] = useState(300)
  const [fontFamily, setFontFamily] = useState<'mono' | 'sans' | 'serif'>(() => {
    const f = localStorage.getItem('editormm-font-family')
    return f === 'sans' || f === 'serif' ? f : 'mono'
  })
  const [lineHeight, setLineHeight] = useState<number>(() => {
    const lh = Number(localStorage.getItem('editormm-line-height'))
    return lh >= 1.35 && lh <= 2.05 ? lh : 1.65
  })
  const [showStats, setShowStats] = useState(false)
  const [showLineTools, setShowLineTools] = useState(false)
  const [showMacro, setShowMacro] = useState(false)
  const [showSnippets, setShowSnippets] = useState(false)
  const [showClipHistory, setShowClipHistory] = useState(false)
  const [showLogFilter, setShowLogFilter] = useState(false)
  const [showDataTree, setShowDataTree] = useState(false)
  const [editSubMenu, setEditSubMenu] = useState<'format' | 'dev' | 'lines' | 'bookmarks' | 'studios' | null>(null)
  const [fileSubMenu, setFileSubMenu] = useState<'recent' | 'templates' | null>(null)
  const [viewSubMenu, setViewSubMenu] = useState<'theme' | 'diff' | 'zoom' | null>(null)
  const [csvMode, setCsvMode] = useState<'edit' | 'table'>('edit')
  const [showSessions, setShowSessions] = useState(false)
  const [showColumnEdit, setShowColumnEdit] = useState(false)
  const [showRegexLab, setShowRegexLab] = useState(false)
  const [showCurlStudio, setShowCurlStudio] = useState(false)
  const [showDocHealth, setShowDocHealth] = useState(false)
  const [showThemeStudio, setShowThemeStudio] = useState(false)
  const [showUserScripts, setShowUserScripts] = useState(false)
  const [showCron, setShowCron] = useState(false)
  const [showExtTools, setShowExtTools] = useState(false)
  const [showRemoteSsh, setShowRemoteSsh] = useState(false)
  const [showColorStudio, setShowColorStudio] = useState(false)
  const [showBaseConv, setShowBaseConv] = useState(false)
  const [showAiModal, setShowAiModal] = useState(false)
  const [showGitHistory, setShowGitHistory] = useState(false)
  const [showVault, setShowVault] = useState(false)
  const [showQuickBar, setShowQuickBar] = useState(() => localStorage.getItem('editormm-quickbar') === 'true')
  useEffect(() => { localStorage.setItem('editormm-quickbar', String(showQuickBar)) }, [showQuickBar])
  const [customTheme, setCustomTheme] = useState<CustomThemeConfig>(loadCustomTheme)
  useEffect(() => { applyCustomThemeToDom(customTheme); saveCustomTheme(customTheme) }, [customTheme])
  const [sessions, setSessions] = useState<WorkspaceSession[]>(loadSessions)
  const [replacePreview, setReplacePreview] = useState<{ files: Array<{ path: string; name: string; count: number }>; totalHits: number } | null>(null)
  const clipHistory = useClipboardHistory()
  const [keymapPreset, setKeymapPreset] = useState<'notepadpp' | 'vscode'>(() =>
    localStorage.getItem('editormm-keymap') === 'vscode' ? 'vscode' : 'notepadpp'
  )
  const [showHex, setShowHex] = useState(false)
  const [docHashes, setDocHashes] = useState<{ sha256: string; sha1: string } | null>(null)
  const [syntaxIssue, setSyntaxIssue] = useState<SyntaxIssue | null>(null)
  const [wordWrap, setWordWrap] = useState(() => localStorage.getItem('editormm-wrap') === 'true')
  const [tabSize, setTabSize] = useState<number>(() => {
    const n = Number(localStorage.getItem('editormm-tab-size'))
    return n === 4 ? 4 : 2
  })
  const [useTabs, setUseTabs] = useState(() => localStorage.getItem('editormm-use-tabs') === 'true')
  const [showPalette, setShowPalette] = useState(false)
  const [showIndentMenu, setShowIndentMenu] = useState(false)
  const [showWhitespace, setShowWhitespace] = useState(() => localStorage.getItem('editormm-ws') === 'true')
  const [showMinimap, setShowMinimap] = useState(() => localStorage.getItem('editormm-minimap') === 'true')
  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem(FONT_KEY))
    return saved >= 10 && saved <= 28 ? saved : 13.5
  })
  const [showFind, setShowFind] = useState(false)
  const [showGoto, setShowGoto] = useState(false)
  const [gotoInput, setGotoInput] = useState('')
  const [gotoLine, setGotoLine] = useState<{ line: number; seq: number } | null>(null)
  const [pendingCloseId, setPendingCloseId] = useState<string | null>(null)
  const [dragTabId, setDragTabId] = useState<string | null>(null)
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null)
  const [renameVal, setRenameVal] = useState('')
  const [openMenu, setOpenMenu] = useState<MenuKey>(null)
  const [mdMode, setMdMode] = useState<MdViewMode>('edit')
  const [showLangMenu, setShowLangMenu] = useState(false)
  const [showEncMenu, setShowEncMenu] = useState(false)
  const [encActionMode, setEncActionMode] = useState<'reopen' | 'convert'>('reopen')
  const [updateInfo, setUpdateInfo] = useState<{
    tag: string
    url: string
    body?: string
    assetUrl?: string
    assetName?: string
    assetSize?: number
  } | null>(null)
  const [showUpdateModal, setShowUpdateModal] = useState(false)
  const [updateProgress, setUpdateProgress] = useState<{ downloaded: number; total: number }>({
    downloaded: 0,
    total: 0,
  })
  const [updating, setUpdating] = useState(false)
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [findTab, setFindTab] = useState<FindTab>('find')
  const [matchCase, setMatchCase] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [wrapAround, setWrapAround] = useState(true)
  const [backward, setBackward] = useState(false)
  const [inSelection, setInSelection] = useState(false)
  const [searchMode, setSearchMode] = useState<SearchMode>('normal')
  const [dotAll, setDotAll] = useState(false)
  const [dirPath, setDirPath] = useState('')
  const [dirFilters, setDirFilters] = useState('*.*')
  const [includeSubdirs, setIncludeSubdirs] = useState(true)
  const [searchingDir, setSearchingDir] = useState(false)
  const [findStatus, setFindStatus] = useState('')
  const [findHistory, setFindHistory] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('editormm-find-hist') || '[]') } catch { return [] }
  })
  const [replaceHistory, setReplaceHistory] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('editormm-rep-hist') || '[]') } catch { return [] }
  })
  const [searchResults, setSearchResults] = useState<{ title: string; items: SearchResultEntry[] } | null>(null)
  const [scriptOutput, setScriptOutput] = useState<{ title: string; running: boolean; res?: ScriptRunResult; error?: string } | null>(null)
  useEffect(() => {
    setResultsLimit(300)
  }, [searchResults])
  const [markedRanges, setMarkedRanges] = useState<Record<string, MatchItem[]>>({})
  const [bookmarksMap, setBookmarksMap] = useState<Record<string, number[]>>({})
  const [diffState, setDiffState] = useState<{ leftTitle: string; rightTitle: string; leftText: string; rightText: string } | null>(null)
  const [splitTabId, setSplitTabId] = useState<string | null>(null)
  const [splitDir, setSplitDir] = useState<'vertical' | 'horizontal'>('vertical')
  const [tailing, setTailing] = useState(false)
  const [scrollToBottomSeq, setScrollToBottomSeq] = useState(0)
  const [foldAction, setFoldAction] = useState<{ kind: 'foldAll' | 'unfoldAll'; seq: number } | null>(null)
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null)
  const [tabCtxMenu, setTabCtxMenu] = useState<{ x: number; y: number; tabId: string } | null>(null)
  const [showTree, setShowTree] = useState(false)
  const [workspaceDir, setWorkspaceDir] = useState(() => localStorage.getItem('editormm-workspace-dir') || '')
  const [treeEntries, setTreeEntries] = useState<TreeEntry[]>([])
  const [gitInfo, setGitInfo] = useState<GitStatusInfo | null>(null)
  const [recentFiles, setRecentFiles] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('editormm-recent-files') || '[]') } catch { return [] }
  })
  const closedTabsRef = useRef<Tab[]>([])
  const [matchIdx, setMatchIdx] = useState(0)
  const [selectionRange, setSelectionRange] = useState<{ from: number; to: number } | null>(null)
  const [cursor, setCursor] = useState<CursorInfo>({ line: 1, col: 1, selected: 0, selectedText: '', selFrom: 0, selTo: 0 })
  const [toast, setToast] = useState('')
  const findInputRef = useRef<HTMLInputElement>(null)
  const replaceInputRef = useRef<HTMLInputElement>(null)
  const gotoInputRef = useRef<HTMLInputElement>(null)
  const menubarRef = useRef<HTMLDivElement>(null)
  const langMenuRef = useRef<HTMLDivElement>(null)
  const encMenuRef = useRef<HTMLDivElement>(null)
  const indentMenuRef = useRef<HTMLDivElement>(null)
  const mdPreviewRef = useRef<HTMLElement>(null)
  const tabsScrollRef = useRef<HTMLDivElement>(null)
  const toastTimer = useRef<number | null>(null)

  const mac = useMemo(() => isMacOS(), [])
  const current = useMemo(() => tabs.find((tab) => tab.id === active) ?? tabs[0], [tabs, active])
  const pendingCloseTab = useMemo(
    () => (pendingCloseId ? tabs.find((tab) => tab.id === pendingCloseId) ?? null : null),
    [pendingCloseId, tabs]
  )

  const notify = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 3200)
  }, [])

  const handleRestoreDrafts = useCallback(
    (drafts: RecoveryDraft[]) => {
      if (drafts.length === 0) return
      let restoredCount = 0
      setTabs((prev) => {
        const existingIds = new Set(prev.map((tb) => tb.id))
        const existingContents = new Set(prev.map((tb) => tb.content))
        const additions: Tab[] = []
        for (const d of drafts) {
          if (existingIds.has(d.id) || existingContents.has(d.content)) continue
          additions.push({
            id: d.id,
            name: d.title || 'Untitled',
            content: d.content,
            dirty: true,
            language: d.language || 'Plain Text',
            encoding: d.encoding || 'UTF-8',
            lineEnding: d.eol === 'CRLF' ? 'CRLF' : 'LF',
          })
          restoredCount += 1
        }
        if (additions.length === 0) return prev
        const onlyEmptyUntitled =
          prev.length === 1 && !prev[0].path && !prev[0].dirty && prev[0].content === ''
        return onlyEmptyUntitled ? additions : [...prev, ...additions]
      })
      if (restoredCount > 0) {
        notify(
          locale === 'zh'
            ? `已从磁盘恢复 ${restoredCount} 个未保存草稿`
            : `Restored ${restoredCount} unsaved draft(s) from disk`
        )
      }
    },
    [locale, notify]
  )

  useCrashRecovery({ tabs, onRestoreDrafts: handleRestoreDrafts })

  useEffect(() => {
    const el = tabsScrollRef.current?.querySelector('.tab.active') as HTMLElement | null
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
  }, [active])

  useEffect(() => {
    localStorage.setItem(LOCALE_KEY, locale)
  }, [locale])

  useEffect(() => {
    localStorage.setItem(FONT_KEY, String(fontSize))
  }, [fontSize])

  useEffect(() => {
    localStorage.setItem('editormm-theme', theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('editormm-autosave', String(autoSave))
  }, [autoSave])

  useEffect(() => {
    localStorage.setItem('editormm-tree-width', String(treeWidth))
  }, [treeWidth])

  useEffect(() => {
    localStorage.setItem('editormm-font-family', fontFamily)
    localStorage.setItem('editormm-line-height', String(lineHeight))
  }, [fontFamily, lineHeight])

  useEffect(() => {
    localStorage.setItem('editormm-wrap', String(wordWrap))
  }, [wordWrap])

  useEffect(() => {
    localStorage.setItem('editormm-ws', String(showWhitespace))
  }, [showWhitespace])

  useEffect(() => {
    localStorage.setItem('editormm-minimap', String(showMinimap))
  }, [showMinimap])

  useEffect(() => {
    localStorage.setItem('editormm-keymap', keymapPreset)
  }, [keymapPreset])

  useEffect(() => {
    localStorage.setItem('editormm-tab-size', String(tabSize))
    localStorage.setItem('editormm-use-tabs', String(useTabs))
  }, [tabSize, useTabs])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const lightweight = tabs.map((tb) =>
          tb.path && tb.content.length > 1_000_000 ? { ...tb, content: '' } : tb
        )
        localStorage.setItem(SESSION_KEY, JSON.stringify(lightweight))
      } catch {
        // Ignore storage quota errors
      }
    }, 800)
    return () => window.clearTimeout(timer)
  }, [tabs])

  useEffect(() => {
    const mark = current.dirty ? ' •' : ''
    void setWindowTitle(`${current.name}${mark} — Editor--`)
  }, [current.dirty, current.name])

  useEffect(() => {
    if (!openMenu && !showLangMenu && !showEncMenu && !showIndentMenu && !ctxMenu && !tabCtxMenu) return
    const onDocClick = (e: MouseEvent) => {
      if (openMenu && menubarRef.current && !menubarRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
      }
      if (showLangMenu && langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setShowLangMenu(false)
      }
      if (showEncMenu && encMenuRef.current && !encMenuRef.current.contains(e.target as Node)) {
        setShowEncMenu(false)
      }
      if (ctxMenu && !(e.target as HTMLElement).closest('.ctx-menu')) {
        setCtxMenu(null)
      }
      if (tabCtxMenu && !(e.target as HTMLElement).closest('.ctx-menu')) {
        setTabCtxMenu(null)
      }
      if (showIndentMenu && indentMenuRef.current && !indentMenuRef.current.contains(e.target as Node)) {
        setShowIndentMenu(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [ctxMenu, openMenu, showEncMenu, showIndentMenu, showLangMenu, tabCtxMenu])

  const updateTabById = useCallback((id: string, patch: Partial<Tab>) => {
    setTabs((prev) => prev.map((tab) => (tab.id === id ? { ...tab, ...patch } : tab)))
  }, [])

  const updateCurrent = useCallback(
    (patch: Partial<Tab>) => updateTabById(current.id, patch),
    [current.id, updateTabById]
  )

  const createTab = useCallback(() => {
    setOpenMenu(null)
    const nextTab = makeEmptyTab(tabs.length + 1, t.untitled)
    setTabs((prev) => [...prev, nextTab])
    setActive(nextTab.id)
  }, [t.untitled, tabs.length])

  const createTabFromClipboard = useCallback(async () => {
    setOpenMenu(null)
    try {
      const clip = await navigator.clipboard.readText()
      if (!clip) {
        notify(t.clipboardEmpty)
        return
      }
      const id = crypto.randomUUID()
      const name = `Clipboard-${tabs.length + 1}`
      const lang = detectLanguage(name, clip)
      setTabs((prev) => [
        ...prev,
        {
          id,
          name,
          content: clip,
          dirty: true,
          language: lang,
          languageManual: false,
          encoding: 'UTF-8',
          lineEnding: clip.includes('\r\n') ? 'CRLF' : 'LF',
        },
      ])
      setActive(id)
    } catch {
      notify(t.clipboardEmpty)
    }
  }, [notify, t.clipboardEmpty, tabs.length])

  const forceCloseTab = useCallback(
    (id: string) => {
      setOpenMenu(null)
      setPendingCloseId(null)
      if (splitTabId === id) setSplitTabId(null)
      setTabs((prev) => {
        const closing = prev.find((tab) => tab.id === id)
        if (closing && (closing.path || closing.content.length > 0)) {
          closedTabsRef.current = [closing, ...closedTabsRef.current].slice(0, 15)
        }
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
    [active, splitTabId, t.untitled]
  )

  const requestCloseTab = useCallback(
    (id: string) => {
      const target = tabs.find((tab) => tab.id === id)
      if (target?.pinned) return
      if (target && target.dirty && target.content.length > 0) {
        setPendingCloseId(id)
        return
      }
      forceCloseTab(id)
    },
    [forceCloseTab, tabs]
  )

  const togglePinTab = useCallback((id: string) => {
    setTabCtxMenu(null)
    setTabs((prev) => {
      const next = prev.map((tb) => (tb.id === id ? { ...tb, pinned: !tb.pinned } : tb))
      const pinned = next.filter((tb) => tb.pinned)
      const normal = next.filter((tb) => !tb.pinned)
      return [...pinned, ...normal]
    })
  }, [])

  const focusEditor = useCallback(() => {
    window.setTimeout(() => {
      document.querySelector<HTMLElement>('.cm-content')?.focus()
    }, 20)
  }, [])

  const commitTabRename = useCallback(
    (id: string) => {
      const trimmed = renameVal.trim()
      setRenamingTabId(null)
      if (!trimmed) return
      setTabs((prev) =>
        prev.map((tb) =>
          tb.id === id
            ? {
                ...tb,
                name: trimmed,
                language: tb.languageManual ? tb.language : detectLanguage(trimmed, tb.content),
              }
            : tb
        )
      )
    },
    [renameVal]
  )

  const toggleReadOnlyTab = useCallback(
    (id?: string) => {
      setTabCtxMenu(null)
      setOpenMenu(null)
      const targetId = id ?? current.id
      const target = tabs.find((tb) => tb.id === targetId)
      if (!target) return
      const nextRo = !target.readOnly
      setTabs((prev) => prev.map((tb) => (tb.id === targetId ? { ...tb, readOnly: nextRo } : tb)))
      notify(nextRo ? t.readOnlyOn : t.readOnlyOff)
    },
    [current.id, notify, t.readOnlyOff, t.readOnlyOn, tabs]
  )

  const reorderTabs = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return
    setTabs((prev) => {
      const fromIdx = prev.findIndex((tab) => tab.id === fromId)
      const toIdx = prev.findIndex((tab) => tab.id === toId)
      if (fromIdx === -1 || toIdx === -1) return prev
      const next = [...prev]
      const [moved] = next.splice(fromIdx, 1)
      next.splice(toIdx, 0, moved)
      return next
    })
  }, [])


  const loadWorkspaceDir = useCallback(async (dir: string) => {
    if (!dir) return
    setWorkspaceDir(dir)
    localStorage.setItem('editormm-workspace-dir', dir)
    try {
      const entries = await listDirectoryTree(dir, 4)
      setTreeEntries(entries)
      void gitWorkspaceStatus(dir).then(setGitInfo).catch(() => setGitInfo(null))
    } catch {
      setTreeEntries([])
    }
  }, [])

  useEffect(() => {
    if (showTree && workspaceDir && treeEntries.length === 0) {
      void loadWorkspaceDir(workspaceDir)
    }
  }, [loadWorkspaceDir, showTree, treeEntries.length, workspaceDir])

  const openParentFolderInSidebar = useCallback(
    async (filePath?: string) => {
      setTabCtxMenu(null)
      setOpenMenu(null)
      const p = filePath ?? current.path
      if (!p || !isTauri()) {
        notify(t.noDiskFile)
        return
      }
      const sep = p.includes('\\') ? '\\' : '/'
      const idx = p.lastIndexOf(sep)
      if (idx <= 0) return
      const dir = p.slice(0, idx)
      setShowTree(true)
      await loadWorkspaceDir(dir)
    },
    [current.path, loadWorkspaceDir, notify, t.noDiskFile]
  )

  const handleOpenWorkspaceFolder = useCallback(async () => {
    setOpenMenu(null)
    const dir = await pickFolder()
    if (!dir) return
    setShowTree(true)
    await loadWorkspaceDir(dir)
  }, [loadWorkspaceDir])

  const reopenClosedTab = useCallback(() => {
    setOpenMenu(null)
    const last = closedTabsRef.current.shift()
    if (!last) {
      notify(t.noClosedTabs)
      return
    }
    const restored = { ...last, id: crypto.randomUUID() }
    setTabs((prev) => [...prev, restored])
    setActive(restored.id)
  }, [notify, t.noClosedTabs])

  const closeOtherTabs = useCallback((keepId: string) => {
    setTabCtxMenu(null)
    setTabs((prev) => {
      const kept = prev.filter((tb) => tb.id === keepId || tb.pinned)
      if (kept.length === 0) return prev
      for (const tb of prev) {
        if (tb.id !== keepId && !tb.pinned && (tb.path || tb.content.length > 0)) {
          closedTabsRef.current = [tb, ...closedTabsRef.current].slice(0, 15)
        }
      }
      if (!kept.some((tb) => tb.id === active)) setActive(kept[0].id)
      return kept
    })
  }, [active])

  const closeRightTabs = useCallback((pivotId: string) => {
    setTabCtxMenu(null)
    setTabs((prev) => {
      const idx = prev.findIndex((tb) => tb.id === pivotId)
      if (idx === -1) return prev
      const removed = prev.slice(idx + 1).filter((tb) => !tb.pinned)
      for (const tb of removed) {
        if (tb.path || tb.content.length > 0) {
          closedTabsRef.current = [tb, ...closedTabsRef.current].slice(0, 15)
        }
      }
      const next = [...prev.slice(0, idx + 1), ...prev.slice(idx + 1).filter((tb) => tb.pinned)]
      if (!next.some((tb) => tb.id === active)) {
        setActive(next[next.length - 1].id)
      }
      return next
    })
  }, [active])

  const closeSavedTabs = useCallback(() => {
    setTabCtxMenu(null)
    setOpenMenu(null)
    let removedCount = 0
    setTabs((prev) => {
      const kept = prev.filter((tb) => tb.dirty || tb.pinned)
      const removable = prev.filter((tb) => !tb.dirty && !tb.pinned)
      if (removable.length === 0) return prev
      // Keep at least 1 tab open (prefer active if all would be closed)
      if (kept.length === 0) {
        const keepOne = prev.find((tb) => tb.id === active) ?? prev[0]
        const actuallyRemoved = prev.filter((tb) => tb.id !== keepOne.id)
        removedCount = actuallyRemoved.length
        for (const tb of actuallyRemoved) {
          if (tb.path || tb.content.length > 0) {
            closedTabsRef.current = [tb, ...closedTabsRef.current].slice(0, 15)
          }
        }
        return [keepOne]
      }
      removedCount = removable.length
      for (const tb of removable) {
        if (tb.path || tb.content.length > 0) {
          closedTabsRef.current = [tb, ...closedTabsRef.current].slice(0, 15)
        }
      }
      if (!kept.some((tb) => tb.id === active)) setActive(kept[0].id)
      return kept
    })
    notify(t.closedSavedCount(removedCount))
  }, [active, notify, t])

  const openOpenedFile = useCallback(
    (opened: { path: string; name: string; content: string; encoding: string; lineEnding: string; mtime?: number; totalBytes?: number; chunked?: boolean }) => {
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
          language: opened.content.length > 5_000_000 ? 'Plain Text' : detectLanguage(opened.name, opened.content),
          languageManual: opened.content.length > 5_000_000,
          largeFile: Boolean(opened.chunked) || opened.content.length > 5_000_000,
          chunked: Boolean(opened.chunked),
          totalBytes: opened.totalBytes,
          encoding: opened.encoding || 'UTF-8',
          lineEnding,
          mtime: opened.mtime,
          externalChanged: false,
        }
        if (prev.length === 1 && !prev[0].path && !prev[0].dirty && prev[0].content === '') {
          setActive(id)
          return [newTab]
        }
        const detected = detectIndentation(opened.content)
        if (detected) {
          setUseTabs(detected.kind === 'tabs')
          setTabSize(detected.size)
        }
        setActive(id)
        return [...prev, newTab]
      })
      if (opened.path) {
        setRecentFiles((prev) => {
          const next = [opened.path, ...prev.filter((p) => p !== opened.path)].slice(0, 10)
          localStorage.setItem('editormm-recent-files', JSON.stringify(next))
          return next
        })
      }
      notify(t.opened(opened.name))
    },
    [notify, t]
  )

  useEffect(() => {
    const urlOpen = new URLSearchParams(window.location.search).get('open')
    if (urlOpen) {
      void openFileByPath(urlOpen).then((opened) => openOpenedFile(opened)).catch(() => {})
    }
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

  useEffect(() => {
    window.__UPDATE_PROGRESS__ = (downloaded: number, total: number) => {
      setUpdateProgress({ downloaded, total })
    }
    return () => {
      delete window.__UPDATE_PROGRESS__
    }
  }, [])

  // Live Tail (tail -f): auto reload & scroll to bottom every 1.2s when enabled
  useEffect(() => {
    if (!tailing || !isTauri() || !current.path) return
    const timer = window.setInterval(() => {
      if (!current.path) return
      void getFileMtime(current.path)
        .then(async (diskMtime) => {
          if (diskMtime > 0 && (!current.mtime || diskMtime > current.mtime)) {
            const opened = await reopenFileWithEncoding(current.path!, current.encoding)
            updateCurrent({
              content: opened.content,
              dirty: false,
              mtime: opened.mtime,
              externalChanged: false,
            })
            setScrollToBottomSeq((n) => n + 1)
          }
        })
        .catch(() => {})
    }, 1200)
    return () => window.clearInterval(timer)
  }, [current.encoding, current.mtime, current.path, tailing, updateCurrent])

  // Check for external modifications on active file (on window focus + 4s interval)
  useEffect(() => {
    if (!isTauri() || !current.path || !current.mtime) return
    const checkMtime = () => {
      if (!current.path || !current.mtime) return
      void getFileMtime(current.path)
        .then((diskMtime) => {
          if (diskMtime > 0 && current.mtime && diskMtime > current.mtime + 500 && !current.externalChanged) {
            updateCurrent({ externalChanged: true })
          }
        })
        .catch(() => {})
    }
    window.addEventListener('focus', checkMtime)
    const timer = window.setInterval(checkMtime, 4000)
    return () => {
      window.removeEventListener('focus', checkMtime)
      window.clearInterval(timer)
    }
  }, [current.externalChanged, current.mtime, current.path, updateCurrent])

  const handleReloadExternal = useCallback(async () => {
    if (!current.path) return
    try {
      const opened = await reopenFileWithEncoding(current.path, current.encoding)
      const lineEnding = opened.lineEnding === 'CRLF' || opened.lineEnding === 'CR' ? opened.lineEnding : 'LF'
      updateCurrent({
        content: opened.content,
        dirty: false,
        encoding: opened.encoding,
        lineEnding,
        mtime: opened.mtime,
        externalChanged: false,
      })
      notify(t.reloaded(current.name))
    } catch (err) {
      notify(t.openFailed(err instanceof Error ? err.message : String(err)))
    }
  }, [current.encoding, current.name, current.path, notify, t, updateCurrent])

  const handleIgnoreExternal = useCallback(async () => {
    if (!current.path) return
    const diskMtime = await getFileMtime(current.path).catch(() => Date.now())
    updateCurrent({ mtime: diskMtime || Date.now(), externalChanged: false })
  }, [current.path, updateCurrent])

  const handleOpenFile = useCallback(async () => {
    setOpenMenu(null)
    try {
      const opened = await pickAndOpenFile()
      if (!opened) return
      openOpenedFile(opened)
    } catch (err) {
      notify(t.openFailed(err instanceof Error ? err.message : String(err)))
    }
  }, [notify, openOpenedFile, t])

  const saveTabById = useCallback(
    async (tab: Tab): Promise<boolean> => {
      try {
        if (tab.path && isTauri()) {
          const mtime = await saveFile(tab.path, tab.content, tab.encoding)
          updateTabById(tab.id, { dirty: false, mtime, externalChanged: false })
          notify(t.saved(tab.name))
          return true
        }
        if (isTauri()) {
          const saved = await saveFileAs(tab.name, tab.content, tab.encoding)
          if (!saved) return false
          const nextLang = tab.languageManual ? tab.language : detectLanguage(saved.name, tab.content)
          updateTabById(tab.id, {
            name: saved.name,
            path: saved.path,
            dirty: false,
            language: nextLang,
            mtime: saved.mtime,
            externalChanged: false,
          })
          notify(t.saved(saved.name))
          return true
        }
        updateTabById(tab.id, { dirty: false })
        notify(t.savedSession)
        return true
      } catch (err) {
        notify(t.saveFailed(err instanceof Error ? err.message : String(err)))
        return false
      }
    },
    [notify, t, updateTabById]
  )

  // Auto-Save (1.5s after typing stops on disk-backed tabs)
  useEffect(() => {
    if (!autoSave || !isTauri() || !current.dirty || !current.path) return
    const snap = current
    const timer = window.setTimeout(() => {
      void saveTabById(snap)
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [autoSave, current, saveTabById])

  const handleSaveAs = useCallback(async () => {
    setOpenMenu(null)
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
        mtime: saved.mtime,
        externalChanged: false,
      })
      notify(t.saved(saved.name))
    } catch (err) {
      notify(t.saveFailed(err instanceof Error ? err.message : String(err)))
    }
  }, [current, notify, t, updateCurrent])

  const handleSave = useCallback(async () => {
    setOpenMenu(null)
    await saveTabById(current)
  }, [current, saveTabById])

  const handleSaveAll = useCallback(async () => {
    setOpenMenu(null)
    let count = 0
    for (const tb of tabs) {
      if (tb.dirty && tb.path) {
        const ok = await saveTabById(tb)
        if (ok) count += 1
      }
    }
    notify(t.savedAll(count))
  }, [notify, saveTabById, t, tabs])

  const handleSelectEncoding = useCallback(
    async (enc: string) => {
      setShowEncMenu(false)
      if (encActionMode === 'reopen' && current.path && isTauri()) {
        try {
          const opened = await reopenFileWithEncoding(current.path, enc)
          updateCurrent({
            content: opened.content,
            encoding: opened.encoding,
            dirty: false,
            mtime: opened.mtime,
            externalChanged: false,
          })
          notify(t.reopenedWithEnc(opened.encoding))
        } catch (err) {
          notify(t.openFailed(err instanceof Error ? err.message : String(err)))
        }
        return
      }
      updateCurrent({ encoding: enc, dirty: true })
      notify(t.encodingSet(enc))
    },
    [current.path, encActionMode, notify, t, updateCurrent]
  )

  const fetchLatestRelease = useCallback(async () => {
    const res = await fetch('https://api.github.com/repos/svendou/Editor--/releases/latest')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const release = (await res.json()) as {
      tag_name?: string
      html_url?: string
      body?: string
      assets?: Array<{ name: string; browser_download_url: string; size?: number }>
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
      url: release.html_url ?? 'https://github.com/svendou/Editor--/releases/latest',
      body: release.body ?? '',
      assetUrl: match?.browser_download_url,
      assetName: match?.name,
      assetSize: match?.size ?? 0,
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
      setUpdateProgress({ downloaded: 0, total: updateInfo.assetSize ?? 0 })
      try {
        const msg = await downloadAndInstallUpdate(
          updateInfo.assetUrl,
          updateInfo.assetName,
          updateInfo.assetSize
        )
        notify(msg)
      } catch (err) {
        notify(t.updateFailed(err instanceof Error ? err.message : String(err)))
        setUpdating(false)
      }
      return
    }
    await openExternalUrl(updateInfo.url)
  }, [notify, t, updateInfo, updating])

  const handleCheckUpdates = useCallback(async () => {
    setOpenMenu(null)
    notify(t.checkingUpdates)
    try {
      const info = await fetchLatestRelease()
      if (info) {
        setUpdateInfo(info)
        setShowUpdateModal(true)
      } else {
        notify(t.upToDate(APP_VERSION))
      }
    } catch {
      notify(t.updateUnavailable)
    }
  }, [fetchLatestRelease, notify, t])



  const insertTextAtCursor = useCallback(
    (snippet: string) => {
      setOpenMenu(null)
      const from = Math.max(0, Math.min(cursor.selFrom, current.content.length))
      const to = Math.max(from, Math.min(cursor.selTo, current.content.length))
      const next = current.content.slice(0, from) + snippet + current.content.slice(to)
      updateCurrent({ content: next, dirty: true })
    },
    [current.content, cursor.selFrom, cursor.selTo, updateCurrent]
  )

  const insertDateTime = useCallback(() => {
    const d = new Date()
    const p2 = (n: number) => String(n).padStart(2, '0')
    const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
    insertTextAtCursor(stamp)
  }, [insertTextAtCursor])

  const insertUuid = useCallback(() => {
    insertTextAtCursor(crypto.randomUUID())
  }, [insertTextAtCursor])

  const handleEditorPaste = useCallback(
    (e: React.ClipboardEvent) => {
      if (current.language !== 'Markdown' || !isTauri() || !current.path) return
      const items = e.clipboardData?.items
      if (!items) return
      let imgFile: File | null = null
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].type.startsWith('image/')) {
          imgFile = items[i].getAsFile()
          break
        }
      }
      if (!imgFile) return
      e.preventDefault()
      const sep = current.path.includes('\\') ? '\\' : '/'
      const idx = current.path.lastIndexOf(sep)
      if (idx <= 0) return
      const baseDir = current.path.slice(0, idx)
      const ext = imgFile.type.includes('jpeg') ? 'jpg' : imgFile.type.includes('webp') ? 'webp' : 'png'
      const d = new Date()
      const p2 = (n: number) => String(n).padStart(2, '0')
      const fname = `img-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.${ext}`
      const reader = new FileReader()
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : ''
        const comma = result.indexOf(',')
        if (comma === -1) return
        const b64 = result.slice(comma + 1)
        void saveBinaryAsset(baseDir, 'assets', fname, b64)
          .then((rel) => {
            insertTextAtCursor(`![${fname}](${rel})`)
            notify(locale === 'zh' ? `已保存图片到 ${rel}` : `Saved image to ${rel}`)
          })
          .catch((err) => {
            notify(err instanceof Error ? err.message : String(err))
          })
      }
      reader.readAsDataURL(imgFile)
    },
    [current.language, current.path, insertTextAtCursor, locale, notify]
  )

  const wrapSelectionWith = useCallback(
    (before: string, after: string, placeholder: string) => {
      setCtxMenu(null)
      setOpenMenu(null)
      const from = Math.max(0, Math.min(cursor.selFrom, current.content.length))
      const to = Math.max(from, Math.min(cursor.selTo, current.content.length))
      const sel = current.content.slice(from, to) || placeholder
      const next = current.content.slice(0, from) + before + sel + after + current.content.slice(to)
      updateCurrent({ content: next, dirty: true })
    },
    [current.content, cursor.selFrom, cursor.selTo, updateCurrent]
  )


  const cloneTabById = useCallback((id: string) => {
    setTabCtxMenu(null)
    const src = tabs.find((tb) => tb.id === id)
    if (!src) return
    const copyId = crypto.randomUUID()
    const copy: Tab = {
      ...src,
      id: copyId,
      name: `${src.name} (copy)`,
      path: undefined,
      dirty: true,
      pinned: false,
      mtime: undefined,
      externalChanged: false,
    }
    setTabs((prev) => [...prev, copy])
    setActive(copyId)
  }, [tabs])

  const copyAsMarkdownBlock = useCallback(async () => {
    setCtxMenu(null)
    setOpenMenu(null)
    const hasSel = cursor.selTo > cursor.selFrom
    const text = hasSel ? current.content.slice(cursor.selFrom, cursor.selTo) : current.content
    const langTag = current.language === 'Plain Text' ? '' : current.language.toLowerCase().replace(/[^a-z0-9]+/g, '')
    await navigator.clipboard.writeText(`\`\`\`${langTag}\n${text}\n\`\`\``)
    notify(t.copiedMdBlock)
  }, [current.content, current.language, cursor.selFrom, cursor.selTo, notify, t.copiedMdBlock])

  const insertMarkdownToc = useCallback(() => {
    setOpenMenu(null)
    const headings = extractSymbols(current.content, 'Markdown')
    if (headings.length === 0) return
    const toc = headings
      .map((h) => {
        const level = Number(h.kind.slice(1)) || 1
        return `${'  '.repeat(Math.max(0, level - 1))}- ${h.name}`
      })
      .join('\n')
    updateCurrent({ content: `## 目录\n\n${toc}\n\n---\n\n${current.content}`, dirty: true })
    notify(t.insertedToc)
  }, [current.content, notify, t.insertedToc, updateCurrent])

  const runDevTool = useCallback(
    (kind: 'b64e' | 'b64d' | 'urle' | 'urld' | 'ts' | 'csv' | 'sql' | 'ue' | 'ud' | 'jesc' | 'junesc' | 'jwt' | 'case' | 'ansi' | 'csvmd' | 'mdalign' | 'jsonsort' | 'freq' | 'urls' | 'ips' | 'emails') => {
      setOpenMenu(null)
      const hasSel = cursor.selTo > cursor.selFrom
      const target = hasSel ? current.content.slice(cursor.selFrom, cursor.selTo) : current.content
      const labels = {
        b64e: t.b64Encode,
        b64d: t.b64Decode,
        urle: t.urlEncode,
        urld: t.urlDecode,
        ts: t.tsConvert,
        csv: t.linesToCsv,
        sql: t.linesToSql,
        ue: t.unicodeEsc,
        ud: t.unicodeUnesc,
        jesc: t.jsonStrEsc,
        junesc: t.jsonStrUnesc,
        jwt: t.decodeJwt,
        case: t.camelSnake,
        ansi: t.stripAnsi,
        csvmd: t.csvToMd,
        mdalign: t.alignMdTable,
        jsonsort: t.sortJsonKeys,
        freq: t.countFreq,
        urls: t.extractUrls,
        ips: t.extractIps,
        emails: t.extractEmails,
      }
      try {
        let out = target
        if (kind === 'b64e') out = base64EncodeUtf8(target)
        else if (kind === 'b64d') out = base64DecodeUtf8(target)
        else if (kind === 'urle') out = urlEncodeText(target)
        else if (kind === 'urld') out = urlDecodeText(target)
        else if (kind === 'ts') out = convertTimestampOrDate(target)
        else if (kind === 'csv') out = linesToCommaList(target)
        else if (kind === 'sql') out = linesToSqlIn(target)
        else if (kind === 'ue') out = unicodeEscape(target)
        else if (kind === 'ud') out = unicodeUnescape(target)
        else if (kind === 'jesc') out = jsonStringEscape(target)
        else if (kind === 'junesc') out = jsonStringUnescape(target)
        else if (kind === 'jwt') out = decodeJwtToken(target)
        else if (kind === 'case') out = toggleCamelSnake(target)
        else if (kind === 'ansi') out = stripAnsiCodes(target)
        else if (kind === 'csvmd') out = csvToMarkdownTable(target)
        else if (kind === 'mdalign') out = alignMarkdownTable(target)
        else if (kind === 'jsonsort') out = sortJsonKeys(target)
        else if (kind === 'freq') out = countLineFrequencies(target)
        else if (kind === 'urls') out = extractUniqueUrls(target)
        else if (kind === 'ips') out = extractUniqueIps(target)
        else if (kind === 'emails') out = extractUniqueEmails(target)

        const nextContent = hasSel
          ? current.content.slice(0, cursor.selFrom) + out + current.content.slice(cursor.selTo)
          : out
        updateCurrent({ content: nextContent, dirty: true })
        notify(t.devToolDone(labels[kind]))
      } catch {
        notify(t.devToolFail(labels[kind]))
      }
    },
    [current.content, cursor.selFrom, cursor.selTo, notify, t, updateCurrent]
  )


  const handleFilterLines = useCallback(
    (mode: 'keep' | 'remove', pattern: string, mCase: boolean, regexMode: boolean) => {
      if (!pattern) return
      const eol = current.lineEnding === 'CRLF' ? '\r\n' : '\n'
      const lines = current.content.split(/\r\n|\r|\n/)
      try {
        const re = regexMode
          ? new RegExp(pattern, mCase ? '' : 'i')
          : new RegExp(escapeRegExp(pattern), mCase ? '' : 'i')
        const kept = lines.filter((l) => (mode === 'keep' ? re.test(l) : !re.test(l)))
        updateCurrent({ content: kept.join(eol), dirty: true })
        setShowLineTools(false)
        notify(
          locale === 'zh'
            ? `已过滤：保留 ${kept.length} / ${lines.length} 行`
            : `Filtered: kept ${kept.length} of ${lines.length} lines`
        )
      } catch {
        notify(t.invalidRegex)
      }
    },
    [current.content, current.lineEnding, locale, notify, t.invalidRegex, updateCurrent]
  )

  const handleExtractMatches = useCallback(
    (pattern: string, mCase: boolean, regexMode: boolean) => {
      if (!pattern) return
      try {
        const re = regexMode
          ? new RegExp(pattern, mCase ? 'g' : 'gi')
          : new RegExp(escapeRegExp(pattern), mCase ? 'g' : 'gi')
        const found: string[] = []
        let m: RegExpExecArray | null
        while ((m = re.exec(current.content)) !== null) {
          if (m[0].length === 0) { re.lastIndex += 1; continue }
          found.push(m[0])
          if (found.length >= 20000) break
        }
        const id = crypto.randomUUID()
        const newTab: Tab = {
          id,
          name: `Extracted-${tabs.length + 1}.txt`,
          content: found.join('\n'),
          dirty: true,
          language: 'Plain Text',
          languageManual: false,
          encoding: 'UTF-8',
          lineEnding: 'LF',
        }
        setTabs((prev) => [...prev, newTab])
        setActive(id)
        setShowLineTools(false)
        notify(locale === 'zh' ? `已提取 ${found.length} 条命中到新标签` : `Extracted ${found.length} match(es)`)
      } catch {
        notify(t.invalidRegex)
      }
    },
    [current.content, locale, notify, t.invalidRegex, tabs.length]
  )

  const handleWrapLines = useCallback(
    (prefix: string, suffix: string) => {
      const eol = current.lineEnding === 'CRLF' ? '\r\n' : '\n'
      const lines = current.content.split(/\r\n|\r|\n/)
      const next = lines.map((l) => (l.length > 0 ? `${prefix}${l}${suffix}` : l)).join(eol)
      updateCurrent({ content: next, dirty: true })
      setShowLineTools(false)
      notify(locale === 'zh' ? '已为所有非空行添加前后缀' : 'Applied prefix/suffix to all lines')
    },
    [current.content, current.lineEnding, locale, notify, updateCurrent]
  )

  const handleQuickLineOp = useCallback(
    (op: 'sortNum' | 'sortLen' | 'reverse' | 'numberLines') => {
      const eol = current.lineEnding === 'CRLF' ? '\r\n' : '\n'
      const lines = current.content.split(/\r\n|\r|\n/)
      let nextLines = lines
      if (op === 'sortNum') {
        nextLines = [...lines].sort((a, b) => {
          const na = parseFloat(a.trim())
          const nb = parseFloat(b.trim())
          if (Number.isNaN(na) && Number.isNaN(nb)) return a.localeCompare(b)
          if (Number.isNaN(na)) return 1
          if (Number.isNaN(nb)) return -1
          return na - nb
        })
      } else if (op === 'sortLen') {
        nextLines = [...lines].sort((a, b) => a.length - b.length || a.localeCompare(b))
      } else if (op === 'reverse') {
        nextLines = [...lines].reverse()
      } else {
        nextLines = lines.map((l, idx) => `${idx + 1}. ${l}`)
      }
      updateCurrent({ content: nextLines.join(eol), dirty: true })
      setShowLineTools(false)
      notify(locale === 'zh' ? '已完成行变换' : 'Line transform applied')
    },
    [current.content, current.lineEnding, locale, notify, updateCurrent]
  )

  const handleRunMacro = useCallback(
    (steps: MacroStep[], repeat: number) => {
      try {
        const hasSel = cursor.selTo > cursor.selFrom
        const target = hasSel ? current.content.slice(cursor.selFrom, cursor.selTo) : current.content
        const out = runMacroSteps(target, steps, repeat)
        const next = hasSel
          ? current.content.slice(0, cursor.selFrom) + out + current.content.slice(cursor.selTo)
          : out
        updateCurrent({ content: next, dirty: true })
        setShowMacro(false)
        notify(t.macroDone)
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err))
      }
    },
    [current.content, cursor.selFrom, cursor.selTo, notify, t.macroDone, updateCurrent]
  )

  const handleRunScript = useCallback(async () => {
    setOpenMenu(null)
    if (!isTauri()) {
      notify(locale === 'zh' ? '仅桌面版支持运行本地脚本' : 'Script execution requires desktop app')
      return
    }
    const lang = current.language
    const cwd = current.path
      ? current.path.slice(0, Math.max(current.path.lastIndexOf('/'), current.path.lastIndexOf('\\')))
      : workspaceDir || undefined
    setScriptOutput({ title: `${current.name} (${lang})`, running: true })
    try {
      const res = await runScript(lang, current.content, cwd)
      setScriptOutput({ title: `${current.name} (${res.runner})`, running: false, res })
    } catch (err) {
      setScriptOutput({
        title: `${current.name} (${lang})`,
        running: false,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }, [current.content, current.language, current.name, current.path, locale, notify, workspaceDir])

  const runTool = useCallback(
    (
      action:
        | 'formatJson'
        | 'minifyJson'
        | 'formatPyDict'
        | 'minifyPyDict'
        | 'pyToJson'
        | 'jsonToPy'
        | 'jsonToYaml'
        | 'yamlToJson'
        | 'formatSql'
        | 'formatXml'
        | 'minifyXml'
        | 'sort'
        | 'dedupe'
        | 'removeEmpty'
        | 'trim'
        | 'upper'
        | 'lower'
    ) => {
      setOpenMenu(null)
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
          case 'formatPyDict':
            next = formatPythonDict(current.content)
            updateCurrent({ content: next, dirty: true, language: 'Python' })
            notify(t.formattedPyDict)
            return
          case 'minifyPyDict':
            next = minifyPythonDict(current.content)
            updateCurrent({ content: next, dirty: true, language: 'Python' })
            notify(t.minifiedPyDict)
            return
          case 'pyToJson':
            next = pythonDictToJson(current.content)
            updateCurrent({ content: next, dirty: true, language: 'JSON' })
            notify(t.convertedToJson)
            return
          case 'jsonToPy':
            next = jsonToPythonDict(current.content)
            updateCurrent({ content: next, dirty: true, language: 'Python' })
            notify(t.convertedToPyDict)
            return
          case 'jsonToYaml':
            next = jsonToYaml(current.content)
            updateCurrent({ content: next, dirty: true, language: 'YAML' })
            notify(t.convertedToYaml)
            return
          case 'yamlToJson':
            next = yamlToJson(current.content)
            updateCurrent({ content: next, dirty: true, language: 'JSON' })
            notify(t.convertedToJson)
            return
          case 'formatSql':
            next = formatSql(current.content)
            updateCurrent({ content: next, dirty: true, language: 'SQL' })
            notify(t.formattedSql)
            return
          case 'formatXml':
            next = formatXmlHtml(current.content)
            updateCurrent({ content: next, dirty: true })
            notify(t.formattedXml)
            return
          case 'minifyXml':
            next = minifyXmlHtml(current.content)
            updateCurrent({ content: next, dirty: true })
            notify(t.minifiedXml)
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
        const isPy = action === 'formatPyDict' || action === 'minifyPyDict' || action === 'pyToJson'
        notify(isPy ? t.invalidPyDict : t.invalidJson)
      }
    },
    [current.content, current.lineEnding, notify, t, updateCurrent]
  )

  const pushHistory = useCallback((kind: 'find' | 'replace', val: string) => {
    if (!val) return
    if (kind === 'find') {
      setFindHistory((prev) => {
        const next = [val, ...prev.filter((x) => x !== val)].slice(0, 15)
        localStorage.setItem('editormm-find-hist', JSON.stringify(next))
        return next
      })
    } else {
      setReplaceHistory((prev) => {
        const next = [val, ...prev.filter((x) => x !== val)].slice(0, 15)
        localStorage.setItem('editormm-rep-hist', JSON.stringify(next))
        return next
      })
    }
  }, [])

  const selRangeLimit = useMemo(
    () => (inSelection && cursor.selTo > cursor.selFrom ? { from: cursor.selFrom, to: cursor.selTo } : null),
    [cursor.selFrom, cursor.selTo, inSelection]
  )


  const smartFormatDocument = useCallback(() => {
    if (current.language === 'JSON') runTool('formatJson')
    else if (current.language === 'Python') runTool('formatPyDict')
    else if (current.language === 'SQL') runTool('formatSql')
    else if (current.language === 'XML' || current.language === 'HTML') runTool('formatXml')
    else if (current.language === 'Markdown') runDevTool('mdalign')
    else notify(t.formatUnsupported)
  }, [current.language, notify, runDevTool, runTool, t.formatUnsupported])

  const matches = useMemo(
    () =>
      showFind && findText
        ? findMatches(current.content, findText, matchCase, wholeWord, searchMode, dotAll, selRangeLimit)
        : [],
    [current.content, dotAll, findText, matchCase, searchMode, selRangeLimit, showFind, wholeWord]
  )

  const searchHighlights = useMemo(
    () =>
      showFind && findText && matches.length > 0
        ? { matches, activeIdx: matchIdx % matches.length }
        : null,
    [findText, matchIdx, matches, showFind]
  )

  useEffect(() => {
    setMatchIdx(0)
  }, [findText, matchCase, wholeWord, searchMode, dotAll, inSelection, current.id])

  const jumpToMatch = useCallback(
    (direction: 1 | -1) => {
      pushHistory('find', findText)
      const activeMatches = showFind
        ? matches
        : findMatches(current.content, findText, matchCase, wholeWord, searchMode, dotAll, selRangeLimit)
      if (activeMatches.length === 0) {
        setFindStatus(locale === 'zh' ? `未找到 "${findText}"` : `Can't find "${findText}"`)
        return
      }
      const step = backward ? -direction : direction
      let next = matchIdx + step
      if (next >= activeMatches.length) {
        if (!wrapAround) {
          setFindStatus(locale === 'zh' ? '已到达文档末尾' : 'Reached end of document')
          return
        }
        next = 0
      } else if (next < 0) {
        if (!wrapAround) {
          setFindStatus(locale === 'zh' ? '已到达文档开头' : 'Reached start of document')
          return
        }
        next = activeMatches.length - 1
      }
      setMatchIdx(next)
      setSelectionRange({ from: activeMatches[next].from, to: activeMatches[next].to })
      setFindStatus(locale === 'zh' ? `匹配 ${next + 1} / ${activeMatches.length}` : `Match ${next + 1} of ${activeMatches.length}`)
    },
    [backward, current.content, dotAll, findText, locale, matchCase, matchIdx, matches, pushHistory, searchMode, selRangeLimit, showFind, wholeWord, wrapAround]
  )

  const handleCountMatches = useCallback(() => {
    pushHistory('find', findText)
    setFindStatus(
      locale === 'zh' ? `计数：共找到 ${matches.length} 处匹配` : `Count: ${matches.length} match(es)`
    )
  }, [findText, locale, matches.length, pushHistory])

  const handleFindAllCurrent = useCallback(() => {
    pushHistory('find', findText)
    const items: SearchResultEntry[] = matches.map((m) => ({
      tabId: current.id,
      path: current.path,
      name: current.name,
      line: m.line,
      from: m.from,
      to: m.to,
      lineText: m.lineText,
    }))
    setSearchResults({
      title: locale === 'zh' ? `"${findText}" — 当前文件 (${items.length} 处)` : `"${findText}" — Current File (${items.length})`,
      items,
    })
    setFindStatus(locale === 'zh' ? `当前文件找到 ${items.length} 处匹配` : `Found ${items.length} in current file`)
  }, [current.id, current.name, current.path, findText, locale, matches, pushHistory])

  const handleFindAllOpenTabs = useCallback(() => {
    pushHistory('find', findText)
    const items: SearchResultEntry[] = []
    for (const tb of tabs) {
      const mList =
        tb.id === current.id
          ? matches
          : findMatches(tb.content, findText, matchCase, wholeWord, searchMode, dotAll)
      for (const m of mList) {
        items.push({
          tabId: tb.id,
          path: tb.path,
          name: tb.name,
          line: m.line,
          from: m.from,
          to: m.to,
          lineText: m.lineText,
        })
        if (items.length >= 1500) break
      }
      if (items.length >= 1500) break
    }
    setSearchResults({
      title:
        locale === 'zh'
          ? `"${findText}" — 全部打开文件 (${items.length} 处)`
          : `"${findText}" — All Open Tabs (${items.length})`,
      items,
    })
    setFindStatus(locale === 'zh' ? `所有打开文件共找到 ${items.length} 处` : `Found ${items.length} across open tabs`)
  }, [current.id, dotAll, findText, locale, matchCase, matches, pushHistory, searchMode, tabs, wholeWord])

  const replaceCurrent = useCallback(() => {
    pushHistory('find', findText)
    pushHistory('replace', replaceText)
    if (matches.length === 0) {
      setFindStatus(locale === 'zh' ? '没有可替换的匹配项' : 'No match to replace')
      return
    }
    const target = matches[matchIdx % matches.length]
    const rep = searchMode === 'extended' ? unescapeExtended(replaceText) : replaceText
    const nextContent =
      current.content.slice(0, target.from) + rep + current.content.slice(target.to)
    updateCurrent({ content: nextContent, dirty: true })
    setFindStatus(t.replacedOne)
  }, [current.content, findText, locale, matchIdx, matches, pushHistory, replaceText, searchMode, t.replacedOne, updateCurrent])

  const replaceAll = useCallback(() => {
    pushHistory('find', findText)
    pushHistory('replace', replaceText)
    if (!findText || matches.length === 0) {
      setFindStatus(locale === 'zh' ? '没有可替换的匹配项' : 'No matches to replace')
      return
    }
    const regex = buildSearchRegex(findText, matchCase, wholeWord, searchMode, dotAll)
    if (!regex) {
      setFindStatus(t.invalidRegex)
      return
    }
    const rep = searchMode === 'extended' ? unescapeExtended(replaceText) : replaceText
    if (selRangeLimit) {
      const slice = current.content.slice(selRangeLimit.from, selRangeLimit.to)
      const replacedSlice = slice.replace(regex, rep)
      const nextContent =
        current.content.slice(0, selRangeLimit.from) + replacedSlice + current.content.slice(selRangeLimit.to)
      updateCurrent({ content: nextContent, dirty: true })
    } else {
      const nextContent = current.content.replace(regex, rep)
      updateCurrent({ content: nextContent, dirty: true })
    }
    setFindStatus(t.replacedMany(matches.length))
  }, [current.content, dotAll, findText, locale, matchCase, matches.length, pushHistory, replaceText, searchMode, selRangeLimit, t, updateCurrent, wholeWord])

  const replaceAllOpenTabs = useCallback(() => {
    pushHistory('find', findText)
    pushHistory('replace', replaceText)
    const regex = buildSearchRegex(findText, matchCase, wholeWord, searchMode, dotAll)
    if (!regex) {
      setFindStatus(t.invalidRegex)
      return
    }
    const rep = searchMode === 'extended' ? unescapeExtended(replaceText) : replaceText
    let total = 0
    let changedTabs = 0
    setTabs((prev) =>
      prev.map((tb) => {
        const c = (tb.content.match(regex) || []).length
        if (c === 0) return tb
        total += c
        changedTabs += 1
        return { ...tb, content: tb.content.replace(regex, rep), dirty: true }
      })
    )
    setFindStatus(
      locale === 'zh'
        ? `已在 ${changedTabs} 个打开文件中替换 ${total} 处`
        : `Replaced ${total} match(es) in ${changedTabs} open tab(s)`
    )
  }, [dotAll, findText, locale, matchCase, pushHistory, replaceText, searchMode, t.invalidRegex, wholeWord])

  const handlePickDir = useCallback(async () => {
    const folder = await pickFolder()
    if (folder) setDirPath(folder)
  }, [])

  const handleFindInFiles = useCallback(async () => {
    if (!dirPath.trim() || !findText) {
      setFindStatus(locale === 'zh' ? '请先输入查找目标并选择目录' : 'Enter query and directory first')
      return
    }
    pushHistory('find', findText)
    setSearchingDir(true)
    setFindStatus(locale === 'zh' ? '正在扫描目录…' : 'Searching directory…')
    try {
      const hits = await searchInDirectory({
        dir: dirPath.trim(),
        query: findText,
        filters: dirFilters,
        includeSubdirs,
        matchCase,
        wholeWord,
        useRegex: searchMode === 'regex',
        dotAll,
        useExtended: searchMode === 'extended',
      })
      setSearchResults({
        title:
          locale === 'zh'
            ? `"${findText}" — 目录查找 (${hits.length} 处)`
            : `"${findText}" — Find in Files (${hits.length})`,
        items: hits,
      })
      setFindStatus(locale === 'zh' ? `目录中共找到 ${hits.length} 处匹配` : `Found ${hits.length} hit(s) in files`)
    } catch (err) {
      setFindStatus(err instanceof Error ? err.message : String(err))
    } finally {
      setSearchingDir(false)
    }
  }, [dirFilters, dirPath, dotAll, findText, includeSubdirs, locale, matchCase, pushHistory, searchMode, wholeWord])

  const executeReplaceInFiles = useCallback(async () => {
    setReplacePreview(null)
    setSearchingDir(true)
    try {
      const res = await replaceInDirectory({
        dir: dirPath.trim(),
        query: findText,
        replacement: replaceText,
        filters: dirFilters,
        includeSubdirs,
        matchCase,
        wholeWord,
        useRegex: searchMode === 'regex',
        dotAll,
        useExtended: searchMode === 'extended',
      })
      setFindStatus(
        locale === 'zh'
          ? `已在 ${res.filesModified} 个文件中替换 ${res.totalReplacements} 处`
          : `Replaced ${res.totalReplacements} in ${res.filesModified} file(s)`
      )
    } catch (err) {
      setFindStatus(err instanceof Error ? err.message : String(err))
    } finally {
      setSearchingDir(false)
    }
  }, [dirFilters, dirPath, dotAll, findText, includeSubdirs, locale, matchCase, replaceText, searchMode, wholeWord])

  const handleReplaceInFiles = useCallback(async () => {
    if (!dirPath.trim() || !findText) {
      setFindStatus(locale === 'zh' ? '请先输入查找目标并选择目录' : 'Enter query and directory first')
      return
    }
    pushHistory('find', findText)
    pushHistory('replace', replaceText)
    setSearchingDir(true)
    try {
      const hits = await searchInDirectory({
        dir: dirPath.trim(),
        query: findText,
        filters: dirFilters,
        includeSubdirs,
        matchCase,
        wholeWord,
        useRegex: searchMode === 'regex',
        dotAll,
        useExtended: searchMode === 'extended',
      })
      if (hits.length === 0) {
        setFindStatus(locale === 'zh' ? '未找到可替换的匹配项' : 'No matches to replace')
        return
      }
      const byFile = new Map<string, { path: string; name: string; count: number }>()
      for (const h of hits) {
        const prev = byFile.get(h.path)
        if (prev) prev.count += 1
        else byFile.set(h.path, { path: h.path, name: h.name, count: 1 })
      }
      setReplacePreview({
        files: [...byFile.values()].sort((a, b) => b.count - a.count),
        totalHits: hits.length,
      })
    } catch (err) {
      setFindStatus(err instanceof Error ? err.message : String(err))
    } finally {
      setSearchingDir(false)
    }
  }, [dirFilters, dirPath, dotAll, findText, includeSubdirs, locale, matchCase, pushHistory, replaceText, searchMode, wholeWord])

  const handleMarkAll = useCallback(() => {
    pushHistory('find', findText)
    setMarkedRanges((prev) => ({ ...prev, [current.id]: matches }))
    setFindStatus(locale === 'zh' ? `已标记 ${matches.length} 处匹配` : `Marked ${matches.length} match(es)`)
  }, [current.id, findText, locale, matches, pushHistory])

  const handleClearMarks = useCallback(() => {
    setMarkedRanges((prev) => ({ ...prev, [current.id]: [] }))
    setFindStatus(locale === 'zh' ? '已清除当前文件所有标记' : 'Cleared all marks')
  }, [current.id, locale])

  const handleCopyMarked = useCallback(async () => {
    const list = markedRanges[current.id] ?? []
    if (list.length === 0) {
      setFindStatus(locale === 'zh' ? '当前没有已标记文本' : 'No marked text to copy')
      return
    }
    await navigator.clipboard.writeText(list.map((m) => m.text).join('\n'))
    setFindStatus(locale === 'zh' ? `已复制 ${list.length} 条标记文本` : `Copied ${list.length} marked item(s)`)
  }, [current.id, locale, markedRanges])


  const convertTabsToSpaces = useCallback(() => {
    setShowIndentMenu(false)
    const spaces = ' '.repeat(tabSize)
    const next = current.content.replace(/\t/g, spaces)
    updateCurrent({ content: next, dirty: true })
    notify(t.convertedIndent(t.tabsToSpaces))
  }, [current.content, notify, t, tabSize, updateCurrent])

  const convertSpacesToTabs = useCallback(() => {
    setShowIndentMenu(false)
    const re = new RegExp(' '.repeat(tabSize), 'g')
    const next = current.content.replace(re, '\t')
    updateCurrent({ content: next, dirty: true })
    notify(t.convertedIndent(t.spacesToTabs))
  }, [current.content, notify, t, tabSize, updateCurrent])

  const toggleLineEnding = useCallback(() => {
    const nextEnding: 'LF' | 'CRLF' = current.lineEnding === 'LF' ? 'CRLF' : 'LF'
    const normalized = current.content.replace(/\r\n|\r|\n/g, nextEnding === 'CRLF' ? '\r\n' : '\n')
    updateCurrent({ content: normalized, lineEnding: nextEnding, dirty: true })
    notify(t.eolChanged(nextEnding))
  }, [current.content, current.lineEnding, notify, t, updateCurrent])

  const currentBookmarks = useMemo(() => bookmarksMap[current.id] ?? [], [bookmarksMap, current.id])

  const toggleBookmarkAtLine = useCallback(
    (lineNum: number) => {
      setBookmarksMap((prev) => {
        const list = prev[current.id] ?? []
        const exists = list.includes(lineNum)
        const next = exists ? list.filter((n) => n !== lineNum) : [...list, lineNum].sort((a, b) => a - b)
        return { ...prev, [current.id]: next }
      })
    },
    [current.id]
  )

  const jumpBookmark = useCallback(
    (dir: 1 | -1) => {
      if (currentBookmarks.length === 0) {
        notify(t.noBookmarks)
        return
      }
      const next =
        dir === 1
          ? currentBookmarks.find((n) => n > cursor.line) ?? currentBookmarks[0]
          : [...currentBookmarks].reverse().find((n) => n < cursor.line) ??
            currentBookmarks[currentBookmarks.length - 1]
      setGotoLine({ line: next, seq: Date.now() })
    },
    [currentBookmarks, cursor.line, notify, t.noBookmarks]
  )

  const copyBookmarkedLines = useCallback(async () => {
    setOpenMenu(null)
    if (currentBookmarks.length === 0) {
      notify(t.noBookmarks)
      return
    }
    const allLines = current.content.split(/\r\n|\r|\n/)
    const picked = currentBookmarks
      .map((n) => allLines[n - 1])
      .filter((s): s is string => typeof s === 'string')
    await navigator.clipboard.writeText(picked.join('\n'))
    notify(t.copiedBookmarks(picked.length))
  }, [current.content, currentBookmarks, notify, t])

  const deleteBookmarkedLines = useCallback(() => {
    setOpenMenu(null)
    if (currentBookmarks.length === 0) {
      notify(t.noBookmarks)
      return
    }
    const set = new Set(currentBookmarks)
    const eol = current.lineEnding === 'CRLF' ? '\r\n' : '\n'
    const kept = current.content.split(/\r\n|\r|\n/).filter((_l, idx) => !set.has(idx + 1))
    updateCurrent({ content: kept.join(eol), dirty: true })
    setBookmarksMap((prev) => ({ ...prev, [current.id]: [] }))
    notify(t.deletedBookmarks(currentBookmarks.length))
  }, [current.content, current.id, current.lineEnding, currentBookmarks, notify, t, updateCurrent])

  const clearBookmarks = useCallback(() => {
    setOpenMenu(null)
    setBookmarksMap((prev) => ({ ...prev, [current.id]: [] }))
    notify(t.clearedBookmarks)
  }, [current.id, notify, t.clearedBookmarks])

  const handleDiffWithDisk = useCallback(async () => {
    setOpenMenu(null)
    if (!current.path || !isTauri()) {
      notify(t.noDiskFile)
      return
    }
    try {
      const disk = await reopenFileWithEncoding(current.path, current.encoding)
      setDiffState({
        leftTitle: `${current.name} (Disk)`,
        rightTitle: `${current.name} (Current)`,
        leftText: disk.content,
        rightText: current.content,
      })
    } catch (err) {
      notify(t.openFailed(err instanceof Error ? err.message : String(err)))
    }
  }, [current.content, current.encoding, current.name, current.path, notify, t])

  const handleDiffWithOtherTab = useCallback(() => {
    setOpenMenu(null)
    if (tabs.length < 2) {
      notify(t.needTwoTabs)
      return
    }
    const idx = tabs.findIndex((tb) => tb.id === current.id)
    const other = tabs[(idx + 1) % tabs.length]
    setDiffState({
      leftTitle: current.name,
      rightTitle: other.name,
      leftText: current.content,
      rightText: other.content,
    })
  }, [current.content, current.id, current.name, notify, t.needTwoTabs, tabs])

  const handleDiffWithClipboard = useCallback(async () => {
    setOpenMenu(null)
    setCtxMenu(null)
    try {
      const clip = await navigator.clipboard.readText()
      if (!clip) {
        notify(t.clipboardEmpty)
        return
      }
      setDiffState({
        leftTitle: locale === 'zh' ? '剪贴板 (Clipboard)' : 'Clipboard',
        rightTitle: current.name,
        leftText: clip,
        rightText: current.content,
      })
    } catch {
      notify(t.clipboardEmpty)
    }
  }, [current.content, current.name, locale, notify, t.clipboardEmpty])

  const handleDiffWithGitHead = useCallback(async () => {
    setOpenMenu(null)
    if (!current.path || !isTauri()) {
      notify(t.noDiskFile)
      return
    }
    try {
      const headText = await gitShowHead(current.path)
      setDiffState({
        leftTitle: `${current.name} (Git HEAD)`,
        rightTitle: `${current.name} (Working)`,
        leftText: headText,
        rightText: current.content,
      })
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err))
    }
  }, [current.content, current.name, current.path, notify, t.noDiskFile])

  const handleDetectIndent = useCallback(() => {
    setOpenMenu(null)
    const detected = detectIndentation(current.content)
    if (!detected) {
      notify(t.indentUnclear)
      return
    }
    setUseTabs(detected.kind === 'tabs')
    setTabSize(detected.size)
    const label = detected.kind === 'tabs' ? 'Tabs' : `${detected.size} Spaces`
    notify(t.detectedIndent(label))
  }, [current.content, notify, t])


  const splitTab = useMemo(
    () => (splitTabId ? tabs.find((tb) => tb.id === splitTabId) ?? null : null),
    [splitTabId, tabs]
  )

  const toggleSplitEditor = useCallback(() => {
    setOpenMenu(null)
    if (splitTabId) {
      setSplitTabId(null)
      return
    }
    const other = tabs.find((tb) => tb.id !== current.id)
    if (other) {
      setSplitTabId(other.id)
    } else {
      const fresh = makeEmptyTab(tabs.length + 1, t.untitled)
      setTabs((prev) => [...prev, fresh])
      setSplitTabId(fresh.id)
    }
  }, [current.id, splitTabId, t.untitled, tabs])

  const handleExportHtml = useCallback(async () => {
    setOpenMenu(null)
    let bodyHtml = renderMarkdown(current.content)
    if (current.path && isTauri()) {
      const sep = current.path.includes('\\') ? '\\' : '/'
      const idx = current.path.lastIndexOf(sep)
      if (idx > 0) {
        const baseDir = current.path.slice(0, idx)
        bodyHtml = await inlineLocalImagesInHtml(bodyHtml, (rel) => readImageDataUrl(baseDir, rel))
      }
    }
    const doc = buildStandaloneHtml(current.name, bodyHtml)
    const defaultName = current.name.replace(/\.(md|markdown)$/i, '') + '.html'
    const saved = await saveFileAs(defaultName, doc, 'UTF-8')
    if (saved) notify(t.exportedHtml(saved.name))
  }, [current.content, current.name, current.path, notify, t])

  const handleEditorScrollRatio = useCallback((ratio: number) => {
    const el = mdPreviewRef.current
    if (!el) return
    const max = el.scrollHeight - el.clientHeight
    if (max > 0) el.scrollTop = ratio * max
  }, [])

  const detectTimerRef = useRef<number | null>(null)
  const handleEditorChange = useCallback(
    (nextContent: string) => {
      if (nextContent === current.content.replace(/\r\n?/g, '\n')) return
      updateCurrent({ content: nextContent, dirty: true })
      if (!current.languageManual && !current.largeFile) {
        if (detectTimerRef.current) window.clearTimeout(detectTimerRef.current)
        const tabIdSnap = current.id
        const tabNameSnap = current.name
        detectTimerRef.current = window.setTimeout(() => {
          const detected = detectLanguage(tabNameSnap, nextContent)
          updateTabById(tabIdSnap, { language: detected })
        }, 150)
      }
    },
    [current.content, current.id, current.languageManual, current.largeFile, current.name, updateCurrent, updateTabById]
  )

  const submitGotoLine = useCallback(() => {
    const num = parseInt(gotoInput, 10)
    if (!Number.isNaN(num) && num >= 1) {
      setGotoLine({ line: num, seq: Date.now() })
    }
    setShowGoto(false)
    setGotoInput('')
  }, [gotoInput])

  // Global capture-phase shortcuts (Zoom, Notepad++ keys, Tab switching, F3, Ctrl+H, Alt+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = mac ? e.metaKey : e.ctrlKey
      const k = e.key.toLowerCase()

      if (mod && (e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '+' || e.key === '=')) {
        e.preventDefault()
        e.stopPropagation()
        setFontSize((s) => Math.min(28, Number((s + 1).toFixed(1))))
        return
      }
      if (mod && (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-')) {
        e.preventDefault()
        e.stopPropagation()
        setFontSize((s) => Math.max(10, Number((s - 1).toFixed(1))))
        return
      }
      if (mod && (e.code === 'Digit0' || e.code === 'Numpad0')) {
        e.preventDefault()
        e.stopPropagation()
        setFontSize(13.5)
        return
      }

      if (e.key === 'F1' || (mod && e.shiftKey && k === 'p')) {
        e.preventDefault()
        setShowPalette((v) => !v)
        return
      }

      if (e.key === 'F2') {
        e.preventDefault()
        if (mod) toggleBookmarkAtLine(cursor.line)
        else jumpBookmark(e.shiftKey ? -1 : 1)
        return
      }

      if (e.key === 'F5') {
        e.preventDefault()
        insertDateTime()
        return
      }

      if (e.key === 'F6') {
        e.preventDefault()
        void handleRunScript()
        return
      }

      if (e.key === 'F11') {
        e.preventDefault()
        setZenMode((v) => !v)
        return
      }

      if (e.key === 'F3') {
        e.preventDefault()
        if (!showFind) {
          setShowFind(true)
          setTimeout(() => findInputRef.current?.focus(), 0)
        } else {
          jumpToMatch(e.shiftKey ? -1 : 1)
        }
        return
      }

      if (e.altKey && e.shiftKey && !mod && k === 'f') {
        e.preventDefault()
        smartFormatDocument()
        return
      }

      if (e.altKey && !mod && k === 'z') {
        e.preventDefault()
        setWordWrap((v) => !v)
        return
      }

      if (mod && e.key === 'Tab') {
        e.preventDefault()
        if (tabs.length > 1) {
          const curIdx = tabs.findIndex((tb) => tb.id === current.id)
          const nextIdx = (curIdx + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length
          setActive(tabs[nextIdx].id)
        }
        return
      }

      if (mod && e.altKey && k === 's') {
        e.preventDefault()
        void handleSaveAll()
      } else if (mod && !e.shiftKey && k === 's') {
        e.preventDefault()
        void handleSave()
      } else if (mod && e.shiftKey && k === 's') {
        e.preventDefault()
        void handleSaveAs()
      } else if (mod && k === 'o') {
        e.preventDefault()
        void handleOpenFile()
      } else if (mod && e.shiftKey && k === 't') {
        e.preventDefault()
        reopenClosedTab()
      } else if (mod && (e.code === 'Backslash' || e.key === '\\')) {
        e.preventDefault()
        toggleSplitEditor()
      } else if (mod && k === 'b') {
        e.preventDefault()
        setShowTree((v) => !v)
      } else if (mod && !e.shiftKey && (k === 'n' || k === 't')) {
        e.preventDefault()
        createTab()
      } else if (mod && e.shiftKey && k === 'n') {
        e.preventDefault()
        void openNewWindow()
      } else if (mod && (k === 'w' || e.key === 'F4')) {
        e.preventDefault()
        requestCloseTab(current.id)
      } else if (mod && !e.shiftKey && k === 'p') {
        e.preventDefault()
        setQuickMode('files')
      } else if (mod && !e.shiftKey && k === 'r') {
        e.preventDefault()
        setQuickMode('symbols')
      } else if (mod && e.key === ',') {
        e.preventDefault()
        setShowSettings((v) => !v)
      } else if (mod && k === 'g') {
        e.preventDefault()
        setShowGoto(true)
        setGotoInput(String(cursor.line))
        setTimeout(() => gotoInputRef.current?.select(), 0)
      } else if (mod && e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1
        if (idx < tabs.length) {
          e.preventDefault()
          setActive(tabs[idx].id)
        }
      } else if (mod && e.shiftKey && k === 'l') {
        e.preventDefault()
        setShowLineTools((v) => !v)
      } else if (e.altKey && !mod && !e.shiftKey && k === 'c') {
        e.preventDefault()
        setShowColumnEdit(true)
      } else if (mod && e.shiftKey && k === 'i') {
        e.preventDefault()
        setShowAiModal((v) => !v)
      } else if (mod && e.shiftKey && k === 'v') {
        e.preventDefault()
        setMdMode((m) => (m === 'edit' ? 'split' : m === 'split' ? 'preview' : 'edit'))
      } else if (mod && e.shiftKey && k === 'f') {
        e.preventDefault()
        if (cursor.selectedText) setFindText(cursor.selectedText)
        setFindTab('files')
        setShowFind(true)
        setTimeout(() => findInputRef.current?.focus(), 0)
      } else if (mod && k === 'f') {
        e.preventDefault()
        if (cursor.selectedText) setFindText(cursor.selectedText)
        setFindTab('find')
        setShowFind(true)
        setTimeout(() => {
          findInputRef.current?.focus()
          findInputRef.current?.select()
        }, 0)
      } else if (mod && k === 'h') {
        e.preventDefault()
        if (cursor.selectedText) setFindText(cursor.selectedText)
        setFindTab('replace')
        setShowFind(true)
        setTimeout(() => {
          if (cursor.selectedText || findText) {
            replaceInputRef.current?.focus()
            replaceInputRef.current?.select()
          } else {
            findInputRef.current?.focus()
          }
        }, 0)
      } else if (mod && e.shiftKey && k === 'v') {
        e.preventDefault()
        setShowClipHistory((v) => !v)
      } else if (e.key === 'Escape') {
        if (showFind) setShowFind(false)
        if (showClipHistory) setShowClipHistory(false)
        if (showLogFilter) setShowLogFilter(false)
        if (showDataTree) setShowDataTree(false)
        if (showSessions) setShowSessions(false)
        if (showColumnEdit) setShowColumnEdit(false)
        if (showRegexLab) setShowRegexLab(false)
        if (showCurlStudio) setShowCurlStudio(false)
        if (showDocHealth) setShowDocHealth(false)
        if (showThemeStudio) setShowThemeStudio(false)
        if (showUserScripts) setShowUserScripts(false)
        if (showCron) setShowCron(false)
        if (showExtTools) setShowExtTools(false)
        if (showRemoteSsh) setShowRemoteSsh(false)
        if (showColorStudio) setShowColorStudio(false)
        if (showBaseConv) setShowBaseConv(false)
        if (showAiModal) setShowAiModal(false)
        if (showGitHistory) setShowGitHistory(false)
        if (showVault) setShowVault(false)
        if (replacePreview) setReplacePreview(null)
        if (showGoto) setShowGoto(false)
        if (pendingCloseId) setPendingCloseId(null)
        if (showUpdateModal && !updating) setShowUpdateModal(false)
        if (openMenu) setOpenMenu(null)
        if (showLangMenu) setShowLangMenu(false)
        if (showEncMenu) setShowEncMenu(false)
        if (ctxMenu) setCtxMenu(null)
        if (tabCtxMenu) setTabCtxMenu(null)
        if (showIndentMenu) setShowIndentMenu(false)
        if (showPalette) setShowPalette(false)
        if (quickMode) setQuickMode(null)
        if (showSettings) setShowSettings(false)
        if (showShortcuts) setShowShortcuts(false)
        if (zenMode) setZenMode(false)
        if (showStats) setShowStats(false)
        if (showLineTools) setShowLineTools(false)
        if (diffState) setDiffState(null)
        if (showHex) setShowHex(false)
      }
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || (mac && e.metaKey)) {
        e.preventDefault()
        setFontSize((s) => {
          const delta = e.deltaY < 0 ? 1 : -1
          return Math.max(10, Math.min(28, Number((s + delta).toFixed(1))))
        })
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('wheel', onWheel)
    }
  }, [
    createTab,
    current.id,
    cursor.line,
    cursor.selectedText,
    findText,
    handleOpenFile,
    handleSave,
    handleSaveAll,
    handleRunScript,
    insertDateTime,
    handleSaveAs,
    ctxMenu,
    diffState,
    jumpBookmark,
    jumpToMatch,
    toggleBookmarkAtLine,
    toggleSplitEditor,
    mac,
    openMenu,
    pendingCloseId,
    reopenClosedTab,
    requestCloseTab,
    showEncMenu,
    showFind,
    showGoto,
    showIndentMenu,
    showLangMenu,
    quickMode,
    showPalette,
    showSettings,
    showShortcuts,
    smartFormatDocument,
    showHex,
    showLineTools,
    showStats,
    showUpdateModal,
    tabCtxMenu,
    tabs,
    zenMode,
    updating,
  ])

  const lineCount = useMemo(() => (current.content.match(/\n/g) || []).length + 1, [current.content])

  const selectionMath = useMemo(() => {
    if (cursor.selTo <= cursor.selFrom) return null
    return computeSelectionStats(current.content.slice(cursor.selFrom, cursor.selTo))
  }, [current.content, cursor.selFrom, cursor.selTo])

  useEffect(() => {
    if (current.chunked || current.largeFile) {
      setSyntaxIssue(null)
      return
    }
    const timer = window.setTimeout(() => {
      setSyntaxIssue(validateDocumentSyntax(current.content, current.language))
    }, 350)
    return () => window.clearTimeout(timer)
  }, [current.chunked, current.content, current.language, current.largeFile])
  const isMarkdown = current.language === 'Markdown'
  const isCsv = /\.(csv|tsv|jsonl|ndjson)$/i.test(current.name)
  const showEditorPane = !isMarkdown || mdMode !== 'preview'
  const showPreviewPane = isMarkdown && mdMode !== 'edit'
  const previewHtml = useMemo(
    () => (showPreviewPane ? renderMarkdown(current.content) : ''),
    [current.content, showPreviewPane]
  )

  const mdReadingMeta = useMemo(
    () => (showPreviewPane ? estimateMarkdownReading(current.content) : null),
    [current.content, showPreviewPane]
  )


  const displayLang = (lang: string) => (lang === 'Plain Text' ? t.plainText : lang)

  const currentSymbols = useMemo(
    () => (showTree || quickMode === 'symbols' ? extractSymbols(current.content, current.language) : []),
    [current.content, current.language, quickMode, showTree]
  )

  const quickItems: QuickItem[] = useMemo(() => {
    if (quickMode === 'symbols') {
      return currentSymbols.map((sym, idx) => ({
        id: `sym-${sym.line}-${idx}`,
        title: sym.name,
        subtitle: `L${sym.line}`,
        badge: sym.kind,
        run: () => setGotoLine({ line: sym.line, seq: Date.now() }),
      }))
    }
    if (quickMode === 'files') {
      const items: QuickItem[] = []
      const seen = new Set<string>()
      for (const tb of tabs) {
        const key = tb.path || tb.id
        seen.add(key)
        items.push({
          id: `open-${tb.id}`,
          title: tb.name,
          subtitle: tb.path || '',
          badge: locale === 'zh' ? '已打开' : 'Open',
          run: () => setActive(tb.id),
        })
      }
      const walk = (list: TreeEntry[]) => {
        for (const e of list) {
          if (e.isDir) {
            walk(e.children)
          } else if (!seen.has(e.path)) {
            seen.add(e.path)
            const rel = workspaceDir && e.path.startsWith(workspaceDir)
              ? e.path.slice(workspaceDir.length).replace(/^[\\/]/, '')
              : e.path
            items.push({
              id: `file-${e.path}`,
              title: e.name,
              subtitle: rel,
              run: () => {
                void openFileByPath(e.path)
                  .then((opened) => openOpenedFile(opened))
                  .catch(() => {})
              },
            })
          }
        }
      }
      walk(treeEntries)
      return items
    }
    return []
  }, [currentSymbols, locale, openOpenedFile, quickMode, tabs, treeEntries, workspaceDir])

  useEffect(() => {
    if (!showStats) {
      setDocHashes(null)
      return
    }
    let alive = true
    const bytes = new TextEncoder().encode(current.content)
    const toHex = (buf: ArrayBuffer) =>
      Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    const rawBuf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    void Promise.all([
      crypto.subtle.digest('SHA-256', rawBuf),
      crypto.subtle.digest('SHA-1', rawBuf),
    ])
      .then(([h256, h1]) => {
        if (alive) setDocHashes({ sha256: toHex(h256), sha1: toHex(h1) })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [current.content, showStats])

  const docStats = useMemo(() => {
    if (!showStats) return null
    const text = current.content
    const chars = text.length
    const noSpace = text.replace(/\s/g, '').length
    const cjk = (text.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length
    const nonEmpty = text.split(/\r?\n/).filter((l) => l.trim().length > 0).length
    const words = (text.trim().match(/\S+/g) || []).length
    const bytes = new TextEncoder().encode(text).length
    const sizeLabel =
      bytes >= 1048576
        ? `${(bytes / 1048576).toFixed(2)} MB`
        : bytes >= 1024
          ? `${(bytes / 1024).toFixed(1)} KB`
          : `${bytes} B`
    return { lines: lineCount, nonEmpty, chars, noSpace, cjk, words, sizeLabel }
  }, [current.content, lineCount, showStats])

  const paletteCommands: PaletteCommand[] = useMemo(
    () => [
      { id: 'new', category: t.menuFile, label: t.newTab, shortcut: mac ? '⌘N' : 'Ctrl+N', run: createTab },
      { id: 'newwin', category: t.menuFile, label: t.newWindow, shortcut: mac ? '⇧⌘N' : 'Ctrl+Shift+N', run: () => void openNewWindow() },
      { id: 'quickopen', category: t.menuFile, label: t.quickOpen, shortcut: mac ? '⌘P' : 'Ctrl+P', run: () => setQuickMode('files') },
      { id: 'gotosym', category: t.menuEdit, label: t.gotoSymbol, shortcut: mac ? '⌘R' : 'Ctrl+R', run: () => setQuickMode('symbols') },
      { id: 'prefs', category: t.menuView, label: t.preferences, shortcut: mac ? '⌘,' : 'Ctrl+,', run: () => setShowSettings(true) },
      { id: 'autosave', category: t.menuFile, label: t.autoSave, run: () => setAutoSave((v) => !v) },
      { id: 'open', category: t.menuFile, label: t.openFile, shortcut: mac ? '⌘O' : 'Ctrl+O', run: () => void handleOpenFile() },
      { id: 'folder', category: t.menuFile, label: t.openFolder, run: () => void handleOpenWorkspaceFolder() },
      { id: 'save', category: t.menuFile, label: t.save, shortcut: mac ? '⌘S' : 'Ctrl+S', run: () => void handleSave() },
      { id: 'saveall', category: t.menuFile, label: t.saveAll, shortcut: mac ? '⌥⌘S' : 'Ctrl+Alt+S', run: () => void handleSaveAll() },
      { id: 'saveas', category: t.menuFile, label: t.saveAs, shortcut: mac ? '⇧⌘S' : 'Ctrl+Shift+S', run: () => void handleSaveAs() },
      { id: 'reopen', category: t.menuFile, label: t.reopenClosed, shortcut: mac ? '⇧⌘T' : 'Ctrl+Shift+T', run: reopenClosedTab },
      { id: 'exporthtml', category: t.menuFile, label: t.exportHtml, run: () => void handleExportHtml() },
      { id: 'find', category: t.menuEdit, label: t.findReplace, shortcut: mac ? '⌘F' : 'Ctrl+F', run: () => { setFindTab('find'); setShowFind(true) } },
      { id: 'findfiles', category: t.menuEdit, label: locale === 'zh' ? '文件中查找' : 'Find in Files', shortcut: mac ? '⇧⌘F' : 'Ctrl+Shift+F', run: () => { setFindTab('files'); setShowFind(true) } },
      { id: 'goto', category: t.menuEdit, label: t.gotoLine, shortcut: mac ? '⌘G' : 'Ctrl+G', run: () => { setShowGoto(true); setGotoInput(String(cursor.line)) } },
      { id: 'smartfmt', category: t.menuEdit, label: t.formatDoc, shortcut: mac ? '⌥⇧F' : 'Alt+Shift+F', run: smartFormatDocument },
      { id: 'fmtjson', category: t.menuEdit, label: t.formatJson, run: () => runTool('formatJson') },
      { id: 'fmtsql', category: t.menuEdit, label: t.formatSql, run: () => runTool('formatSql') },
      { id: 'fmtxml', category: t.menuEdit, label: t.formatXml, run: () => runTool('formatXml') },
      { id: 'minxml', category: t.menuEdit, label: t.minifyXml, run: () => runTool('minifyXml') },
      { id: 'minjson', category: t.menuEdit, label: t.minifyJson, run: () => runTool('minifyJson') },
      { id: 'fmtpy', category: t.menuEdit, label: t.formatPyDict, run: () => runTool('formatPyDict') },
      { id: 'minpy', category: t.menuEdit, label: t.minifyPyDict, run: () => runTool('minifyPyDict') },
      { id: 'py2json', category: t.menuEdit, label: t.pyToJson, run: () => runTool('pyToJson') },
      { id: 'json2py', category: t.menuEdit, label: t.jsonToPy, run: () => runTool('jsonToPy') },
      { id: 'json2yaml', category: t.menuEdit, label: t.jsonToYaml, run: () => runTool('jsonToYaml') },
      { id: 'yaml2json', category: t.menuEdit, label: t.yamlToJson, run: () => runTool('yamlToJson') },
      { id: 'linetools', category: t.menuEdit, label: t.lineTools, shortcut: mac ? '⇧⌘L' : 'Ctrl+Shift+L', run: () => setShowLineTools(true) },
      { id: 'macro', category: t.menuEdit, label: t.macroStudio, run: () => setShowMacro(true) },
      { id: 'runscript', category: t.menuEdit, label: t.runScriptCmd, shortcut: 'F6', run: () => void handleRunScript() },
      { id: 'snippets', category: t.menuEdit, label: t.snippetsStudio, run: () => setShowSnippets(true) },
      { id: 'sort', category: t.menuEdit, label: t.sortLines, run: () => runTool('sort') },
      { id: 'dedupe', category: t.menuEdit, label: t.dedupeLines, run: () => runTool('dedupe') },
      { id: 'remempty', category: t.menuEdit, label: t.removeEmpty, run: () => runTool('removeEmpty') },
      { id: 'trim', category: t.menuEdit, label: t.trimSpaces, run: () => runTool('trim') },
      { id: 'b64e', category: t.menuEdit, label: t.b64Encode, run: () => runDevTool('b64e') },
      { id: 'b64d', category: t.menuEdit, label: t.b64Decode, run: () => runDevTool('b64d') },
      { id: 'urle', category: t.menuEdit, label: t.urlEncode, run: () => runDevTool('urle') },
      { id: 'urld', category: t.menuEdit, label: t.urlDecode, run: () => runDevTool('urld') },
      { id: 'ts', category: t.menuEdit, label: t.tsConvert, run: () => runDevTool('ts') },
      { id: 'csv', category: t.menuEdit, label: t.linesToCsv, run: () => runDevTool('csv') },
      { id: 'sql', category: t.menuEdit, label: t.linesToSql, run: () => runDevTool('sql') },
      { id: 'ue', category: t.menuEdit, label: t.unicodeEsc, run: () => runDevTool('ue') },
      { id: 'ud', category: t.menuEdit, label: t.unicodeUnesc, run: () => runDevTool('ud') },
      { id: 'jesc', category: t.menuEdit, label: t.jsonStrEsc, run: () => runDevTool('jesc') },
      { id: 'junesc', category: t.menuEdit, label: t.jsonStrUnesc, run: () => runDevTool('junesc') },
      { id: 'jwt', category: t.menuEdit, label: t.decodeJwt, run: () => runDevTool('jwt') },
      { id: 'case', category: t.menuEdit, label: t.camelSnake, run: () => runDevTool('case') },
      { id: 'ansi', category: t.menuEdit, label: t.stripAnsi, run: () => runDevTool('ansi') },
      { id: 'csvmd', category: t.menuEdit, label: t.csvToMd, run: () => runDevTool('csvmd') },
      { id: 'mdalign', category: t.menuEdit, label: t.alignMdTable, run: () => runDevTool('mdalign') },
      { id: 'jsonsort', category: t.menuEdit, label: t.sortJsonKeys, run: () => runDevTool('jsonsort') },
      { id: 'freq', category: t.menuEdit, label: t.countFreq, run: () => runDevTool('freq') },
      { id: 'urls', category: t.menuEdit, label: t.extractUrls, run: () => runDevTool('urls') },
      { id: 'ips', category: t.menuEdit, label: t.extractIps, run: () => runDevTool('ips') },
      { id: 'emails', category: t.menuEdit, label: t.extractEmails, run: () => runDevTool('emails') },
      { id: 'newclip', category: t.menuFile, label: t.newTabFromClipboard, run: () => void createTabFromClipboard() },
      { id: 't2s', category: t.menuEdit, label: t.tabsToSpaces, run: convertTabsToSpaces },
      { id: 's2t', category: t.menuEdit, label: t.spacesToTabs, run: convertSpacesToTabs },
      { id: 'bm', category: t.menuEdit, label: t.toggleBookmark, shortcut: mac ? '⌘F2' : 'Ctrl+F2', run: () => toggleBookmarkAtLine(cursor.line) },
      { id: 'bmcopy', category: t.menuEdit, label: t.copyBookmarks, run: () => void copyBookmarkedLines() },
      { id: 'bmdel', category: t.menuEdit, label: t.deleteBookmarks, run: deleteBookmarkedLines },
      { id: 'zen', category: t.menuView, label: t.zenMode, shortcut: 'F11', run: () => setZenMode((v) => !v) },
      { id: 'foldall', category: t.menuView, label: t.foldAllCode, run: () => setFoldAction({ kind: 'foldAll', seq: Date.now() }) },
      { id: 'minimap', category: t.menuView, label: t.toggleMinimap, run: () => setShowMinimap((v) => !v) },
      { id: 'unfoldall', category: t.menuView, label: t.unfoldAllCode, run: () => setFoldAction({ kind: 'unfoldAll', seq: Date.now() }) },
      { id: 'readonly', category: t.menuEdit, label: t.toggleReadOnly, run: () => toggleReadOnlyTab() },
      { id: 'parentdir', category: t.menuView, label: t.openParentInSidebar, run: () => void openParentFolderInSidebar() },
      { id: 'f5date', category: t.menuEdit, label: t.insertDateTime, shortcut: 'F5', run: insertDateTime },
      { id: 'uuid', category: t.menuEdit, label: t.insertUuid, run: insertUuid },
      { id: 'copymd', category: t.menuEdit, label: t.copyAsMd, run: () => void copyAsMarkdownBlock() },
      { id: 'mdtoc', category: t.menuEdit, label: t.insertToc, run: insertMarkdownToc },
      { id: 'print', category: t.menuFile, label: t.printDoc, run: () => window.print() },
      { id: 'tree', category: t.menuView, label: t.toggleSidebar, shortcut: mac ? '⌘B' : 'Ctrl+B', run: () => setShowTree((v) => !v) },
      { id: 'wrap', category: t.menuView, label: t.wordWrap, shortcut: mac ? '⌥Z' : 'Alt+Z', run: () => setWordWrap((v) => !v) },
      { id: 'ws', category: t.menuView, label: t.showWhitespace, run: () => setShowWhitespace((v) => !v) },
      { id: 'theme', category: t.menuView, label: t.appearance, run: () => setTheme((cur) => (cur === 'obsidian' ? 'nord' : cur === 'nord' ? 'paper' : cur === 'paper' ? 'crystal' : 'obsidian')) },
      { id: 'lang', category: t.menuView, label: t.uiLang, run: () => setLocale((l) => (l === 'zh' ? 'en' : 'zh')) },
      { id: 'split', category: t.menuView, label: t.splitEditor, shortcut: mac ? '⌘\\' : 'Ctrl+\\', run: toggleSplitEditor },
      { id: 'difftab', category: t.menuView, label: t.diffWithNextTab, run: handleDiffWithOtherTab },
      { id: 'diffdisk', category: t.menuView, label: t.diffWithDisk, run: () => void handleDiffWithDisk() },
      { id: 'diffclip', category: t.menuView, label: t.diffWithClipboard, run: () => void handleDiffWithClipboard() },
      { id: 'diffgit', category: t.menuView, label: t.diffWithGitHead, run: () => void handleDiffWithGitHead() },
      { id: 'detectindent', category: t.menuEdit, label: t.detectIndent, run: handleDetectIndent },
      { id: 'closesaved', category: t.menuFile, label: t.closeSavedTabs, run: closeSavedTabs },
      { id: 'hex', category: t.menuView, label: t.hexView, run: () => setShowHex((v) => !v) },
      { id: 'tail', category: t.menuView, label: t.tailMode, run: () => setTailing((v) => !v) },
      { id: 'shortcuts', category: t.menuHelp, label: t.shortcutsHelp, run: () => setShowShortcuts(true) },
      { id: 'update', category: t.menuHelp, label: t.checkUpdates, run: () => void handleCheckUpdates() },
    ],
    [
      convertSpacesToTabs,
      convertTabsToSpaces,
      copyBookmarkedLines,
      createTab,
      createTabFromClipboard,
      cursor.line,
      deleteBookmarkedLines,
      handleCheckUpdates,
      closeSavedTabs,
      handleDetectIndent,
      handleDiffWithClipboard,
      handleDiffWithDisk,
      handleDiffWithGitHead,
      handleRunScript,
      handleDiffWithOtherTab,
      handleExportHtml,
      handleOpenFile,
      handleOpenWorkspaceFolder,
      handleSave,
      handleSaveAll,
      handleSaveAs,
      insertDateTime,
      copyAsMarkdownBlock,
      insertMarkdownToc,
      insertUuid,
      locale,
      mac,
      reopenClosedTab,
      runDevTool,
      runTool,
      smartFormatDocument,
      t,
      toggleBookmarkAtLine,
      openParentFolderInSidebar,
      toggleReadOnlyTab,
      toggleSplitEditor,
    ]
  )

  return (
    <div className={`app theme-${theme} ${dark ? 'dark' : ''}`}>
      {/* Row 1: Unified borderless Tab Bar & OS-native Window Controls */}
      <TabBar
        tabs={tabs}
        activeId={current.id}
        mac={mac}
        locale={locale}
        appVersion={APP_VERSION}
        logoUrl={logoUrl}
        tabsScrollRef={tabsScrollRef}
        dragTabId={dragTabId}
        renamingTabId={renamingTabId}
        renameVal={renameVal}
        labels={{
          close: t.close,
          minimize: t.minimize,
          maximize: t.maximize,
          newTab: t.newTab,
        }}
        onSelectTab={setActive}
        onCreateTab={createTab}
        onRequestCloseTab={requestCloseTab}
        onDragStart={setDragTabId}
        onDragOverTab={(targetId) => {
          if (dragTabId) reorderTabs(dragTabId, targetId)
        }}
        onDragEnd={() => setDragTabId(null)}
        onOpenTabCtxMenu={(x, y, tabId) => setTabCtxMenu({ x, y, tabId })}
        onStartRename={(tb) => {
          setRenamingTabId(tb.id)
          setRenameVal(tb.name)
        }}
        onRenameValChange={setRenameVal}
        onCommitRename={commitTabRename}
        onCancelRename={() => setRenamingTabId(null)}
      />

      {/* Row 2: Slim Menu Strip */}
      {!zenMode && <nav className="menubar" ref={menubarRef}>
        <div className="menu-group">
          <div className="menu-item-wrap">
            <button
              className={'menu-btn ' + (openMenu === 'file' ? 'open' : '')}
              onClick={() => setOpenMenu((m) => (m === 'file' ? null : 'file'))}
              onMouseEnter={() => { if (openMenu) setOpenMenu('file') }}
            >
              {t.menuFile}
            </button>
            {openMenu === 'file' && (
              <div
                className="menu-dropdown glass-float has-submenus"
                onMouseLeave={() => setFileSubMenu(null)}
              >
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={createTab}><span>{t.newTab}</span><kbd>{mac ? '⌘N' : 'Ctrl+N'}</kbd></button>
                <div
                  className={'menu-sub-wrap' + (fileSubMenu === 'templates' ? ' active' : '')}
                  onMouseEnter={() => setFileSubMenu('templates')}
                >
                  <button type="button" onClick={() => setFileSubMenu((v) => (v === 'templates' ? null : 'templates'))}>
                    <span>{locale === 'zh' ? '从模板新建' : 'New from Template'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {fileSubMenu === 'templates' && (
                    <div className="menu-submenu glass-float">
                      {FILE_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          onClick={() => {
                            setOpenMenu(null)
                            const nt: Tab = {
                              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              name: tpl.fileName,
                              content: tpl.content,
                              dirty: true,
                              language: tpl.language,
                              encoding: 'UTF-8',
                              lineEnding: 'LF',
                            }
                            setTabs((prev) => [...prev, nt])
                            setActive(nt.id)
                          }}
                        >
                          <span>{locale === 'zh' ? tpl.labelZh : tpl.labelEn}</span>
                          <kbd>{tpl.fileName}</kbd>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => { setOpenMenu(null); setQuickMode('files') }}><span>{t.quickOpen}</span><kbd>{mac ? '⌘P' : 'Ctrl+P'}</kbd></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => { setOpenMenu(null); void openNewWindow() }}><span>{t.newWindow}</span><kbd>{mac ? '⇧⌘N' : 'Ctrl+Shift+N'}</kbd></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => void createTabFromClipboard()}><span>{t.newTabFromClipboard}</span></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => void handleOpenFile()}><span>{t.openFile}</span><kbd>{mac ? '⌘O' : 'Ctrl+O'}</kbd></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => void handleOpenWorkspaceFolder()}><span>{t.openFolder}</span></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={reopenClosedTab}><span>{t.reopenClosed}</span><kbd>{mac ? '⇧⌘T' : 'Ctrl+Shift+T'}</kbd></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => { setOpenMenu(null); setShowSessions(true) }}>
                  <span>{locale === 'zh' ? '工作区标签快照…' : 'Workspace Sessions…'}</span>
                </button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => { setOpenMenu(null); setShowRemoteSsh(true) }}>
                  <span>{locale === 'zh' ? 'SSH 远程文件直编…' : 'Open Remote SSH File…'}</span>
                </button>
                <button
                  onMouseEnter={() => setFileSubMenu(null)}
                  onClick={async () => {
                    setOpenMenu(null)
                    const bundle = JSON.stringify(exportProfileBundle(), null, 2)
                    const saved = await saveFileAs('editormm-profile.json', bundle, 'UTF-8')
                    if (saved) notify(locale === 'zh' ? `已导出全量配置：${saved.name}` : `Exported profile: ${saved.name}`)
                  }}
                >
                  <span>{locale === 'zh' ? '导出全量配置快照…' : 'Export Profile Bundle…'}</span>
                </button>
                <button
                  onMouseEnter={() => setFileSubMenu(null)}
                  onClick={async () => {
                    setOpenMenu(null)
                    const opened = await pickAndOpenFile()
                    if (!opened) return
                    const res = importProfileBundle(opened.content)
                    if (res.error) notify(res.error)
                    else notify(locale === 'zh' ? `已导入 ${res.importedCount} 项配置（重启或刷新后完全生效）` : `Imported ${res.importedCount} settings`)
                  }}
                >
                  <span>{locale === 'zh' ? '导入全量配置快照…' : 'Import Profile Bundle…'}</span>
                </button>
                {recentFiles.length > 0 && (
                  <div
                    className={'menu-sub-wrap' + (fileSubMenu === 'recent' ? ' active' : '')}
                    onMouseEnter={() => setFileSubMenu('recent')}
                  >
                    <button type="button" onClick={() => setFileSubMenu((v) => (v === 'recent' ? null : 'recent'))}>
                      <span>{t.recentFiles}</span>
                      <span className="menu-sub-arrow">▸</span>
                    </button>
                    {fileSubMenu === 'recent' && (
                      <div className="menu-submenu glass-float">
                        {recentFiles.slice(0, 10).map((rp) => (
                          <button
                            key={rp}
                            title={rp}
                            onClick={() => {
                              setOpenMenu(null)
                              void openFileByPath(rp)
                                .then((opened) => openOpenedFile(opened))
                                .catch(() => {})
                            }}
                          >
                            <span className="recent-name">{rp.split(/[\\/]/).pop() || rp}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <div className="pop-sep" />
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => void handleSave()}><span>{t.save}</span><kbd>{mac ? '⌘S' : 'Ctrl+S'}</kbd></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => void handleSaveAll()}><span>{t.saveAll}</span><kbd>{mac ? '⌥⌘S' : 'Ctrl+Alt+S'}</kbd></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => { setAutoSave((v) => !v); setOpenMenu(null) }}><span>{t.autoSave}</span><em>{autoSave ? t.on : t.off}</em></button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => void handleSaveAs()}><span>{t.saveAs}</span><kbd>{mac ? '⇧⌘S' : 'Ctrl+Shift+S'}</kbd></button>
                {isMarkdown && (
                  <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => void handleExportHtml()}><span>{t.exportHtml}</span></button>
                )}
                <button
                  onMouseEnter={() => setFileSubMenu(null)}
                  onClick={async () => {
                    setOpenMenu(null)
                    const snippet = cursor.selected > 0 && cursor.selTo > cursor.selFrom
                      ? current.content.slice(cursor.selFrom, cursor.selTo)
                      : current.content
                    const svg = renderCodeCardSvg(snippet, current.name)
                    const saved = await saveFileAs(current.name.replace(/\.[^.]+$/, '') + '-card.svg', svg, 'UTF-8')
                    if (saved) notify(locale === 'zh' ? `已导出代码卡片：${saved.name}` : `Exported SVG card: ${saved.name}`)
                  }}
                >
                  <span>{locale === 'zh' ? '导出代码卡片 (SVG)…' : 'Export Code Card (SVG)…'}</span>
                </button>
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => { setOpenMenu(null); window.print() }}><span>{t.printDoc}</span></button>
                <div className="pop-sep" />
                <button onMouseEnter={() => setFileSubMenu(null)} onClick={() => requestCloseTab(current.id)}><span>{t.closeTab}</span><kbd>{mac ? '⌘W' : 'Ctrl+W'}</kbd></button>
              </div>
            )}
          </div>

          <div className="menu-item-wrap">
            <button
              className={'menu-btn ' + (openMenu === 'edit' ? 'open' : '')}
              onClick={() => setOpenMenu((m) => (m === 'edit' ? null : 'edit'))}
              onMouseEnter={() => { if (openMenu) setOpenMenu('edit') }}
            >
              {t.menuEdit}
            </button>
            {openMenu === 'edit' && (
              <div
                className="menu-dropdown glass-float has-submenus"
                onMouseLeave={() => setEditSubMenu(null)}
              >
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => {
                    setOpenMenu(null)
                    setShowFind(true)
                    setTimeout(() => findInputRef.current?.focus(), 0)
                  }}
                >
                  <span>{t.findReplace}</span><kbd>{mac ? '⌘F' : 'Ctrl+F'}</kbd>
                </button>
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => {
                    setOpenMenu(null)
                    setShowGoto(true)
                    setGotoInput(String(cursor.line))
                    setTimeout(() => gotoInputRef.current?.select(), 0)
                  }}
                >
                  <span>{t.gotoLine}</span><kbd>{mac ? '⌘G' : 'Ctrl+G'}</kbd>
                </button>
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => { setOpenMenu(null); setQuickMode('symbols') }}
                >
                  <span>{t.gotoSymbol}</span><kbd>{mac ? '⌘R' : 'Ctrl+R'}</kbd>
                </button>
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => { setOpenMenu(null); setShowClipHistory(true) }}
                >
                  <span>{locale === 'zh' ? '剪贴板历史…' : 'Clipboard History…'}</span><kbd>{mac ? '⇧⌘V' : 'Ctrl+Shift+V'}</kbd>
                </button>

                <div className="pop-sep" />

                <button onMouseEnter={() => setEditSubMenu(null)} onClick={smartFormatDocument}>
                  <span>{t.formatDoc}</span><kbd>{mac ? '⌥⇧F' : 'Alt+Shift+F'}</kbd>
                </button>

                {/* Submenu 1: Format & Convert */}
                <div
                  className={'menu-sub-wrap' + (editSubMenu === 'format' ? ' active' : '')}
                  onMouseEnter={() => setEditSubMenu('format')}
                >
                  <button type="button" onClick={() => setEditSubMenu((v) => (v === 'format' ? null : 'format'))}>
                    <span>{locale === 'zh' ? '格式化与转换' : 'Format & Convert'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {editSubMenu === 'format' && (
                    <div className="menu-submenu glass-float">
                      <button onClick={() => runTool('formatJson')}><span>{t.formatJson}</span></button>
                      <button onClick={() => runTool('minifyJson')}><span>{t.minifyJson}</span></button>
                      <div className="pop-sep" />
                      <button onClick={() => runTool('formatPyDict')}><span>{t.formatPyDict}</span></button>
                      <button onClick={() => runTool('minifyPyDict')}><span>{t.minifyPyDict}</span></button>
                      <button onClick={() => runTool('pyToJson')}><span>{t.pyToJson}</span></button>
                      <button onClick={() => runTool('jsonToPy')}><span>{t.jsonToPy}</span></button>
                      <div className="pop-sep" />
                      <button onClick={() => runTool('jsonToYaml')}><span>{t.jsonToYaml}</span></button>
                      <button onClick={() => runTool('yamlToJson')}><span>{t.yamlToJson}</span></button>
                      <div className="pop-sep" />
                      <button onClick={() => runTool('formatSql')}><span>{t.formatSql}</span></button>
                      <button onClick={() => runTool('formatXml')}><span>{t.formatXml}</span></button>
                      <button onClick={() => runTool('minifyXml')}><span>{t.minifyXml}</span></button>
                    </div>
                  )}
                </div>

                {/* Submenu 2: Encode & Dev Tools */}
                <div
                  className={'menu-sub-wrap' + (editSubMenu === 'dev' ? ' active' : '')}
                  onMouseEnter={() => setEditSubMenu('dev')}
                >
                  <button type="button" onClick={() => setEditSubMenu((v) => (v === 'dev' ? null : 'dev'))}>
                    <span>{locale === 'zh' ? '编码与开发工具' : 'Encode & Dev Tools'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {editSubMenu === 'dev' && (
                    <div className="menu-submenu glass-float">
                      <button onClick={() => runDevTool('b64e')}><span>{t.b64Encode}</span></button>
                      <button onClick={() => runDevTool('b64d')}><span>{t.b64Decode}</span></button>
                      <button onClick={() => runDevTool('urle')}><span>{t.urlEncode}</span></button>
                      <button onClick={() => runDevTool('urld')}><span>{t.urlDecode}</span></button>
                      <button onClick={() => runDevTool('ue')}><span>{t.unicodeEsc}</span></button>
                      <button onClick={() => runDevTool('ud')}><span>{t.unicodeUnesc}</span></button>
                      <button onClick={() => runDevTool('jesc')}><span>{t.jsonStrEsc}</span></button>
                      <button onClick={() => runDevTool('junesc')}><span>{t.jsonStrUnesc}</span></button>
                      <div className="pop-sep" />
                      <button onClick={() => runDevTool('jwt')}><span>{t.decodeJwt}</span></button>
                      <button onClick={() => runDevTool('ts')}><span>{t.tsConvert}</span></button>
                      <button onClick={() => runDevTool('case')}><span>{t.camelSnake}</span></button>
                      <button onClick={() => runDevTool('ansi')}><span>{t.stripAnsi}</span></button>
                      <div className="pop-sep" />
                      <button onClick={() => runDevTool('csv')}><span>{t.linesToCsv}</span></button>
                      <button onClick={() => runDevTool('sql')}><span>{t.linesToSql}</span></button>
                      <button onClick={() => runDevTool('csvmd')}><span>{t.csvToMd}</span></button>
                      <button onClick={() => runDevTool('mdalign')}><span>{t.alignMdTable}</span></button>
                      <button onClick={() => runDevTool('jsonsort')}><span>{t.sortJsonKeys}</span></button>
                      <button onClick={() => runDevTool('freq')}><span>{t.countFreq}</span></button>
                      <div className="pop-sep" />
                      <button
                        onClick={() => {
                          setOpenMenu(null)
                          const res = maskSensitiveText(current.content)
                          const nt: Tab = {
                            id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                            name: `${current.name}.masked`,
                            content: res.masked,
                            dirty: true,
                            language: current.language,
                            encoding: 'UTF-8',
                            lineEnding: current.lineEnding,
                          }
                          setTabs((prev) => [...prev, nt])
                          setActive(nt.id)
                          notify(locale === 'zh' ? `已脱敏 ${res.count} 处敏感信息（已在新标签打开）` : `Masked ${res.count} secret(s) in new tab`)
                        }}
                      >
                        <span>{locale === 'zh' ? '敏感信息脱敏（安全副本）' : 'Mask Secrets (Safe Copy)'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Submenu 3: Lines & Case */}
                <div
                  className={'menu-sub-wrap' + (editSubMenu === 'lines' ? ' active' : '')}
                  onMouseEnter={() => setEditSubMenu('lines')}
                >
                  <button type="button" onClick={() => setEditSubMenu((v) => (v === 'lines' ? null : 'lines'))}>
                    <span>{locale === 'zh' ? '行处理与大小写' : 'Lines & Case'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {editSubMenu === 'lines' && (
                    <div className="menu-submenu glass-float">
                      <button onClick={() => { setOpenMenu(null); setShowLineTools(true) }}>
                        <span>{t.lineTools}</span><kbd>{mac ? '⇧⌘L' : 'Ctrl+Shift+L'}</kbd>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowColumnEdit(true) }}>
                        <span>{locale === 'zh' ? '列编辑与递增序号…' : 'Column Editor…'}</span><kbd>{mac ? '⌥C' : 'Alt+C'}</kbd>
                      </button>
                      <div className="pop-sep" />
                      <button onClick={() => runTool('sort')}><span>{t.sortLines}</span></button>
                      <button onClick={() => runTool('dedupe')}><span>{t.dedupeLines}</span></button>
                      <button onClick={() => runTool('removeEmpty')}><span>{t.removeEmpty}</span></button>
                      <button onClick={() => runTool('trim')}><span>{t.trimSpaces}</span></button>
                      <div className="pop-sep" />
                      <button onClick={() => runTool('upper')}><span>{t.upper}</span></button>
                      <button onClick={() => runTool('lower')}><span>{t.lower}</span></button>
                    </div>
                  )}
                </div>

                {/* Submenu 4: Bookmarks & Insert */}
                <div
                  className={'menu-sub-wrap' + (editSubMenu === 'bookmarks' ? ' active' : '')}
                  onMouseEnter={() => setEditSubMenu('bookmarks')}
                >
                  <button type="button" onClick={() => setEditSubMenu((v) => (v === 'bookmarks' ? null : 'bookmarks'))}>
                    <span>{locale === 'zh' ? '书签与插入' : 'Bookmarks & Insert'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {editSubMenu === 'bookmarks' && (
                    <div className="menu-submenu glass-float">
                      <button onClick={() => { setOpenMenu(null); toggleBookmarkAtLine(cursor.line) }}>
                        <span>{t.toggleBookmark}</span><kbd>{mac ? '⌘F2' : 'Ctrl+F2'}</kbd>
                      </button>
                      <button onClick={() => { setOpenMenu(null); jumpBookmark(1) }}>
                        <span>{t.nextBookmark}</span><kbd>F2</kbd>
                      </button>
                      <button onClick={() => void copyBookmarkedLines()}><span>{t.copyBookmarks}</span></button>
                      <button onClick={deleteBookmarkedLines}><span>{t.deleteBookmarks}</span></button>
                      <button onClick={clearBookmarks}><span>{t.clearBookmarks}</span></button>
                      <div className="pop-sep" />
                      <button onClick={insertDateTime}><span>{t.insertDateTime}</span><kbd>F5</kbd></button>
                      <button onClick={insertUuid}><span>{t.insertUuid}</span></button>
                      <button onClick={() => void copyAsMarkdownBlock()}><span>{t.copyAsMd}</span></button>
                      {isMarkdown && (
                        <>
                          <div className="pop-sep" />
                          <button onClick={() => wrapSelectionWith('**', '**', locale === 'zh' ? '加粗文本' : 'bold')}>
                            <span>{locale === 'zh' ? 'Markdown 加粗 (**…**)' : 'Markdown Bold (**…**)'}</span>
                          </button>
                          <button onClick={() => wrapSelectionWith('`', '`', 'code')}>
                            <span>{locale === 'zh' ? 'Markdown 行内代码 (`…`)' : 'Markdown Inline Code (`…`)'}</span>
                          </button>
                          <button
                            onClick={() => {
                              setOpenMenu(null)
                              insertTextAtCursor('| Col 1 | Col 2 | Col 3 |\n| :--- | :--- | :--- |\n|  |  |  |\n')
                            }}
                          >
                            <span>{locale === 'zh' ? '插入 Markdown 表格' : 'Insert Markdown Table'}</span>
                          </button>
                          <button onClick={insertMarkdownToc}><span>{t.insertToc}</span></button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="pop-sep" />

                {/* Submenu 5: Developer Studios */}
                <div
                  className={'menu-sub-wrap' + (editSubMenu === 'studios' ? ' active' : '')}
                  onMouseEnter={() => setEditSubMenu('studios')}
                >
                  <button type="button" onClick={() => setEditSubMenu((v) => (v === 'studios' ? null : 'studios'))}>
                    <span>{locale === 'zh' ? '开发者工具箱' : 'Developer Studios'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {editSubMenu === 'studios' && (
                    <div className="menu-submenu glass-float">
                      <button onClick={() => { setOpenMenu(null); setShowLogFilter(true) }}>
                        <span>{locale === 'zh' ? '日志过滤与多色高亮…' : 'Log Filter & Highlight…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowDataTree(true) }}>
                        <span>{locale === 'zh' ? 'JSON / YAML / Dict 树形结构…' : 'Structured Data Tree…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowRegexLab(true) }}>
                        <span>{locale === 'zh' ? '正则实验室…' : 'Regex Studio…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowCurlStudio(true) }}>
                        <span>{locale === 'zh' ? 'cURL 解析与转换…' : 'cURL Converter…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowDocHealth(true) }}>
                        <span>{locale === 'zh' ? '文档统计与隐藏字符体检…' : 'Document Health Check…'}</span>
                      </button>
                      <div className="pop-sep" />
                      <button onClick={() => { setOpenMenu(null); setShowCron(true) }}>
                        <span>{locale === 'zh' ? 'Cron 表达式解析器…' : 'Cron Inspector…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowColorStudio(true) }}>
                        <span>{locale === 'zh' ? '颜色工作室 & 对比度…' : 'Color Studio…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowBaseConv(true) }}>
                        <span>{locale === 'zh' ? '进制转换 & 哈希校验…' : 'Base & Hash Studio…'}</span>
                      </button>
                      <div className="pop-sep" />
                      <button onClick={() => { setOpenMenu(null); setShowUserScripts(true) }}>
                        <span>{locale === 'zh' ? '用户脚本扩展…' : 'User Scripts…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowExtTools(true) }}>
                        <span>{locale === 'zh' ? '自定义外部工具命令…' : 'External Tool Commands…'}</span>
                      </button>
                      <button onClick={() => { setOpenMenu(null); setShowVault(true) }}>
                        <span>{locale === 'zh' ? '本地 AES-GCM 加密锁…' : 'Local AES-GCM Vault…'}</span>
                      </button>
                    </div>
                  )}
                </div>
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => { setOpenMenu(null); setShowAiModal(true) }}
                >
                  <span>{locale === 'zh' ? 'AI 轻助手 (BYOK / Ollama)…' : 'AI Assistant…'}</span><kbd>{mac ? '⇧⌘I' : 'Ctrl+Shift+I'}</kbd>
                </button>
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => { setOpenMenu(null); setShowMacro(true) }}
                >
                  <span>{t.macroStudio}</span>
                </button>
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => { setOpenMenu(null); setShowSnippets(true) }}
                >
                  <span>{t.snippetsStudio}</span>
                </button>
                <button
                  onMouseEnter={() => setEditSubMenu(null)}
                  onClick={() => void handleRunScript()}
                >
                  <span>{t.runScriptCmd}</span><kbd>F6</kbd>
                </button>
              </div>
            )}
          </div>

          <div className="menu-item-wrap">
            <button
              className={'menu-btn ' + (openMenu === 'view' ? 'open' : '')}
              onClick={() => setOpenMenu((m) => (m === 'view' ? null : 'view'))}
              onMouseEnter={() => { if (openMenu) setOpenMenu('view') }}
            >
              {t.menuView}
            </button>
            {openMenu === 'view' && (
              <div
                className="menu-dropdown glass-float has-submenus"
                onMouseLeave={() => setViewSubMenu(null)}
              >
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setOpenMenu(null); setShowSettings(true) }}>
                  <span>{t.preferences}</span><kbd>{mac ? '⌘,' : 'Ctrl+,'}</kbd>
                </button>
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setOpenMenu(null); setShowPalette(true) }}>
                  <span>{t.commandPalette}</span><kbd>{mac ? '⇧⌘P' : 'Ctrl+Shift+P'}</kbd>
                </button>
                <div className="pop-sep" />
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setZenMode((v) => !v); setOpenMenu(null) }}>
                  <span>{t.zenMode}</span><kbd>F11</kbd>
                </button>
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setShowTree((v) => !v); setOpenMenu(null) }}>
                  <span>{t.toggleSidebar}</span><em>{showTree ? t.on : t.off}</em>
                </button>
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setWordWrap((v) => !v); setOpenMenu(null) }}>
                  <span>{t.wordWrap}</span><em>{wordWrap ? t.on : t.off}</em>
                </button>
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setShowMinimap((v) => !v); setOpenMenu(null) }}>
                  <span>{t.toggleMinimap}</span><em>{showMinimap ? t.on : t.off}</em>
                </button>
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setShowWhitespace((v) => !v); setOpenMenu(null) }}>
                  <span>{t.showWhitespace}</span><em>{showWhitespace ? t.on : t.off}</em>
                </button>
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={toggleSplitEditor}>
                  <span>{t.splitEditor}</span><em>{splitTab ? t.on : t.off}</em>
                </button>
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setShowQuickBar((v) => !v); setOpenMenu(null) }}>
                  <span>{locale === 'zh' ? '快捷工具栏' : 'Quick Action Bar'}</span><em>{showQuickBar ? t.on : t.off}</em>
                </button>
                <div className="pop-sep" />

                {/* Submenu: Appearance Theme */}
                <div
                  className={'menu-sub-wrap' + (viewSubMenu === 'theme' ? ' active' : '')}
                  onMouseEnter={() => setViewSubMenu('theme')}
                >
                  <button type="button" onClick={() => setViewSubMenu((v) => (v === 'theme' ? null : 'theme'))}>
                    <span>{t.appearance}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {viewSubMenu === 'theme' && (
                    <div className="menu-submenu glass-float">
                      {(['obsidian', 'nord', 'paper', 'crystal'] as const).map((th) => (
                        <button key={th} onClick={() => { setTheme(th); setOpenMenu(null) }}>
                          <span>{th.charAt(0).toUpperCase() + th.slice(1)}</span>
                          <em>{theme === th ? '✓' : ''}</em>
                        </button>
                      ))}
                      <div className="pop-sep" />
                      <button onClick={() => { setOpenMenu(null); setShowThemeStudio(true) }}>
                        <span>{locale === 'zh' ? 'Liquid Glass 3.0 定制…' : 'Customize Theme…'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Submenu: Diff & Inspect */}
                <div
                  className={'menu-sub-wrap' + (viewSubMenu === 'diff' ? ' active' : '')}
                  onMouseEnter={() => setViewSubMenu('diff')}
                >
                  <button type="button" onClick={() => setViewSubMenu((v) => (v === 'diff' ? null : 'diff'))}>
                    <span>{locale === 'zh' ? '文件对比与查看器' : 'Compare & Viewers'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {viewSubMenu === 'diff' && (
                    <div className="menu-submenu glass-float">
                      <button onClick={handleDiffWithOtherTab}><span>{t.diffWithNextTab}</span></button>
                      <button onClick={() => void handleDiffWithDisk()}><span>{t.diffWithDisk}</span></button>
                      <button onClick={() => void handleDiffWithClipboard()}><span>{t.diffWithClipboard}</span></button>
                      <button onClick={() => void handleDiffWithGitHead()}><span>{t.diffWithGitHead}</span></button>
                      <button onClick={() => { setOpenMenu(null); setShowGitHistory(true) }}>
                        <span>{locale === 'zh' ? 'Git 单文件历史回溯…' : 'Git File History…'}</span>
                      </button>
                      <div className="pop-sep" />
                      <button onClick={() => { setShowHex((v) => !v); setOpenMenu(null) }}>
                        <span>{t.hexView}</span><em>{showHex ? t.on : t.off}</em>
                      </button>
                      <button onClick={() => { setTailing((v) => !v); setOpenMenu(null) }}>
                        <span>{t.tailMode}</span><em>{tailing ? t.on : t.off}</em>
                      </button>
                    </div>
                  )}
                </div>

                {/* Submenu: Zoom & Folding */}
                <div
                  className={'menu-sub-wrap' + (viewSubMenu === 'zoom' ? ' active' : '')}
                  onMouseEnter={() => setViewSubMenu('zoom')}
                >
                  <button type="button" onClick={() => setViewSubMenu((v) => (v === 'zoom' ? null : 'zoom'))}>
                    <span>{locale === 'zh' ? '缩放与代码折叠' : 'Zoom & Folding'}</span>
                    <span className="menu-sub-arrow">▸</span>
                  </button>
                  {viewSubMenu === 'zoom' && (
                    <div className="menu-submenu glass-float">
                      <button onClick={() => { setFontSize((s) => Math.min(28, Number((s + 1).toFixed(1)))); setOpenMenu(null) }}>
                        <span>{t.zoomIn}</span><kbd>{mac ? '⌘+' : 'Ctrl++'}</kbd>
                      </button>
                      <button onClick={() => { setFontSize((s) => Math.max(10, Number((s - 1).toFixed(1)))); setOpenMenu(null) }}>
                        <span>{t.zoomOut}</span><kbd>{mac ? '⌘-' : 'Ctrl+-'}</kbd>
                      </button>
                      <button onClick={() => { setFontSize(13.5); setOpenMenu(null) }}>
                        <span>{t.zoomReset}</span><kbd>{mac ? '⌘0' : 'Ctrl+0'}</kbd>
                      </button>
                      <div className="pop-sep" />
                      <button onClick={() => { setFoldAction({ kind: 'foldAll', seq: Date.now() }); setOpenMenu(null) }}>
                        <span>{t.foldAllCode}</span>
                      </button>
                      <button onClick={() => { setFoldAction({ kind: 'unfoldAll', seq: Date.now() }); setOpenMenu(null) }}>
                        <span>{t.unfoldAllCode}</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="pop-sep" />
                <button onMouseEnter={() => setViewSubMenu(null)} onClick={() => { setLocale((l) => (l === 'zh' ? 'en' : 'zh')); setOpenMenu(null) }}>
                  <span>{t.uiLang}</span><em>{locale === 'zh' ? '中文' : 'English'}</em>
                </button>
              </div>
            )}
          </div>

          <div className="menu-item-wrap">
            <button
              className={'menu-btn ' + (openMenu === 'help' ? 'open' : '')}
              onClick={() => setOpenMenu((m) => (m === 'help' ? null : 'help'))}
              onMouseEnter={() => { if (openMenu) setOpenMenu('help') }}
            >
              {t.menuHelp}
            </button>
            {openMenu === 'help' && (
              <div className="menu-dropdown glass-float">
                <button onClick={() => { setOpenMenu(null); setShowShortcuts(true) }}>
                  <span>{t.shortcutsHelp}</span>
                </button>
                <div className="pop-sep" />
                <button onClick={() => void handleCheckUpdates()}>
                  <span>{t.checkUpdates}</span><em>v{APP_VERSION}</em>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="menubar-right">
          {isMarkdown && (
            <div className="md-mode-group" title={`${t.mdPreview} (${mac ? '⇧⌘V' : 'Ctrl+Shift+V'})`}>
              <button className={mdMode === 'edit' ? 'active' : ''} onClick={() => setMdMode('edit')}>
                {t.modeEdit}
              </button>
              <button className={mdMode === 'split' ? 'active' : ''} onClick={() => setMdMode('split')}>
                {t.modeSplit}
              </button>
              <button className={mdMode === 'preview' ? 'active' : ''} onClick={() => setMdMode('preview')}>
                {t.modePreview}
              </button>
            </div>
          )}
          {isCsv && (
            <div className="md-mode-group">
              <button className={csvMode === 'edit' ? 'active' : ''} onClick={() => setCsvMode('edit')}>
                {locale === 'zh' ? '源码' : 'Source'}
              </button>
              <button className={csvMode === 'table' ? 'active' : ''} onClick={() => setCsvMode('table')}>
                {locale === 'zh' ? '表格' : 'Table'}
              </button>
            </div>
          )}
          <button
            className={'menu-btn find-chip ' + (showFind ? 'open' : '')}
            title={`${t.findReplace} (${mac ? '⌘F' : 'Ctrl+F'})`}
            onClick={() => {
              setShowFind((v) => !v)
              setTimeout(() => findInputRef.current?.focus(), 0)
            }}
          >
            <Search size={12} />
            <span>{t.findReplace}</span>
          </button>
        </div>
      </nav>}

      {showQuickBar && !zenMode && (
        <div className="quick-action-bar">
          <button type="button" className="qa-btn" onClick={smartFormatDocument}>{locale === 'zh' ? '智能格式化' : 'Format'}</button>
          <button type="button" className="qa-btn" onClick={() => setShowLogFilter(true)}>{locale === 'zh' ? '日志过滤' : 'Log Filter'}</button>
          <button type="button" className="qa-btn" onClick={() => setShowDataTree(true)}>{locale === 'zh' ? '数据树' : 'Data Tree'}</button>
          <button type="button" className="qa-btn" onClick={() => setShowRegexLab(true)}>{locale === 'zh' ? '正则实验室' : 'Regex'}</button>
          <button type="button" className="qa-btn" onClick={() => setShowColumnEdit(true)}>{locale === 'zh' ? '列编辑' : 'Column'}</button>
          <button type="button" className="qa-btn" onClick={() => setShowClipHistory(true)}>{locale === 'zh' ? '剪贴板' : 'Clipboard'}</button>
          <button type="button" className="qa-btn" onClick={() => setShowCurlStudio(true)}>cURL</button>
          <button type="button" className="qa-btn" onClick={() => setShowCron(true)}>Cron</button>
          <button type="button" className="qa-btn" onClick={() => setShowDocHealth(true)}>{locale === 'zh' ? '文档体检' : 'Health'}</button>
          <button type="button" className="qa-btn" onClick={() => setShowAiModal(true)}>AI</button>
        </div>
      )}

      {/* External File Change Banner */}
      {current.externalChanged && (
        <div className="external-banner">
          <span>{t.externalChanged}</span>
          <div className="external-actions">
            <button type="button" className="lg-act-btn" onClick={() => void handleDiffWithDisk()}>
              {t.diffWithDisk}
            </button>
            <button type="button" className="lg-act-btn primary" onClick={() => void handleReloadExternal()}>
              {t.reload}
            </button>
            <button type="button" className="lg-act-btn" onClick={() => void handleIgnoreExternal()}>
              {t.ignore}
            </button>
          </div>
        </div>
      )}

      {tabCtxMenu && (() => {
        const targetTab = tabs.find((tb) => tb.id === tabCtxMenu.tabId)
        if (!targetTab) return null
        return (
          <div className="ctx-menu glass-float" style={{ left: tabCtxMenu.x, top: tabCtxMenu.y }}>
            <button onClick={() => togglePinTab(targetTab.id)}>
              <span>{targetTab.pinned ? t.unpinTab : t.pinTab}</span>
            </button>
            <button onClick={() => cloneTabById(targetTab.id)}>
              <span>{t.cloneTab}</span>
            </button>
            <button onClick={() => toggleReadOnlyTab(targetTab.id)}>
              <span>{t.toggleReadOnly}</span>
            </button>
            <div className="pop-sep" />
            <button onClick={() => { setTabCtxMenu(null); requestCloseTab(targetTab.id) }}>
              <span>{t.close}</span><kbd>{mac ? '⌘W' : 'Ctrl+W'}</kbd>
            </button>
            <button onClick={() => closeOtherTabs(targetTab.id)}><span>{t.closeOthers}</span></button>
            <button onClick={() => closeRightTabs(targetTab.id)}><span>{t.closeRight}</span></button>
            <button onClick={closeSavedTabs}><span>{t.closeSavedTabs}</span></button>
            <div className="pop-sep" />
            <button onClick={reopenClosedTab}><span>{t.reopenClosed}</span><kbd>{mac ? '⇧⌘T' : 'Ctrl+Shift+T'}</kbd></button>
            {targetTab.path && (
              <>
                <div className="pop-sep" />
                <button
                  onClick={async () => {
                    setTabCtxMenu(null)
                    await navigator.clipboard.writeText(targetTab.path!)
                    notify(t.copiedPath)
                  }}
                >
                  <span>{t.copyPath}</span>
                </button>
                {workspaceDir && targetTab.path.toLowerCase().startsWith(workspaceDir.toLowerCase()) && (
                  <button
                    onClick={async () => {
                      setTabCtxMenu(null)
                      const rel = targetTab.path!.slice(workspaceDir.length).replace(/^[\\/]+/, '')
                      await navigator.clipboard.writeText(rel)
                      notify(locale === 'zh' ? '已复制相对路径' : 'Copied relative path')
                    }}
                  >
                    <span>{locale === 'zh' ? '复制相对路径' : 'Copy Relative Path'}</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setTabCtxMenu(null)
                    void revealInExplorer(targetTab.path!)
                  }}
                >
                  <span>{t.revealInFolder}</span>
                </button>
                <button onClick={() => void openParentFolderInSidebar(targetTab.path!)}>
                  <span>{t.openParentInSidebar}</span>
                </button>
                <button onClick={() => { setTabCtxMenu(null); void openNewWindow(targetTab.path!) }}>
                  <span>{t.openInNewWindow}</span>
                </button>
              </>
            )}
          </div>
        )
      })()}

      {/* Main Editor / Preview Stage */}
      <div className="stage-wrap">
        {showTree && !zenMode && (
          <>
          <div className="tree-shell" style={{ width: treeWidth }}>
          <FileTree
            rootPath={workspaceDir}
            entries={treeEntries}
            activePath={current.path}
            symbols={currentSymbols}
            bookmarks={currentBookmarks}
            gitRoot={gitInfo?.root}
            gitFiles={gitInfo?.files}
            locale={locale}
            onJumpLine={(ln) => setGotoLine({ line: ln, seq: Date.now() })}
            onOpenFile={(path) => {
              void openFileByPath(path)
                .then((opened) => openOpenedFile(opened))
                .catch((err) => notify(t.openFailed(err instanceof Error ? err.message : String(err))))
            }}
            onPickFolder={() => void handleOpenWorkspaceFolder()}
            onRefresh={() => void loadWorkspaceDir(workspaceDir)}
            onClose={() => setShowTree(false)}
          />
          </div>
          <div
            className="tree-splitter"
            onMouseDown={(e) => {
              e.preventDefault()
              const startX = e.clientX
              const startW = treeWidth
              const onMove = (ev: MouseEvent) => {
                setTreeWidth(Math.max(160, Math.min(420, startW + (ev.clientX - startX))))
              }
              const onUp = () => {
                window.removeEventListener('mousemove', onMove)
                window.removeEventListener('mouseup', onUp)
              }
              window.addEventListener('mousemove', onMove)
              window.addEventListener('mouseup', onUp)
            }}
          />
          </>
        )}
      <main
        className="editor-stage"
        onPaste={handleEditorPaste}
        onContextMenu={(e) => {
          if (diffState) return
          e.preventDefault()
          const x = Math.min(e.clientX, window.innerWidth - 210)
          const y = Math.min(e.clientY, window.innerHeight - 280)
          setCtxMenu({ x: Math.max(8, x), y: Math.max(8, y) })
        }}
      >
        {showLineTools && <Suspense fallback={null}><LineToolsModal
          open={showLineTools}
          locale={locale}
          onClose={() => setShowLineTools(false)}
          onFilterLines={handleFilterLines}
          onExtractMatches={handleExtractMatches}
          onWrapLines={handleWrapLines}
          onQuickLineOp={handleQuickLineOp}
        /></Suspense>}

        <MacroModal
          open={showMacro}
          locale={locale}
          onClose={() => setShowMacro(false)}
          onExecute={handleRunMacro}
        />

        {showSnippets && <Suspense fallback={null}><SnippetsModal
          open={showSnippets}
          locale={locale}
          filename={current.name}
          onClose={() => setShowSnippets(false)}
          onInsert={insertTextAtCursor}
        /></Suspense>}

        {showClipHistory && <Suspense fallback={null}><ClipboardHistoryModal
          open={showClipHistory}
          locale={locale}
          items={clipHistory.items}
          onInsert={insertTextAtCursor}
          onTogglePin={clipHistory.togglePin}
          onRemove={clipHistory.remove}
          onClearUnpinned={clipHistory.clearUnpinned}
          onClose={() => setShowClipHistory(false)}
        /></Suspense>}

        {showLogFilter && <Suspense fallback={null}><LogFilterModal
          open={showLogFilter}
          locale={locale}
          content={current.content}
          docName={current.name}
          onJumpLine={(line) => setGotoLine({ line, seq: Date.now() })}
          onExportTab={(title, text) => {
            const nt: Tab = {
              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: title,
              content: text,
              dirty: true,
              language: 'Log',
              encoding: 'UTF-8',
              lineEnding: 'LF',
            }
            setTabs((prev) => [...prev, nt])
            setActive(nt.id)
          }}
          onNotify={notify}
          onClose={() => setShowLogFilter(false)}
        /></Suspense>}

        {showDataTree && <Suspense fallback={null}><DataTreeModal
          open={showDataTree}
          locale={locale}
          content={current.content}
          language={current.language}
          onJumpLine={(line) => setGotoLine({ line, seq: Date.now() })}
          onExportTab={(title, text) => {
            const nt: Tab = {
              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: title,
              content: text,
              dirty: true,
              language: 'Plain Text',
              encoding: 'UTF-8',
              lineEnding: 'LF',
            }
            setTabs((prev) => [...prev, nt])
            setActive(nt.id)
          }}
          onNotify={notify}
          onClose={() => setShowDataTree(false)}
        /></Suspense>}

        {showColumnEdit && <Suspense fallback={null}><ColumnEditModal
          open={showColumnEdit}
          locale={locale}
          sampleText={cursor.selected > 0 && cursor.selTo > cursor.selFrom ? current.content.slice(cursor.selFrom, cursor.selTo) : current.content}
          hasSelection={cursor.selected > 0 && cursor.selTo > cursor.selFrom}
          onApply={(nextText) => {
            if (cursor.selected > 0 && cursor.selTo > cursor.selFrom) {
              const updated = current.content.slice(0, cursor.selFrom) + nextText + current.content.slice(cursor.selTo)
              updateCurrent({ content: updated, dirty: true })
            } else {
              updateCurrent({ content: nextText, dirty: true })
            }
            notify(locale === 'zh' ? '已应用列编辑' : 'Applied column edit')
          }}
          onClose={() => setShowColumnEdit(false)}
        /></Suspense>}

        {showRegexLab && <Suspense fallback={null}><RegexLabModal
          open={showRegexLab}
          locale={locale}
          content={current.content}
          onJumpLine={(line) => setGotoLine({ line, seq: Date.now() })}
          onApplyReplace={(nextContent) => {
            updateCurrent({ content: nextContent, dirty: true })
            notify(locale === 'zh' ? '已应用正则替换' : 'Applied regex replace')
          }}
          onExportTab={(title, text) => {
            const nt: Tab = {
              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: title,
              content: text,
              dirty: true,
              language: 'Plain Text',
              encoding: 'UTF-8',
              lineEnding: 'LF',
            }
            setTabs((prev) => [...prev, nt])
            setActive(nt.id)
          }}
          onNotify={notify}
          onClose={() => setShowRegexLab(false)}
        /></Suspense>}

        {showCurlStudio && <Suspense fallback={null}><CurlStudioModal
          open={showCurlStudio}
          locale={locale}
          initialText={cursor.selected > 0 && cursor.selTo > cursor.selFrom ? current.content.slice(cursor.selFrom, cursor.selTo) : current.content}
          onExportTab={(title, text, language) => {
            const nt: Tab = {
              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: title,
              content: text,
              dirty: true,
              language,
              encoding: 'UTF-8',
              lineEnding: 'LF',
            }
            setTabs((prev) => [...prev, nt])
            setActive(nt.id)
          }}
          onNotify={notify}
          onClose={() => setShowCurlStudio(false)}
        /></Suspense>}

        {showDocHealth && <Suspense fallback={null}><DocHealthModal
          open={showDocHealth}
          locale={locale}
          content={current.content}
          onSanitize={(cleaned) => {
            updateCurrent({ content: cleaned, dirty: true })
            notify(locale === 'zh' ? '已清理文档中的隐藏字符与尾随空格' : 'Sanitized hidden chars and trailing spaces')
          }}
          onClose={() => setShowDocHealth(false)}
        /></Suspense>}

        {showThemeStudio && <Suspense fallback={null}><ThemeStudioModal
          open={showThemeStudio}
          locale={locale}
          config={customTheme}
          onChange={setCustomTheme}
          onNotify={notify}
          onClose={() => setShowThemeStudio(false)}
        /></Suspense>}

        {showUserScripts && <Suspense fallback={null}><UserScriptsModal
          open={showUserScripts}
          locale={locale}
          targetText={cursor.selected > 0 && cursor.selTo > cursor.selFrom ? current.content.slice(cursor.selFrom, cursor.selTo) : current.content}
          hasSelection={cursor.selected > 0 && cursor.selTo > cursor.selFrom}
          filename={current.name}
          language={current.language}
          onApplyOutput={(nextText) => {
            if (cursor.selected > 0 && cursor.selTo > cursor.selFrom) {
              updateCurrent({ content: current.content.slice(0, cursor.selFrom) + nextText + current.content.slice(cursor.selTo), dirty: true })
            } else {
              updateCurrent({ content: nextText, dirty: true })
            }
          }}
          onNotify={notify}
          onClose={() => setShowUserScripts(false)}
        /></Suspense>}

        {showCron && <Suspense fallback={null}><CronModal
          open={showCron}
          locale={locale}
          initialExpr={cursor.selectedText}
          onInsert={insertTextAtCursor}
          onNotify={notify}
          onClose={() => setShowCron(false)}
        /></Suspense>}

        {showExtTools && <Suspense fallback={null}><ExternalToolsModal
          open={showExtTools}
          locale={locale}
          filePath={current.path}
          workspaceDir={workspaceDir}
          fileName={current.name}
          onRunCommand={async (title, command, cwd) => {
            setScriptOutput({ title, running: true })
            try {
              const lang = navigator.platform.toLowerCase().includes('win') ? 'PowerShell' : 'Shell'
              const res = await runScript(lang, command, cwd)
              setScriptOutput({ title, running: false, res })
            } catch (err) {
              setScriptOutput({ title, running: false, error: err instanceof Error ? err.message : String(err) })
            }
          }}
          onClose={() => setShowExtTools(false)}
        /></Suspense>}

        {showRemoteSsh && <Suspense fallback={null}><RemoteSshModal
          open={showRemoteSsh}
          locale={locale}
          currentContent={current.content}
          onOpenRemoteTab={(target, port, remotePath, content) => {
            const fname = remotePath.split('/').pop() || 'remote.txt'
            const nt: Tab = {
              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: `[SSH] ${fname}`,
              content,
              dirty: false,
              language: detectLanguage(fname, content),
              encoding: 'UTF-8',
              lineEnding: 'LF',
            }
            setTabs((prev) => [...prev, nt])
            setActive(nt.id)
            notify(locale === 'zh' ? `已拉取远程文件 ${target}:${port}${remotePath}` : `Opened ${target}:${remotePath}`)
          }}
          onNotify={notify}
          onClose={() => setShowRemoteSsh(false)}
        /></Suspense>}

        {showColorStudio && <Suspense fallback={null}><ColorStudioModal
          open={showColorStudio}
          locale={locale}
          onInsert={insertTextAtCursor}
          onNotify={notify}
          onClose={() => setShowColorStudio(false)}
        /></Suspense>}

        {showBaseConv && <Suspense fallback={null}><BaseConverterModal
          open={showBaseConv}
          locale={locale}
          initialText={cursor.selectedText}
          onNotify={notify}
          onClose={() => setShowBaseConv(false)}
        /></Suspense>}

        {showAiModal && <Suspense fallback={null}><AiAssistantModal
          open={showAiModal}
          locale={locale}
          targetText={cursor.selected > 0 && cursor.selTo > cursor.selFrom ? current.content.slice(cursor.selFrom, cursor.selTo) : current.content}
          hasSelection={cursor.selected > 0 && cursor.selTo > cursor.selFrom}
          language={current.language}
          onApplyText={(nextText) => {
            if (cursor.selected > 0 && cursor.selTo > cursor.selFrom) {
              updateCurrent({ content: current.content.slice(0, cursor.selFrom) + nextText + current.content.slice(cursor.selTo), dirty: true })
            } else {
              updateCurrent({ content: nextText, dirty: true })
            }
            notify(locale === 'zh' ? '已应用 AI 回复' : 'Applied AI response')
          }}
          onExportTab={(title, text) => {
            const nt: Tab = {
              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: title,
              content: text,
              dirty: true,
              language: 'Markdown',
              encoding: 'UTF-8',
              lineEnding: 'LF',
            }
            setTabs((prev) => [...prev, nt])
            setActive(nt.id)
          }}
          onNotify={notify}
          onClose={() => setShowAiModal(false)}
        /></Suspense>}

        {showGitHistory && <Suspense fallback={null}><GitHistoryModal
          open={showGitHistory}
          locale={locale}
          filePath={current.path}
          fileName={current.name}
          onDiffCommit={(title, commitContent) =>
            setDiffState({
              leftTitle: current.name,
              rightTitle: title,
              leftText: current.content,
              rightText: commitContent,
            })
          }
          onOpenCommitTab={(title, commitContent) => {
            const nt: Tab = {
              id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: title,
              content: commitContent,
              dirty: false,
              language: current.language,
              encoding: 'UTF-8',
              lineEnding: 'LF',
            }
            setTabs((prev) => [...prev, nt])
            setActive(nt.id)
          }}
          onClose={() => setShowGitHistory(false)}
        /></Suspense>}

        {showVault && <Suspense fallback={null}><VaultModal
          open={showVault}
          locale={locale}
          content={current.content}
          onApply={(nextText) => updateCurrent({ content: nextText, dirty: true })}
          onNotify={notify}
          onClose={() => setShowVault(false)}
        /></Suspense>}

        <SessionsModal
          open={showSessions}
          locale={locale}
          currentTabCount={tabs.length}
          sessions={sessions}
          onSaveSession={(name) => {
            const snap: WorkspaceSession = {
              id: `sess-${Date.now()}`,
              name,
              savedAt: Date.now(),
              tabs: tabs.map((tb) => ({
                name: tb.name,
                path: tb.path,
                content: tb.path ? undefined : tb.content,
                language: tb.language,
                encoding: tb.encoding,
                lineEnding: tb.lineEnding,
              })),
            }
            const next = [snap, ...sessions]
            setSessions(next)
            persistSessions(next)
            notify(locale === 'zh' ? `已保存工作区快照「${name}」` : `Saved session "${name}"`)
          }}
          onRestoreSession={async (sess) => {
            const restored: Tab[] = []
            for (const st of sess.tabs) {
              if (st.path) {
                try {
                  const opened = await openFileByPath(st.path)
                  restored.push({
                    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    name: opened.name,
                    path: opened.path,
                    content: opened.content,
                    dirty: false,
                    language: detectLanguage(opened.name, opened.content),
                    encoding: opened.encoding,
                    lineEnding: opened.lineEnding as 'LF' | 'CRLF' | 'CR',
                    mtime: opened.mtime,
                    chunked: opened.chunked,
                    totalBytes: opened.totalBytes,
                  })
                } catch {
                  // skip missing files
                }
              } else {
                restored.push({
                  id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  name: st.name,
                  content: st.content ?? '',
                  dirty: Boolean(st.content),
                  language: st.language,
                  encoding: st.encoding,
                  lineEnding: st.lineEnding,
                })
              }
            }
            if (restored.length > 0) {
              setTabs(restored)
              setActive(restored[0].id)
              notify(locale === 'zh' ? `已切换到工作区「${sess.name}」` : `Restored session "${sess.name}"`)
            }
          }}
          onDeleteSession={(id) => {
            const next = sessions.filter((s) => s.id !== id)
            setSessions(next)
            persistSessions(next)
          }}
          onClose={() => setShowSessions(false)}
        />

        {replacePreview && (
          <div className="modal-backdrop" onMouseDown={() => setReplacePreview(null)}>
            <div className="modal-card glass-float clip-modal" onMouseDown={(e) => e.stopPropagation()}>
              <div className="modal-title">
                {locale === 'zh' ? '确认批量替换文件' : 'Confirm Batch Replace in Files'}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {locale === 'zh'
                  ? `即将在 ${replacePreview.files.length} 个文件中替换共 ${replacePreview.totalHits} 处匹配（直接写入磁盘，请确认）：`
                  : `About to replace ${replacePreview.totalHits} match(es) across ${replacePreview.files.length} file(s) on disk:`}
              </div>
              <div className="clip-list" style={{ maxHeight: '38vh' }}>
                {replacePreview.files.map((f) => (
                  <div key={f.path} className="clip-item" style={{ cursor: 'default', padding: '6px 10px' }}>
                    <div className="clip-item-body">
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{f.name}</div>
                      <div className="clip-meta">{f.path}</div>
                    </div>
                    <span className="clip-count-pill">{f.count}</span>
                  </div>
                ))}
              </div>
              <div className="modal-actions">
                <button type="button" className="lg-act-btn" onClick={() => setReplacePreview(null)}>
                  {t.cancel}
                </button>
                <button type="button" className="lg-act-btn primary" onClick={() => void executeReplaceInFiles()}>
                  {locale === 'zh' ? '确认批量替换' : 'Confirm Replace'}
                </button>
              </div>
            </div>
          </div>
        )}

        <QuickOpenModal
          open={quickMode !== null}
          mode={quickMode ?? 'files'}
          items={quickItems}
          locale={locale}
          onClose={() => setQuickMode(null)}
        />

        {showShortcuts && <Suspense fallback={null}><ShortcutsModal
          open={showShortcuts}
          locale={locale}
          mac={mac}
          onClose={() => setShowShortcuts(false)}
        /></Suspense>}

        <SettingsModal
          open={showSettings}
          locale={locale}
          theme={theme}
          fontSize={fontSize}
          fontFamily={fontFamily}
          lineHeight={lineHeight}
          tabSize={tabSize}
          useTabs={useTabs}
          wordWrap={wordWrap}
          showWhitespace={showWhitespace}
          autoSave={autoSave}
          showMinimap={showMinimap}
          keymapPreset={keymapPreset}
          onThemeChange={setTheme}
          onLocaleChange={setLocale}
          onFontSizeChange={setFontSize}
          onFontFamilyChange={setFontFamily}
          onLineHeightChange={setLineHeight}
          onIndentChange={(sz, tabsMode) => { setTabSize(sz); setUseTabs(tabsMode) }}
          onWordWrapChange={setWordWrap}
          onShowWhitespaceChange={setShowWhitespace}
          onAutoSaveChange={setAutoSave}
          onShowMinimapChange={setShowMinimap}
          onKeymapPresetChange={setKeymapPreset}
          onClose={() => setShowSettings(false)}
        />

        {showStats && docStats && (
          <div className="modal-backdrop" onMouseDown={() => setShowStats(false)}>
            <div className="modal-card stats-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
              <div className="settings-head">
                <div className="modal-title">{t.docStats}</div>
                <button className="mini-btn" onClick={() => setShowStats(false)}><X size={14} /></button>
              </div>
              <div className="stats-grid">
                <div><span>{t.statLines}</span><b>{docStats.lines.toLocaleString()}</b></div>
                <div><span>{t.statNonEmpty}</span><b>{docStats.nonEmpty.toLocaleString()}</b></div>
                <div><span>{t.statWords}</span><b>{docStats.words.toLocaleString()}</b></div>
                <div><span>{t.statCjk}</span><b>{docStats.cjk.toLocaleString()}</b></div>
                <div><span>{t.statChars}</span><b>{docStats.chars.toLocaleString()}</b></div>
                <div><span>{t.statNoSpace}</span><b>{docStats.noSpace.toLocaleString()}</b></div>
                <div><span>{t.statBytes}</span><b>{docStats.sizeLabel}</b></div>
                <div><span>{t.encodingTitle}</span><b>{current.encoding} · {current.lineEnding}</b></div>
              </div>
              {docHashes && (
                <div className="hash-list">
                  <button
                    className="hash-row"
                    title={docHashes.sha256}
                    onClick={async () => {
                      await navigator.clipboard.writeText(docHashes.sha256)
                      notify(t.copiedHash)
                    }}
                  >
                    <span>SHA-256</span>
                    <code>{docHashes.sha256}</code>
                  </button>
                  <button
                    className="hash-row"
                    title={docHashes.sha1}
                    onClick={async () => {
                      await navigator.clipboard.writeText(docHashes.sha1)
                      notify(t.copiedHash)
                    }}
                  >
                    <span>SHA-1</span>
                    <code>{docHashes.sha1}</code>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {toast && (
          <div className="glass-toast glass-float">
            <span className="toast-dot" />
            <span>{toast}</span>
          </div>
        )}

        <CommandPalette
          open={showPalette}
          commands={paletteCommands}
          locale={locale}
          onClose={() => setShowPalette(false)}
        />

        <FindDialog
          open={showFind}
          activeTab={findTab}
          onTabChange={setFindTab}
          onClose={() => { setShowFind(false); focusEditor() }}
          locale={locale}
          findText={findText}
          onFindTextChange={setFindText}
          replaceText={replaceText}
          onReplaceTextChange={setReplaceText}
          findHistory={findHistory}
          replaceHistory={replaceHistory}
          matchCase={matchCase}
          onMatchCaseChange={setMatchCase}
          wholeWord={wholeWord}
          onWholeWordChange={setWholeWord}
          wrapAround={wrapAround}
          onWrapAroundChange={setWrapAround}
          backward={backward}
          onBackwardChange={setBackward}
          inSelection={inSelection}
          onInSelectionChange={setInSelection}
          searchMode={searchMode}
          onSearchModeChange={setSearchMode}
          dotAll={dotAll}
          onDotAllChange={setDotAll}
          dirPath={dirPath}
          onDirPathChange={setDirPath}
          dirFilters={dirFilters}
          onDirFiltersChange={setDirFilters}
          includeSubdirs={includeSubdirs}
          onIncludeSubdirsChange={setIncludeSubdirs}
          onPickFolder={() => void handlePickDir()}
          onFindNext={() => jumpToMatch(1)}
          onFindPrev={() => jumpToMatch(-1)}
          onCount={handleCountMatches}
          onFindAllCurrent={handleFindAllCurrent}
          onFindAllOpenTabs={handleFindAllOpenTabs}
          onReplaceOne={replaceCurrent}
          onReplaceAllCurrent={replaceAll}
          onReplaceAllOpenTabs={replaceAllOpenTabs}
          onFindInFiles={() => void handleFindInFiles()}
          onReplaceInFiles={() => void handleReplaceInFiles()}
          onMarkAll={handleMarkAll}
          onClearMarks={handleClearMarks}
          onCopyMarked={() => void handleCopyMarked()}
          statusText={findStatus}
          searchingDir={searchingDir}
          matchCount={matches.length}
          currentMatch={matches.length > 0 ? (matchIdx % matches.length) + 1 : 0}
          findInputRef={findInputRef}
          replaceInputRef={replaceInputRef}
        />

        {showGoto && (
          <div className="modal-backdrop" onMouseDown={() => setShowGoto(false)}>
            <div className="modal-card lg-compact-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
              <div className="settings-head">
                <div className="modal-title">{t.gotoLine}</div>
                <button type="button" className="mini-btn" onClick={() => setShowGoto(false)}><X size={14} /></button>
              </div>
              <div className="lg-goto-row">
                <div className="lg-input-shell" style={{ flex: 1 }}>
                  <input
                    ref={gotoInputRef}
                    type="number"
                    min={1}
                    max={lineCount}
                    placeholder={t.gotoPrompt(lineCount)}
                    value={gotoInput}
                    onChange={(e) => setGotoInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitGotoLine()
                      else if (e.key === 'Escape') setShowGoto(false)
                    }}
                  />
                </div>
                <button type="button" className="lg-act-btn primary" onClick={submitGotoLine}>
                  {t.jump}
                </button>
              </div>
            </div>
          </div>
        )}

        {pendingCloseTab && (
          <div className="modal-backdrop" onMouseDown={() => setPendingCloseId(null)}>
            <div className="modal-card lg-compact-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
              <div className="settings-head">
                <div className="modal-title">{t.unsavedTitle}</div>
                <button type="button" className="mini-btn" onClick={() => setPendingCloseId(null)}><X size={14} /></button>
              </div>
              <p className="modal-desc">{t.unsavedPrompt(pendingCloseTab.name)}</p>
              <div className="modal-actions">
                <button type="button" className="lg-act-btn" onClick={() => setPendingCloseId(null)}>
                  {t.cancel}
                </button>
                <button type="button" className="lg-act-btn danger" onClick={() => forceCloseTab(pendingCloseTab.id)}>
                  {t.dontSave}
                </button>
                <button
                  type="button"
                  className="lg-act-btn primary"
                  onClick={async () => {
                    const ok = await saveTabById(pendingCloseTab)
                    if (ok) forceCloseTab(pendingCloseTab.id)
                  }}
                >
                  {t.save}
                </button>
              </div>
            </div>
          </div>
        )}

        <UpdateModal
          open={showUpdateModal}
          appVersion={APP_VERSION}
          updateInfo={updateInfo}
          updating={updating}
          progress={updateProgress}
          labels={{
            title: t.updateModalTitle,
            current: t.updateCurrent,
            latest: t.updateLatest,
            installing: t.updateInstalling,
            downloading: t.updateDownloading,
            openBrowser: locale === 'zh' ? '浏览器下载' : 'Download in Browser',
            cancel: t.cancel,
            updateNow: t.updateNow,
            updating: t.updating,
          }}
          onClose={() => setShowUpdateModal(false)}
          onOpenBrowser={() => {
            if (updateInfo?.url) void openExternalUrl(updateInfo.url)
          }}
          onStartUpdate={() => void handleInstallUpdate()}
        />

        {ctxMenu && (
          <div
            className="ctx-menu glass-float"
            style={{ left: ctxMenu.x, top: ctxMenu.y }}
          >
            <button onClick={() => { setCtxMenu(null); document.execCommand('cut') }}>
              <span>{t.ctxCut}</span><kbd>{mac ? '⌘X' : 'Ctrl+X'}</kbd>
            </button>
            <button onClick={() => { setCtxMenu(null); document.execCommand('copy') }}>
              <span>{t.ctxCopy}</span><kbd>{mac ? '⌘C' : 'Ctrl+C'}</kbd>
            </button>
            <button onClick={() => void copyAsMarkdownBlock()}>
              <span>{t.copyAsMd}</span>
            </button>

            <button
              onClick={async () => {
                setCtxMenu(null)
                try {
                  const text = await navigator.clipboard.readText()
                  if (text) {
                    const next =
                      current.content.slice(0, cursor.selFrom) + text + current.content.slice(cursor.selTo)
                    updateCurrent({ content: next, dirty: true })
                  }
                } catch {}
              }}
            >
              <span>{t.ctxPaste}</span><kbd>{mac ? '⌘V' : 'Ctrl+V'}</kbd>
            </button>
            <button onClick={() => { setCtxMenu(null); document.execCommand('selectAll') }}>
              <span>{t.ctxSelectAll}</span><kbd>{mac ? '⌘A' : 'Ctrl+A'}</kbd>
            </button>
            <div className="pop-sep" />
            {cursor.selectedText && (
              <button
                onClick={() => {
                  setCtxMenu(null)
                  setFindText(cursor.selectedText)
                  setFindTab('find')
                  setShowFind(true)
                }}
              >
                <span>{t.ctxFindSel}</span>
              </button>
            )}
            <button onClick={() => { setCtxMenu(null); toggleBookmarkAtLine(cursor.line) }}>
              <span>{t.toggleBookmark}</span><kbd>{mac ? '⌘F2' : 'Ctrl+F2'}</kbd>
            </button>
            <div className="pop-sep" />
            <button onClick={() => { setCtxMenu(null); runTool('formatJson') }}><span>{t.formatJson}</span></button>
            <button onClick={() => { setCtxMenu(null); runTool('formatPyDict') }}><span>{t.formatPyDict}</span></button>
            <button onClick={() => { setCtxMenu(null); runTool('upper') }}><span>{t.upper}</span></button>
            <button onClick={() => { setCtxMenu(null); runTool('lower') }}><span>{t.lower}</span></button>
          </div>
        )}


        {current.chunked && current.path && !showHex ? (
          <ChunkViewer
            title={current.name}
            path={current.path}
            totalBytes={current.totalBytes ?? current.content.length}
            initialContent={current.content}
            locale={locale}
          />
        ) : showHex ? (
          <HexView
            title={current.name}
            path={current.path}
            content={current.content}
            locale={locale}
            onClose={() => setShowHex(false)}
          />
        ) : diffState ? (
          <Suspense fallback={null}><DiffView
            leftTitle={diffState.leftTitle}
            rightTitle={diffState.rightTitle}
            leftText={diffState.leftText}
            rightText={diffState.rightText}
            locale={locale}
            onApplyRight={(merged) => {
              updateCurrent({ content: merged, dirty: true })
              notify(locale === 'zh' ? '已将右侧对比版本应用到当前文档' : 'Applied right version to current document')
            }}
            onClose={() => setDiffState(null)}
          /></Suspense>
        ) : isCsv && csvMode === 'table' ? (
          <Suspense fallback={null}><CsvTableView
            content={current.content}
            fileName={current.name}
            locale={locale}
            onUpdateContent={(nextContent) => updateCurrent({ content: nextContent, dirty: true })}
            onExportTab={(title, text, language) => {
              const nt: Tab = {
                id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: title,
                content: text,
                dirty: true,
                language,
                encoding: 'UTF-8',
                lineEnding: 'LF',
              }
              setTabs((prev) => [...prev, nt])
              setActive(nt.id)
            }}
            onNotify={notify}
          /></Suspense>
        ) : (
          <>
        {showEditorPane && (
          <CodeEditor
            tabId={current.id}
            value={current.content}
            language={current.language}
            dark={dark}
            wordWrap={wordWrap}
            fontSize={fontSize}
            fontFamily={fontFamily}
            lineHeight={lineHeight}
            tabSize={tabSize}
            useTabs={useTabs}
            showWhitespace={showWhitespace}
            readOnly={Boolean(current.readOnly)}
            showMinimap={showMinimap}
            errorLine={syntaxIssue?.line ?? null}
            keymapPreset={keymapPreset}
            gotoLine={gotoLine}
            selectionRange={selectionRange}
            searchHighlights={searchHighlights}
            markHighlights={markedRanges[current.id] ?? null}
            bookmarks={currentBookmarks}
            scrollToBottomSeq={scrollToBottomSeq}
            foldAction={foldAction}
            onScrollRatio={mdMode === 'split' ? handleEditorScrollRatio : undefined}
            onChange={handleEditorChange}
            onCursorChange={setCursor}
          />
        )}
        {showPreviewPane && mdReadingMeta && (
          <MarkdownPreview
            content={current.content}
            previewHtml={previewHtml}
            filePath={current.path}
            fullMode={mdMode === 'preview'}
            locale={locale}
            readingMetaText={t.mdReadingMeta(mdReadingMeta.words, mdReadingMeta.minutes)}
            copiedCodeText={t.copiedCodeBlock}
            previewRef={mdPreviewRef}
            onNotify={notify}
            onExportHtml={() => void handleExportHtml()}
            onToggleTaskCheckbox={(idx) => updateCurrent({ content: toggleMarkdownCheckboxAt(current.content, idx), dirty: true })}
          />
        )}
        {splitTab && !showPreviewPane && (
          <section className="split-pane">
            <div className="split-pane-head">
              <button
                type="button"
                className="mini-action"
                onClick={() => setSplitDir((d) => (d === 'vertical' ? 'horizontal' : 'vertical'))}
              >
                {splitDir === 'vertical' ? (locale === 'zh' ? '切换上下分屏' : 'Split Horizontal') : (locale === 'zh' ? '切换左右分屏' : 'Split Vertical')}
              </button>
              <select
                className="split-select"
                value={splitTab.id}
                onChange={(e) => setSplitTabId(e.target.value)}
              >
                {tabs.map((tb) => (
                  <option key={tb.id} value={tb.id}>
                    {tb.name}{tb.dirty ? ' •' : ''}
                  </option>
                ))}
              </select>
              <button className="mini-btn" title={t.closeSplit} onClick={() => setSplitTabId(null)}>
                <X size={13} />
              </button>
            </div>
            <CodeEditor
              tabId={splitTab.id}
              value={splitTab.content}
              language={splitTab.language}
              dark={dark}
              wordWrap={wordWrap}
              fontSize={fontSize}
              fontFamily={fontFamily}
              lineHeight={lineHeight}
              tabSize={tabSize}
              useTabs={useTabs}
              showWhitespace={showWhitespace}
              readOnly={Boolean(splitTab.readOnly)}
              gotoLine={null}
              selectionRange={null}
              searchHighlights={null}
              markHighlights={markedRanges[splitTab.id] ?? null}
              bookmarks={bookmarksMap[splitTab.id] ?? []}
              scrollToBottomSeq={0}
              onChange={(nextVal) => {
                if (splitTab.languageManual) {
                  updateTabById(splitTab.id, { content: nextVal, dirty: true })
                } else {
                  updateTabById(splitTab.id, {
                    content: nextVal,
                    dirty: true,
                    language: detectLanguage(splitTab.name, nextVal),
                  })
                }
              }}
              onCursorChange={() => {}}
            />
          </section>
        )}
          </>
        )}
      </main>
      </div>

      <OutputDock
        locale={locale}
        scriptOutput={scriptOutput}
        onCloseScript={() => setScriptOutput(null)}
        onCopyScriptOutput={async () => {
          const out = [scriptOutput?.res?.stdout, scriptOutput?.res?.stderr].filter(Boolean).join('\n')
          await navigator.clipboard.writeText(out)
          notify(locale === 'zh' ? '已复制运行输出' : 'Copied output')
        }}
        searchResults={searchResults}
        resultsHeight={resultsHeight}
        resultsLimit={resultsLimit}
        onResizeResults={setResultsHeight}
        onLoadMoreResults={() => setResultsLimit((v) => v + 300)}
        onCopySearchResults={async () => {
          if (!searchResults) return
          const text = searchResults.items.map((it) => `${it.name}:${it.line}: ${it.lineText}`).join('\n')
          await navigator.clipboard.writeText(text)
          notify(t.copiedResults(searchResults.items.length))
        }}
        onCloseSearchResults={() => setSearchResults(null)}
        onJumpResult={async (item) => {
          if (item.tabId) {
            setActive(item.tabId)
          } else if (item.path) {
            const existing = tabs.find((tb) => tb.path === item.path)
            if (existing) {
              setActive(existing.id)
            } else {
              try {
                const opened = await openFileByPath(item.path)
                openOpenedFile(opened)
              } catch {
                return
              }
            }
          }
          setTimeout(() => {
            setSelectionRange({ from: item.from, to: item.to })
          }, 30)
        }}
        labels={{
          copyResults: t.copyResults,
          close: t.close,
          noMatches: t.noMatches,
        }}
      />

      {zenMode && (
        <button className="zen-exit glass-float" onClick={() => setZenMode(false)}>
          {t.exitZen}
        </button>
      )}

      {/* Ultra-slim Status Bar */}
      {!zenMode && (
        <StatusBar
          current={current}
          locale={locale}
          t={t}
          mac={mac}
          toast={toast}
          gitInfo={gitInfo}
          syntaxIssue={syntaxIssue}
          selectionMath={selectionMath}
          autoSave={autoSave}
          tailing={tailing}
          fontSize={fontSize}
          updateTag={updateInfo?.tag ?? null}
          updating={updating}
          cursor={cursor}
          lineCount={lineCount}
          tabSize={tabSize}
          useTabs={useTabs}
          showLangMenu={showLangMenu}
          showIndentMenu={showIndentMenu}
          showEncMenu={showEncMenu}
          encActionMode={encActionMode}
          langMenuRef={langMenuRef}
          indentMenuRef={indentMenuRef}
          encMenuRef={encMenuRef}
          displayLang={displayLang}
          onCopyPath={() => {
            if (!current.path) return
            void navigator.clipboard.writeText(current.path).then(() => notify(t.copiedPath))
          }}
          onDiffWithGitHead={() => void handleDiffWithGitHead()}
          onJumpErrorLine={(ln) => setGotoLine({ line: ln, seq: Date.now() })}
          onCopyMathSum={(sum) => {
            void navigator.clipboard.writeText(String(sum)).then(() =>
              notify(locale === 'zh' ? `已复制总和：${sum}` : `Copied sum: ${sum}`)
            )
          }}
          onToggleReadOnly={() => toggleReadOnlyTab()}
          onOpenSettings={() => setShowSettings(true)}
          onStopTail={() => setTailing(false)}
          onResetZoom={() => setFontSize(14)}
          onOpenUpdateModal={() => setShowUpdateModal(true)}
          onOpenGotoLine={() => {
            setShowGoto(true)
            setGotoInput(String(cursor.line))
            setTimeout(() => gotoInputRef.current?.select(), 0)
          }}
          onOpenStats={() => setShowStats(true)}
          onToggleLangMenu={() => {
            setShowEncMenu(false)
            setShowIndentMenu(false)
            setShowLangMenu((v) => !v)
          }}
          onSelectLang={(lang) => {
            updateCurrent({ language: lang, languageManual: true })
            setShowLangMenu(false)
          }}
          onToggleIndentMenu={() => {
            setShowLangMenu(false)
            setShowEncMenu(false)
            setShowIndentMenu((v) => !v)
          }}
          onSetIndent={(tabsMode, size) => {
            setUseTabs(tabsMode)
            setTabSize(size)
            setShowIndentMenu(false)
          }}
          onDetectIndent={() => {
            setShowIndentMenu(false)
            handleDetectIndent()
          }}
          onTabsToSpaces={convertTabsToSpaces}
          onSpacesToTabs={convertSpacesToTabs}
          onToggleEncMenu={() => {
            setShowLangMenu(false)
            setShowIndentMenu(false)
            setEncActionMode(current.path ? 'reopen' : 'convert')
            setShowEncMenu((v) => !v)
          }}
          onSetEncActionMode={setEncActionMode}
          onSelectEncoding={(enc) => void handleSelectEncoding(enc)}
          onToggleLineEnding={toggleLineEnding}
        />
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
