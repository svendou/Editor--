export interface OpenedFile {
  path: string
  name: string
  content: string
  encoding: string
  lineEnding: string
  mtime?: number
  totalBytes?: number
  chunked?: boolean
}

export interface SavedFile {
  path: string
  name: string
  mtime?: number
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: {
      invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>
    }
    __NOTEPAD_OPEN_PATH__?: (path: string) => void
    __UPDATE_PROGRESS__?: (downloaded: number, total: number) => void
  }
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && typeof window.__TAURI_INTERNALS__?.invoke === 'function'
}

export function isMacOS(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
}

export function isWindows(): boolean {
  return typeof navigator !== 'undefined' && /Win/i.test(navigator.platform || navigator.userAgent)
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const invoker = window.__TAURI_INTERNALS__?.invoke
  if (!invoker) {
    throw new Error('Tauri runtime not available')
  }
  return invoker<T>(cmd, args)
}

export async function getStartupFiles(): Promise<string[]> {
  if (!isTauri()) return []
  return tauriInvoke<string[]>('get_startup_files')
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
    mtime: file.lastModified,
  }
}

export async function openFileByPath(path: string): Promise<OpenedFile> {
  return tauriInvoke<OpenedFile>('open_file_by_path', { path })
}

export async function reopenFileWithEncoding(path: string, encoding: string): Promise<OpenedFile> {
  return tauriInvoke<OpenedFile>('reopen_file_with_encoding', { path, encoding })
}

export async function getFileMtime(path: string): Promise<number> {
  if (!isTauri()) return 0
  return tauriInvoke<number>('get_file_mtime', { path })
}

export async function saveFile(path: string, content: string, encoding: string): Promise<number> {
  if (isTauri()) {
    return tauriInvoke<number>('save_file', { path, content, encoding })
  }
  return Date.now()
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
      // Ignore
    }
  }
}

export async function startWindowDragging(): Promise<void> {
  if (isTauri()) {
    try {
      await tauriInvoke<void>('window_start_dragging')
    } catch {
      // Ignore
    }
  }
}

export async function minimizeWindow(): Promise<void> {
  if (isTauri()) await tauriInvoke<void>('window_minimize')
}

export async function isWindowMaximized(): Promise<boolean> {
  if (!isTauri()) return false
  try {
    return await tauriInvoke<boolean>('window_is_maximized')
  } catch {
    return false
  }
}

export async function toggleMaximizeWindow(): Promise<boolean> {
  if (isTauri()) return tauriInvoke<boolean>('window_toggle_maximize')
  return false
}

export async function closeWindow(): Promise<void> {
  if (isTauri()) await tauriInvoke<void>('window_close')
}

export async function downloadAndInstallUpdate(
  url: string,
  fileName: string,
  totalBytes?: number
): Promise<string> {
  return tauriInvoke<string>('download_and_install_update', {
    url,
    fileName,
    totalBytes: totalBytes ?? 0,
  })
}

export interface DirSearchHit {
  path: string
  name: string
  line: number
  from: number
  to: number
  lineText: string
}

export interface DirReplaceResult {
  filesModified: number
  totalReplacements: number
}

export async function pickFolder(): Promise<string | null> {
  if (!isTauri()) return null
  return tauriInvoke<string | null>('pick_folder')
}

export async function searchInDirectory(params: {
  dir: string
  query: string
  filters: string
  includeSubdirs: boolean
  matchCase: boolean
  wholeWord: boolean
  useRegex: boolean
  dotAll: boolean
  useExtended: boolean
}): Promise<DirSearchHit[]> {
  if (!isTauri()) return []
  return tauriInvoke<DirSearchHit[]>('search_in_directory', params)
}

export async function replaceInDirectory(params: {
  dir: string
  query: string
  replacement: string
  filters: string
  includeSubdirs: boolean
  matchCase: boolean
  wholeWord: boolean
  useRegex: boolean
  dotAll: boolean
  useExtended: boolean
}): Promise<DirReplaceResult> {
  if (!isTauri()) return { filesModified: 0, totalReplacements: 0 }
  return tauriInvoke<DirReplaceResult>('replace_in_directory', params)
}

export interface TreeEntry {
  name: string
  path: string
  isDir: boolean
  children: TreeEntry[]
}

export async function listDirectoryTree(dir: string, maxDepth = 4): Promise<TreeEntry[]> {
  if (!isTauri()) return []
  return tauriInvoke<TreeEntry[]>('list_directory_tree', { dir, maxDepth })
}

export async function revealInExplorer(path: string): Promise<void> {
  if (!isTauri()) return
  await tauriInvoke<void>('reveal_in_explorer', { path })
}

export interface HexRow {
  offset: string
  hex: string
  ascii: string
}

export interface HexDump {
  rows: HexRow[]
  totalBytes: number
  shownBytes: number
  truncated: boolean
}

export async function readFileHex(path: string, maxBytes = 131072): Promise<HexDump> {
  return tauriInvoke<HexDump>('read_file_hex', { path, maxBytes })
}


export async function createFsEntry(parentDir: string, name: string, isDir: boolean): Promise<string> {
  return tauriInvoke<string>('create_fs_entry', { parentDir, name, isDir })
}

export async function renameFsEntry(oldPath: string, newName: string): Promise<string> {
  return tauriInvoke<string>('rename_fs_entry', { oldPath, newName })
}

export async function deleteFsEntry(path: string): Promise<void> {
  await tauriInvoke<void>('delete_fs_entry', { path })
}


export interface FileChunk {
  text: string
  offset: number
  length: number
  totalBytes: number
}

export interface LargeSearchHit {
  line: number
  byteOffset: number
  preview: string
}

export async function readFileChunk(path: string, offset: number, limit = 262144): Promise<FileChunk> {
  return tauriInvoke<FileChunk>('read_file_chunk', { path, offset, limit })
}

export async function searchLargeFile(
  path: string,
  query: string,
  matchCase = false,
  maxHits = 200
): Promise<LargeSearchHit[]> {
  return tauriInvoke<LargeSearchHit[]>('search_large_file', { path, query, matchCase, maxHits })
}


export interface GitStatusInfo {
  isRepo: boolean
  branch: string
  root: string
  files: Record<string, string>
}

export async function gitWorkspaceStatus(dir: string): Promise<GitStatusInfo> {
  if (!isTauri()) return { isRepo: false, branch: '', root: '', files: {} }
  return tauriInvoke<GitStatusInfo>('git_workspace_status', { dir })
}

export async function gitShowHead(filePath: string): Promise<string> {
  return tauriInvoke<string>('git_show_head', { filePath })
}


export interface ScriptRunResult {
  stdout: string
  stderr: string
  exitCode: number
  durationMs: number
  runner: string
}

export async function runScript(language: string, code: string, cwd?: string): Promise<ScriptRunResult> {
  return tauriInvoke<ScriptRunResult>('run_script', { language, code, cwd })
}

export async function saveBinaryAsset(
  baseDir: string,
  relDir: string,
  fileName: string,
  base64Data: string
): Promise<string> {
  return tauriInvoke<string>('save_binary_asset', { baseDir, relDir, fileName, base64Data })
}


export async function readImageDataUrl(baseDir: string, relPath: string): Promise<string> {
  return tauriInvoke<string>('read_image_data_url', { baseDir, relPath })
}

export async function openNewWindow(filePath?: string): Promise<void> {
  if (!isTauri()) return
  await tauriInvoke<void>('open_new_window', { filePath: filePath ?? null })
}

export interface RecoveryDraft {
  id: string
  title: string
  content: string
  language: string
  eol: string
  encoding: string
  updatedAt: number
}

export async function saveRecoveryDraft(draft: Omit<RecoveryDraft, 'updatedAt'>): Promise<void> {
  if (!isTauri()) return
  await tauriInvoke<void>('save_recovery_draft', {
    id: draft.id,
    title: draft.title,
    content: draft.content,
    language: draft.language,
    eol: draft.eol,
    encoding: draft.encoding,
  })
}

export async function loadRecoveryDrafts(): Promise<RecoveryDraft[]> {
  if (!isTauri()) return []
  return tauriInvoke<RecoveryDraft[]>('load_recovery_drafts')
}

export async function deleteRecoveryDraft(id: string): Promise<void> {
  if (!isTauri()) return
  await tauriInvoke<void>('delete_recovery_draft', { id })
}

export async function clearRecoveryDrafts(): Promise<void> {
  if (!isTauri()) return
  await tauriInvoke<void>('clear_recovery_drafts')
}

export async function sshListDir(target: string, remoteDir: string, port?: number): Promise<string[]> {
  if (!isTauri()) return []
  return tauriInvoke<string[]>('ssh_list_dir', { target, remoteDir, port: port ?? null })
}

export async function sshReadFile(target: string, remotePath: string, port?: number): Promise<string> {
  if (!isTauri()) throw new Error('SSH remote editing requires desktop app')
  return tauriInvoke<string>('ssh_read_file', { target, remotePath, port: port ?? null })
}

export async function sshWriteFile(target: string, remotePath: string, content: string, port?: number): Promise<void> {
  if (!isTauri()) throw new Error('SSH remote editing requires desktop app')
  await tauriInvoke<void>('ssh_write_file', { target, remotePath, content, port: port ?? null })
}

export async function sshTailFile(target: string, remotePath: string, lines = 200, port?: number): Promise<string> {
  if (!isTauri()) throw new Error('SSH remote tail requires desktop app')
  return tauriInvoke<string>('ssh_tail_file', { target, remotePath, lines, port: port ?? null })
}

export interface GitCommitEntry {
  hash: string
  shortHash: string
  date: string
  author: string
  message: string
}

export async function gitFileHistory(filePath: string, limit = 20): Promise<GitCommitEntry[]> {
  if (!isTauri()) return []
  return tauriInvoke<GitCommitEntry[]>('git_file_history', { filePath, limit })
}

export async function gitShowCommit(filePath: string, commit: string): Promise<string> {
  if (!isTauri()) throw new Error('Git history requires desktop app')
  return tauriInvoke<string>('git_show_commit', { filePath, commit })
}
