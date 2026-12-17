import { useMemo } from 'react'
import { ArrowUpCircle, Check, ChevronUp, GitBranch, Lock } from 'lucide-react'
import type { CursorInfo } from './CodeEditor'
import { SUPPORTED_LANGUAGES } from '../lib/detectLanguage'
import type { I18N, Locale } from '../lib/i18n'
import { countExactOccurrences, type NumericStats } from '../lib/devTools'
import type { GitStatusInfo } from '../lib/tauri'
import type { SyntaxIssue } from '../lib/validateSyntax'
import { SUPPORTED_ENCODINGS, type Tab } from '../types/editor'

interface StatusBarProps {
  current: Tab
  locale: Locale
  t: (typeof I18N)[Locale]
  mac: boolean
  toast: string
  gitInfo: GitStatusInfo | null
  syntaxIssue: SyntaxIssue | null
  selectionMath: NumericStats | null
  autoSave: boolean
  tailing: boolean
  fontSize: number
  updateTag: string | null
  updating: boolean
  cursor: CursorInfo
  lineCount: number
  tabSize: number
  useTabs: boolean
  showLangMenu: boolean
  showIndentMenu: boolean
  showEncMenu: boolean
  encActionMode: 'reopen' | 'convert'
  langMenuRef: React.RefObject<HTMLDivElement | null>
  indentMenuRef: React.RefObject<HTMLDivElement | null>
  encMenuRef: React.RefObject<HTMLDivElement | null>
  displayLang: (lang: string) => string
  onCopyPath: () => void
  onDiffWithGitHead: () => void
  onJumpErrorLine: (line: number) => void
  onCopyMathSum: (sum: number) => void
  onToggleReadOnly: () => void
  onOpenSettings: () => void
  onStopTail: () => void
  onResetZoom: () => void
  onOpenUpdateModal: () => void
  onOpenGotoLine: () => void
  onOpenStats: () => void
  onToggleLangMenu: () => void
  onSelectLang: (lang: string) => void
  onToggleIndentMenu: () => void
  onSetIndent: (useTabs: boolean, tabSize: number) => void
  onDetectIndent: () => void
  onTabsToSpaces: () => void
  onSpacesToTabs: () => void
  onToggleEncMenu: () => void
  onSetEncActionMode: (mode: 'reopen' | 'convert') => void
  onSelectEncoding: (enc: string) => void
  onToggleLineEnding: () => void
}

export function StatusBar(p: StatusBarProps) {
  const { current, locale, t, mac } = p
  const selMatches = useMemo(() => countExactOccurrences(current.content, p.cursor.selectedText), [current.content, p.cursor.selectedText])
  return (
    <footer className="statusbar">
      <span
        className="status-path"
        title={current.path ? `${current.path} (${t.dblClickCopyPath})` : current.name}
        onDoubleClick={p.onCopyPath}
      >
        {p.toast || current.path || t.ready}
      </span>
      <div className="status-meta">
        {p.gitInfo?.isRepo && p.gitInfo.branch && (
          <button
            className="status-tag git-branch-tag"
            title={t.diffWithGitHead}
            onClick={p.onDiffWithGitHead}
          >
            <GitBranch size={10} /> {p.gitInfo.branch}
          </button>
        )}
        {p.syntaxIssue && (
          <button
            className="status-tag err-tag"
            title={p.syntaxIssue.message}
            onClick={() => p.onJumpErrorLine(p.syntaxIssue!.line)}
          >
            ⚠ L{p.syntaxIssue.line}: {p.syntaxIssue.message.slice(0, 38)}
          </button>
        )}
        {selMatches >= 2 && (
          <span
            className="status-tag"
            title={locale === 'zh' ? '当前选中文本在全文中的出现次数' : 'Occurrences of selection in document'}
          >
            {locale === 'zh' ? `命中 ${selMatches} 处` : `${selMatches} matches`}
          </span>
        )}
        {p.selectionMath && (
          <button
            className="status-tag math-tag"
            title={
              locale === 'zh'
                ? `选中 ${p.selectionMath.count} 个数字 · 均值 ${p.selectionMath.avg}（点击复制总和）`
                : `${p.selectionMath.count} numbers · avg ${p.selectionMath.avg} (click to copy sum)`
            }
            onClick={() => p.onCopyMathSum(p.selectionMath!.sum)}
          >
            ∑ {p.selectionMath.sum.toLocaleString()} ({p.selectionMath.count})
          </button>
        )}
        {current.largeFile && <span className="status-tag">{t.turboMode}</span>}
        {current.readOnly && (
          <button className="status-tag ro-tag" title={t.toggleReadOnly} onClick={p.onToggleReadOnly}>
            <Lock size={10} /> {t.readOnlyBadge}
          </button>
        )}
        {p.autoSave && (
          <button
            className="status-tag autosave-tag"
            title={locale === 'zh' ? '自动保存已开启（点击打开设置）' : 'Auto-Save enabled (click for Preferences)'}
            onClick={p.onOpenSettings}
          >
            {locale === 'zh' ? '自动保存' : 'AutoSave'}
          </button>
        )}
        {p.tailing && (
          <button className="status-tag tail-on" onClick={p.onStopTail}>
            Tail
          </button>
        )}
        {p.fontSize !== 14 && (
          <button
            className="status-btn zoom-pill"
            title={`${t.zoomReset} (${mac ? '⌘0' : 'Ctrl+0'})`}
            onClick={p.onResetZoom}
          >
            {Math.round((p.fontSize / 14) * 100)}%
          </button>
        )}
        {p.updateTag && (
          <button
            className="update-pill"
            disabled={p.updating}
            title={t.updateAvailable(p.updateTag)}
            onClick={p.onOpenUpdateModal}
          >
            <ArrowUpCircle size={12} />
            <span>{p.updating ? t.updating : t.updateTo(p.updateTag)}</span>
          </button>
        )}
        <button
          className="status-btn"
          title={`${t.gotoLine} (${mac ? '⌘G' : 'Ctrl+G'})`}
          onClick={p.onOpenGotoLine}
        >
          {t.lnCol(p.cursor.line, p.cursor.col, p.cursor.selected)}
        </button>
        <button className="status-btn" title={t.docStats} onClick={p.onOpenStats}>
          {t.lines(p.lineCount)} · {t.chars(current.content.length)}
        </button>

        <div className="lang-wrap" ref={p.langMenuRef}>
          <button className="status-btn lang-trigger" title={t.selectLang} onClick={p.onToggleLangMenu}>
            {!current.languageManual && <span className="auto-dot" title={t.autoDetected} />}
            <span>{p.displayLang(current.language)}</span>
            <ChevronUp size={11} />
          </button>
          {p.showLangMenu && (
            <div className="lang-popover glass-float">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  className={lang === current.language ? 'selected' : ''}
                  onClick={() => p.onSelectLang(lang)}
                >
                  <span>{p.displayLang(lang)}</span>
                  {lang === current.language && <Check size={12} />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lang-wrap" ref={p.indentMenuRef}>
          <button className="status-btn lang-trigger" onClick={p.onToggleIndentMenu}>
            <span>{p.useTabs ? t.indentTabs(p.tabSize) : t.indentSpaces(p.tabSize)}</span>
            <ChevronUp size={11} />
          </button>
          {p.showIndentMenu && (
            <div className="lang-popover glass-float">
              <button className={!p.useTabs && p.tabSize === 2 ? 'selected' : ''} onClick={() => p.onSetIndent(false, 2)}>
                <span>{t.indentSpaces(2)}</span>
                {!p.useTabs && p.tabSize === 2 && <Check size={12} />}
              </button>
              <button className={!p.useTabs && p.tabSize === 4 ? 'selected' : ''} onClick={() => p.onSetIndent(false, 4)}>
                <span>{t.indentSpaces(4)}</span>
                {!p.useTabs && p.tabSize === 4 && <Check size={12} />}
              </button>
              <button className={p.useTabs ? 'selected' : ''} onClick={() => p.onSetIndent(true, 4)}>
                <span>{t.indentTabs(4)}</span>
                {p.useTabs && <Check size={12} />}
              </button>
              <div className="pop-sep" />
              <button onClick={p.onDetectIndent}><span>{t.detectIndent}</span></button>
              <button onClick={p.onTabsToSpaces}><span>{t.tabsToSpaces}</span></button>
              <button onClick={p.onSpacesToTabs}><span>{t.spacesToTabs}</span></button>
            </div>
          )}
        </div>

        <div className="lang-wrap" ref={p.encMenuRef}>
          <button className="status-btn lang-trigger" title={t.encodingTitle} onClick={p.onToggleEncMenu}>
            <span>{current.encoding}</span>
            <ChevronUp size={11} />
          </button>
          {p.showEncMenu && (
            <div className="lang-popover enc-popover glass-float">
              {current.path && (
                <div className="enc-mode-tabs">
                  <button
                    className={p.encActionMode === 'reopen' ? 'active' : ''}
                    onClick={() => p.onSetEncActionMode('reopen')}
                  >
                    {t.reopenWithEnc}
                  </button>
                  <button
                    className={p.encActionMode === 'convert' ? 'active' : ''}
                    onClick={() => p.onSetEncActionMode('convert')}
                  >
                    {t.convertToEnc}
                  </button>
                </div>
              )}
              {SUPPORTED_ENCODINGS.map((enc) => (
                <button
                  key={enc}
                  className={enc === current.encoding ? 'selected' : ''}
                  onClick={() => p.onSelectEncoding(enc)}
                >
                  <span>{enc}</span>
                  {enc === current.encoding && <Check size={12} />}
                </button>
              ))}
            </div>
          )}
        </div>

        <button className="status-btn" title={t.switchEol} onClick={p.onToggleLineEnding}>
          {current.lineEnding}
        </button>
      </div>
    </footer>
  )
}
