import React, { useState } from 'react'
import { Palette, RotateCcw, X } from 'lucide-react'
import {
  ACCENT_PRESETS,
  DEFAULT_CUSTOM_THEME,
  type CustomThemeConfig,
} from '../lib/themeEngine'

interface ThemeStudioModalProps {
  open: boolean
  locale: 'zh' | 'en'
  config: CustomThemeConfig
  onChange: (next: CustomThemeConfig) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export const ThemeStudioModal = React.memo(function ThemeStudioModal({
  open,
  locale,
  config,
  onChange,
  onNotify,
  onClose,
}: ThemeStudioModalProps) {
  const zh = locale === 'zh'
  const [importText, setImportText] = useState('')

  if (!open) return null

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card glass-float clip-modal"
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
            <Palette size={15} />
            <span>{zh ? 'Liquid Glass 3.0 主题工作室' : 'Liquid Glass 3.0 Theme Studio'}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="health-diag">
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
            {zh ? '主题强调色（Accent Tint）' : 'Accent Color'}
          </div>
          <div className="log-controls-row">
            {ACCENT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={'lg-chip' + (config.accent === p.hex ? ' active' : '')}
                onClick={() => onChange({ ...config, accent: p.hex })}
              >
                {p.hex && (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 9,
                      height: 9,
                      borderRadius: 99,
                      background: p.hex,
                      marginRight: 5,
                    }}
                  />
                )}
                {zh ? p.labelZh : p.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="health-diag">
          <div className="health-diag-row">
            <span>{zh ? '毛玻璃模糊强度 (Blur)' : 'Glass Blur'}</span>
            <b>{config.glassBlurPx}px</b>
          </div>
          <input
            type="range"
            min={4}
            max={32}
            value={config.glassBlurPx}
            onChange={(e) => onChange({ ...config, glassBlurPx: Number(e.target.value) })}
          />
        </div>

        <div className="log-controls-row">
          <input
            className="modal-input"
            style={{ flex: 1, fontSize: 12 }}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={zh ? '粘贴主题 JSON 可导入…' : 'Paste theme JSON to import…'}
          />
          <button
            type="button"
            className="lg-act-btn"
            onClick={async () => {
              await navigator.clipboard.writeText(JSON.stringify(config, null, 2))
              onNotify(zh ? '已复制当前主题 JSON' : 'Copied theme JSON')
            }}
          >
            {zh ? '导出 JSON' : 'Export'}
          </button>
          <button
            type="button"
            className="lg-act-btn"
            disabled={!importText.trim()}
            onClick={() => {
              try {
                const parsed = JSON.parse(importText)
                onChange({
                  accent: typeof parsed.accent === 'string' ? parsed.accent : '',
                  glassBlurPx: typeof parsed.glassBlurPx === 'number' ? parsed.glassBlurPx : 18,
                  editorLineHeight: typeof parsed.editorLineHeight === 'number' ? parsed.editorLineHeight : 1.6,
                })
                setImportText('')
                onNotify(zh ? '已导入主题配置' : 'Imported theme')
              } catch {
                onNotify(zh ? '主题 JSON 格式无效' : 'Invalid theme JSON')
              }
            }}
          >
            {zh ? '导入' : 'Import'}
          </button>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="lg-act-btn"
            onClick={() => {
              onChange(DEFAULT_CUSTOM_THEME)
              onNotify(zh ? '已重置为默认 Liquid Glass 配置' : 'Reset theme to defaults')
            }}
          >
            <RotateCcw size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '恢复默认' : 'Reset'}
          </button>
          <button type="button" className="lg-act-btn primary" onClick={onClose}>
            {zh ? '完成' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  )
})
