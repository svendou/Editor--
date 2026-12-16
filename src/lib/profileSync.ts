const SYNC_KEYS = [
  'editormm-theme',
  'editormm-locale',
  'editormm-font-size',
  'editormm-font-family',
  'editormm-line-height',
  'editormm-wrap',
  'editormm-tab-size',
  'editormm-use-tabs',
  'editormm-keymap',
  'editormm-quickbar',
  'editormm-custom-theme-v3',
  'editormm-snippets-v1',
  'editormm-user-scripts-v3',
  'editormm-external-tools-v3',
  'editormm-sessions-v1',
] as const

export interface EditorProfileBundle {
  schema: 'editormm-profile-v4'
  exportedAt: number
  entries: Record<string, string>
}

export function exportProfileBundle(storage: Pick<Storage, 'getItem'> = localStorage): EditorProfileBundle {
  const entries: Record<string, string> = {}
  for (const key of SYNC_KEYS) {
    const val = storage.getItem(key)
    if (val !== null) entries[key] = val
  }
  return { schema: 'editormm-profile-v4', exportedAt: Date.now(), entries }
}

export function importProfileBundle(
  rawJson: string,
  storage: Pick<Storage, 'setItem'> = localStorage
): { importedCount: number; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<EditorProfileBundle>
    if (parsed.schema !== 'editormm-profile-v4' || !parsed.entries || typeof parsed.entries !== 'object') {
      return { importedCount: 0, error: 'Invalid Editor-- profile bundle format' }
    }
    const allowed = new Set<string>(SYNC_KEYS)
    let importedCount = 0
    for (const [k, v] of Object.entries(parsed.entries)) {
      if (allowed.has(k) && typeof v === 'string') {
        storage.setItem(k, v)
        importedCount += 1
      }
    }
    return { importedCount }
  } catch (e) {
    return { importedCount: 0, error: e instanceof Error ? e.message : 'Invalid JSON' }
  }
}
