import { useEffect, useRef } from 'react'
import { deleteRecoveryDraft, isTauri, loadRecoveryDrafts, saveRecoveryDraft } from '../lib/tauri'
import type { RecoveryDraft } from '../lib/tauri'
import type { Tab } from '../types/editor'

interface UseCrashRecoveryOpts {
  tabs: Tab[]
  onRestoreDrafts: (drafts: RecoveryDraft[]) => void
}

export function useCrashRecovery({ tabs, onRestoreDrafts }: UseCrashRecoveryOpts) {
  const restoredRef = useRef(false)
  const lastSavedMapRef = useRef<Map<string, string>>(new Map())

  // Load any disk-persisted unsaved drafts once on startup
  useEffect(() => {
    if (restoredRef.current || !isTauri()) return
    restoredRef.current = true
    void (async () => {
      try {
        const drafts = await loadRecoveryDrafts()
        if (drafts.length > 0) {
          for (const d of drafts) {
            lastSavedMapRef.current.set(d.id, `${d.title}\0${d.content}`)
          }
          onRestoreDrafts(drafts)
        }
      } catch {
        // ignore recovery load errors
      }
    })()
  }, [onRestoreDrafts])

  // Debounced disk persistence for unsaved scratchpads
  useEffect(() => {
    if (!isTauri()) return
    const timer = window.setTimeout(() => {
      const activeScratchIds = new Set<string>()
      for (const tab of tabs) {
        if (!tab.path && tab.content.trim().length > 0 && !tab.chunked) {
          activeScratchIds.add(tab.id)
          const sig = `${tab.name}\0${tab.content}`
          if (lastSavedMapRef.current.get(tab.id) !== sig) {
            lastSavedMapRef.current.set(tab.id, sig)
            void saveRecoveryDraft({
              id: tab.id,
              title: tab.name,
              content: tab.content,
              language: tab.language,
              eol: tab.lineEnding,
              encoding: tab.encoding,
            }).catch(() => {})
          }
        }
      }
      // Clean up drafts for tabs that were closed or saved to disk
      for (const id of [...lastSavedMapRef.current.keys()]) {
        if (!activeScratchIds.has(id)) {
          lastSavedMapRef.current.delete(id)
          void deleteRecoveryDraft(id).catch(() => {})
        }
      }
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [tabs])
}
