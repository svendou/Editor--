export interface OpenedFile {
  path: string
  name: string
  content: string
  encoding: string
  lineEnding: string
}

export interface SavedFile {
  path: string
  name: string
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: {
      invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>
    }
    __NOTEPAD_OPEN_PATH__?: (path: string) => void
  }
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && typeof window.__TAURI_INTERNALS__?.invoke === 'function'
}

export function isMacOS(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const invoker = window.__TAURI_INTERNALS__?.invoke
  if (!invoker) {
    throw new Error('Tauri runtime not available')
  }
  return invoker<T>(cmd, args)
}

export async function pickAndOpenFile(): Promise<OpenedFile | null> {
  if (isTauri()) {
    return tauriInvoke<OpenedFile | null>('pick_and_open_file')
  }
  const picker = (window as unknown as {
    showOpenFilePicker?: () => Promise<Array<{ getFile: () => Promise<File> }>>
  }).showOpenFilePicker
  if (!picker) return null
  const [handle] = await picker()
  const file = await handle.getFile()
  const content = await file.text()
  return {
    path: file.name,
    name: file.name,
    content,
    encoding: 'UTF-8',
    lineEnding: content.includes('\r\n') ? 'CRLF' : 'LF',
  }
}

export async function openFileByPath(path: string): Promise<OpenedFile> {
  return tauriInvoke<OpenedFile>('open_file_by_path', { path })
}

export async function saveFile(path: string, content: string, encoding: string): Promise<void> {
  if (isTauri()) {
    await tauriInvoke<void>('save_file', { path, content, encoding })
  }
}

export async function saveFileAs(
  defaultName: string,
  content: string,
  encoding: string
): Promise<SavedFile | null> {
  if (isTauri()) {
    return tauriInvoke<SavedFile | null>('save_file_as', {
      defaultName,
      content,
      encoding,
    })
  }
  return null
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauri()) {
    await tauriInvoke<void>('open_external_url', { url })
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

export async function setWindowTitle(title: string): Promise<void> {
  document.title = title
  if (isTauri()) {
    try {
      await tauriInvoke<void>('set_window_title', { title })
    } catch {
      // Ignore if unsupported
    }
  }
}

export async function getStartupFiles(): Promise<string[]> {
  if (!isTauri()) return []
  return tauriInvoke<string[]>("get_startup_files")
}
