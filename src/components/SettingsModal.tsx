import { X } from 'lucide-react'
import type { Locale } from '../lib/i18n'

export type ThemeId = 'obsidian' | 'nord' | 'paper' | 'crystal'

interface SettingsModalProps {
  open: boolean
  locale: Locale
  theme: ThemeId
  fontSize: number
  fontFamily: 'mono' | 'sans' | 'serif'
  lineHeight: number
  tabSize: number
  useTabs: boolean
  wordWrap: boolean
  showWhitespace: boolean
  autoSave: boolean
  showMinimap: boolean
  keymapPreset: 'notepadpp' | 'vscode'
  onThemeChange: (t: ThemeId) => void
  onLocaleChange: (l: Locale) => void
  onFontSizeChange: (s: number) => void
  onFontFamilyChange: (f: 'mono' | 'sans' | 'serif') => void
  onLineHeightChange: (lh: number) => void
  onIndentChange: (tabSize: number, useTabs: boolean) => void
  onWordWrapChange: (v: boolean) => void
  onShowWhitespaceChange: (v: boolean) => void
  onAutoSaveChange: (v: boolean) => void
  onShowMinimapChange: (v: boolean) => void
  onKeymapPresetChange: (k: 'notepadpp' | 'vscode') => void
  onClose: () => void
}

const THEMES: Array<{ id: ThemeId; zh: string; en: string; bg: string; bar: string; accent: string }> = [
  { id: 'obsidian', zh: '深海黑曜石', en: 'Obsidian', bg: '#14171d', bar: '#1c212b', accent: '#38bdf8' },
  { id: 'nord', zh: '午夜极光', en: 'Nord Frost', bg: '#1e2430', bar: '#272f3f', accent: '#88c0d0' },
  { id: 'paper', zh: '暖纸护眼', en: 'Warm Paper', bg: '#faf6ee', bar: '#f0e9dc', accent: '#c26d27' },
  { id: 'crystal', zh: '极简纯白', en: 'Crystal Light', bg: '#ffffff', bar: '#f1f5f9', accent: '#2563eb' },
]

export function SettingsModal(props: SettingsModalProps) {
  if (!props.open) return null
  const zh = props.locale === 'zh'

  return (
    <div className="modal-backdrop" onMouseDown={props.onClose}>
      <div className="modal-card settings-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <div className="modal-title">{zh ? '偏好设置' : 'Preferences'}</div>
          <button className="mini-btn" onClick={props.onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="settings-section">
          <div className="settings-label">{zh ? '外观主题（液态玻璃）' : 'Liquid Glass Theme'}</div>
          <div className="theme-grid">
            {THEMES.map((item) => (
              <button
                key={item.id}
                className={'theme-swatch ' + (props.theme === item.id ? 'active' : '')}
                onClick={() => props.onThemeChange(item.id)}
              >
                <div className="swatch-preview" style={{ background: item.bg }}>
                  <div className="swatch-bar" style={{ background: item.bar }}>
                    <span style={{ background: item.accent }} />
                  </div>
                </div>
                <span>{zh ? item.zh : item.en}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="settings-row">
          <span>{zh ? '界面语言' : 'Interface Language'}</span>
          <div className="seg-pill">
            <button className={props.locale === 'zh' ? 'active' : ''} onClick={() => props.onLocaleChange('zh')}>
              简体中文
            </button>
            <button className={props.locale === 'en' ? 'active' : ''} onClick={() => props.onLocaleChange('en')}>
              English
            </button>
          </div>
        </div>

        <div className="settings-row">
          <span>{zh ? `字体大小 (${props.fontSize}px)` : `Font Size (${props.fontSize}px)`}</span>
          <input
            className="lg-slider"
            type="range"
            min={10}
            max={26}
            step={0.5}
            value={props.fontSize}
            onChange={(e) => props.onFontSizeChange(Number(e.target.value))}
          />
        </div>

        <div className="settings-row">
          <span>{zh ? '字体风格' : 'Font Family'}</span>
          <div className="seg-pill">
            <button className={props.fontFamily === 'mono' ? 'active' : ''} onClick={() => props.onFontFamilyChange('mono')}>
              {zh ? '等宽代码' : 'Mono'}
            </button>
            <button className={props.fontFamily === 'sans' ? 'active' : ''} onClick={() => props.onFontFamilyChange('sans')}>
              {zh ? '无衬线' : 'Sans'}
            </button>
            <button className={props.fontFamily === 'serif' ? 'active' : ''} onClick={() => props.onFontFamilyChange('serif')}>
              {zh ? '阅读衬线' : 'Serif'}
            </button>
          </div>
        </div>

        <div className="settings-row">
          <span>{zh ? `行高 (${props.lineHeight.toFixed(2)})` : `Line Height (${props.lineHeight.toFixed(2)})`}</span>
          <input
            className="lg-slider"
            type="range"
            min={1.35}
            max={2.05}
            step={0.05}
            value={props.lineHeight}
            onChange={(e) => props.onLineHeightChange(Number(e.target.value))}
          />
        </div>

        <div className="settings-row">
          <span>{zh ? '快捷键风格' : 'Keymap Preset'}</span>
          <div className="seg-pill">
            <button
              className={props.keymapPreset === 'notepadpp' ? 'active' : ''}
              onClick={() => props.onKeymapPresetChange('notepadpp')}
            >
              Notepad++
            </button>
            <button
              className={props.keymapPreset === 'vscode' ? 'active' : ''}
              onClick={() => props.onKeymapPresetChange('vscode')}
            >
              VS Code
            </button>
          </div>
        </div>

        <div className="settings-row">
          <span>{zh ? '缩进方式' : 'Indentation'}</span>
          <div className="seg-pill">
            <button
              className={!props.useTabs && props.tabSize === 2 ? 'active' : ''}
              onClick={() => props.onIndentChange(2, false)}
            >
              {zh ? '2 空格' : '2 Spaces'}
            </button>
            <button
              className={!props.useTabs && props.tabSize === 4 ? 'active' : ''}
              onClick={() => props.onIndentChange(4, false)}
            >
              {zh ? '4 空格' : '4 Spaces'}
            </button>
            <button
              className={props.useTabs ? 'active' : ''}
              onClick={() => props.onIndentChange(4, true)}
            >
              Tab
            </button>
          </div>
        </div>

        <div className="lg-switch-group">
          <div className="lg-switch-row" onClick={() => props.onAutoSaveChange(!props.autoSave)}>
            <div className="lg-switch-text">
              <span className="lg-switch-title">{zh ? '自动保存' : 'Auto-Save'}</span>
              <span className="lg-switch-sub">{zh ? '停止输入 1.5 秒后自动落盘' : 'Save automatically 1.5s after typing stops'}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={props.autoSave}
              className={'lg-switch ' + (props.autoSave ? 'on' : '')}
              onClick={(e) => { e.stopPropagation(); props.onAutoSaveChange(!props.autoSave) }}
            >
              <span className="lg-switch-thumb" />
            </button>
          </div>

          <div className="lg-switch-row" onClick={() => props.onWordWrapChange(!props.wordWrap)}>
            <div className="lg-switch-text">
              <span className="lg-switch-title">{zh ? '自动换行' : 'Word Wrap'}</span>
              <span className="lg-switch-sub">{zh ? '长行按窗口宽度折行 (Alt+Z)' : 'Wrap long lines to viewport width (Alt+Z)'}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={props.wordWrap}
              className={'lg-switch ' + (props.wordWrap ? 'on' : '')}
              onClick={(e) => { e.stopPropagation(); props.onWordWrapChange(!props.wordWrap) }}
            >
              <span className="lg-switch-thumb" />
            </button>
          </div>

          <div className="lg-switch-row" onClick={() => props.onShowMinimapChange(!props.showMinimap)}>
            <div className="lg-switch-text">
              <span className="lg-switch-title">{zh ? '代码缩略图 (Minimap)' : 'Code Minimap'}</span>
              <span className="lg-switch-sub">{zh ? '在编辑区右侧显示迷你全局概览，点击直达' : 'Show translucent overview rail on the right edge'}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={props.showMinimap}
              className={'lg-switch ' + (props.showMinimap ? 'on' : '')}
              onClick={(e) => { e.stopPropagation(); props.onShowMinimapChange(!props.showMinimap) }}
            >
              <span className="lg-switch-thumb" />
            </button>
          </div>

          <div className="lg-switch-row" onClick={() => props.onShowWhitespaceChange(!props.showWhitespace)}>
            <div className="lg-switch-text">
              <span className="lg-switch-title">{zh ? '显示空白字符' : 'Show Whitespace'}</span>
              <span className="lg-switch-sub">{zh ? '可视化空格点与制表符箭头' : 'Render subtle dots for spaces and arrows for tabs'}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={props.showWhitespace}
              className={'lg-switch ' + (props.showWhitespace ? 'on' : '')}
              onClick={(e) => { e.stopPropagation(); props.onShowWhitespaceChange(!props.showWhitespace) }}
            >
              <span className="lg-switch-thumb" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
