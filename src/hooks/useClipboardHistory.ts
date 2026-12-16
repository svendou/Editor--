import { useCallback, useEffect, useState } from 'react'

export interface ClipItem {
  id: string
  text: string
  timestamp: number
  pinned: boolean
  lines: number
}

const STORAGE_KEY = 'editormm-clip-history-v2'
const MAX_ITEMS = 25
const MAX_ITEM_LEN = 50_000

function loadInitial(): ClipItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr
      .filter((it) => it && typeof it.text === 'string' && it.text.length > 0)
      .slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

export function useClipboardHistory() {
  const [items, setItems] = useState<ClipItem[]>(loadInitial)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // ignore storage quota errors
    }
  }, [items])

  const record = useCallback((text: string) => {
    if (!text || text.length > MAX_ITEM_LEN) return
    setItems((prev) => {
      const existing = prev.find((it) => it.text === text)
      const pinned = existing ? existing.pinned : false
      const rest = prev.filter((it) => it.text !== text)
      const nextItem: ClipItem = {
        id: existing ? existing.id : `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        timestamp: Date.now(),
        pinned,
        lines: text.split(/\r\n?|\n/).length,
      }
      const combined = [nextItem, ...rest]
      const pinnedItems = combined.filter((it) => it.pinned)
      const normalItems = combined.filter((it) => !it.pinned)
      return [...pinnedItems, ...normalItems].slice(0, MAX_ITEMS)
    })
  }, [])

  useEffect(() => {
    const onCopyOrCut = () => {
      const sel = window.getSelection()?.toString()
      if (sel && sel.trim().length > 0) {
        record(sel)
      }
    }
    document.addEventListener('copy', onCopyOrCut)
    document.addEventListener('cut', onCopyOrCut)
    return () => {
      document.removeEventListener('copy', onCopyOrCut)
      document.removeEventListener('cut', onCopyOrCut)
    }
  }, [record])

  const togglePin = useCallback((id: string) => {
    setItems((prev) => {
      const updated = prev.map((it) => (it.id === id ? { ...it, pinned: !it.pinned } : it))
      const pinnedItems = updated.filter((it) => it.pinned)
      const normalItems = updated.filter((it) => !it.pinned)
      return [...pinnedItems, ...normalItems]
    })
  }, [])

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id))
  }, [])

  const clearUnpinned = useCallback(() => {
    setItems((prev) => prev.filter((it) => it.pinned))
  }, [])

  return { items, record, togglePin, remove, clearUnpinned }
}
