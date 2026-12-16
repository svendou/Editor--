export interface CustomThemeConfig {
  accent: string
  glassBlurPx: number
  editorLineHeight: number
}

export const DEFAULT_CUSTOM_THEME: CustomThemeConfig = {
  accent: '',
  glassBlurPx: 18,
  editorLineHeight: 1.6,
}

export const ACCENT_PRESETS = [
  { id: 'default', labelZh: '主题默认', labelEn: 'Default', hex: '' },
  { id: 'sky', labelZh: '晴空蓝', labelEn: 'Sky', hex: '#38bdf8' },
  { id: 'indigo', labelZh: '靛青蓝', labelEn: 'Indigo', hex: '#818cf8' },
  { id: 'emerald', labelZh: '翡翠绿', labelEn: 'Emerald', hex: '#34d399' },
  { id: 'amber', labelZh: '琥珀金', labelEn: 'Amber', hex: '#fbbf24' },
  { id: 'rose', labelZh: '玫瑰粉', labelEn: 'Rose', hex: '#fb7185' },
  { id: 'violet', labelZh: '紫罗兰', labelEn: 'Violet', hex: '#c084fc' },
]

const STORAGE_KEY = 'editormm-custom-theme-v3'

export function loadCustomTheme(): CustomThemeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_CUSTOM_THEME
    const parsed = JSON.parse(raw)
    return {
      accent: typeof parsed.accent === 'string' ? parsed.accent : '',
      glassBlurPx: typeof parsed.glassBlurPx === 'number' ? Math.max(4, Math.min(32, parsed.glassBlurPx)) : 18,
      editorLineHeight: typeof parsed.editorLineHeight === 'number' ? Math.max(1.2, Math.min(2.2, parsed.editorLineHeight)) : 1.6,
    }
  } catch {
    return DEFAULT_CUSTOM_THEME
  }
}

export function saveCustomTheme(cfg: CustomThemeConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
  } catch {
    // ignore
  }
}

export function applyCustomThemeToDom(cfg: CustomThemeConfig): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (cfg.accent && /^#[0-9a-fA-F]{3,8}$/.test(cfg.accent)) {
    root.style.setProperty('--accent', cfg.accent)
  } else {
    root.style.removeProperty('--accent')
  }
  root.style.setProperty('--glass-blur', `${cfg.glassBlurPx}px`)
}
