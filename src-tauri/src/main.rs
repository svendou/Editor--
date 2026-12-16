#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use chardetng::EncodingDetector;
use encoding_rs::Encoding;
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;
use std::time::UNIX_EPOCH;
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

struct PendingFiles(Mutex<Vec<String>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenedFile {
    path: String,
    name: String,
    content: String,
    encoding: String,
    line_ending: String,
    mtime: u64,
    total_bytes: u64,
    chunked: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SavedFile {
    path: String,
    name: String,
    mtime: u64,
}

fn clean_os_path(path: &Path) -> String {
    let s = path.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
}

fn file_mtime_ms(path: &Path) -> u64 {
    std::fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn normalize_encoding_label(name: &str) -> String {
    match name.to_ascii_lowercase().as_str() {
        "utf-8" | "utf8" => "UTF-8".to_string(),
        "utf-8 bom" | "utf-8-bom" => "UTF-8 BOM".to_string(),
        "gbk" => "GBK".to_string(),
        "gb18030" => "GB18030".to_string(),
        "big5" => "Big5".to_string(),
        "shift_jis" | "shift-jis" | "sjis" => "Shift_JIS".to_string(),
        "utf-16le" => "UTF-16LE".to_string(),
        "utf-16be" => "UTF-16BE".to_string(),
        "windows-1252" => "Windows-1252".to_string(),
        other => other.to_uppercase(),
    }
}

fn decode_bytes_auto(bytes: &[u8]) -> (String, String) {
    if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        let (cow, _, _) = encoding_rs::UTF_8.decode(&bytes[3..]);
        return ("UTF-8 BOM".to_string(), cow.into_owned());
    }
    if bytes.starts_with(&[0xFF, 0xFE]) {
        let (cow, _, _) = encoding_rs::UTF_16LE.decode(&bytes[2..]);
        return ("UTF-16LE".to_string(), cow.into_owned());
    }
    if bytes.starts_with(&[0xFE, 0xFF]) {
        let (cow, _, _) = encoding_rs::UTF_16BE.decode(&bytes[2..]);
        return ("UTF-16BE".to_string(), cow.into_owned());
    }
    if let Ok(valid_utf8) = std::str::from_utf8(bytes) {
        return ("UTF-8".to_string(), valid_utf8.to_string());
    }
    let mut detector = EncodingDetector::new();
    detector.feed(bytes, true);
    let enc = detector.guess(None, true);
    let (cow, _, _) = enc.decode(bytes);
    (normalize_encoding_label(enc.name()), cow.into_owned())
}

fn decode_bytes_with(bytes: &[u8], encoding_label: &str) -> (String, String) {
    let norm = normalize_encoding_label(encoding_label);
    match norm.as_str() {
        "UTF-8 BOM" => {
            let slice = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(bytes);
            let (cow, _, _) = encoding_rs::UTF_8.decode(slice);
            (norm, cow.into_owned())
        }
        "UTF-8" => {
            let slice = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(bytes);
            let (cow, _, _) = encoding_rs::UTF_8.decode(slice);
            (norm, cow.into_owned())
        }
        "UTF-16LE" => {
            let slice = bytes.strip_prefix(&[0xFF, 0xFE]).unwrap_or(bytes);
            let (cow, _, _) = encoding_rs::UTF_16LE.decode(slice);
            (norm, cow.into_owned())
        }
        "UTF-16BE" => {
            let slice = bytes.strip_prefix(&[0xFE, 0xFF]).unwrap_or(bytes);
            let (cow, _, _) = encoding_rs::UTF_16BE.decode(slice);
            (norm, cow.into_owned())
        }
        _ => {
            let enc = Encoding::for_label(norm.as_bytes()).unwrap_or(encoding_rs::UTF_8);
            let (cow, _, _) = enc.decode(bytes);
            (normalize_encoding_label(enc.name()), cow.into_owned())
        }
    }
}

fn encode_text(content: &str, encoding_label: &str) -> Vec<u8> {
    let norm = normalize_encoding_label(encoding_label);
    match norm.as_str() {
        "UTF-8 BOM" => {
            let mut out = Vec::with_capacity(content.len() + 3);
            out.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
            out.extend_from_slice(content.as_bytes());
            out
        }
        "UTF-8" => content.as_bytes().to_vec(),
        "UTF-16LE" => {
            let mut out = Vec::with_capacity(content.len() * 2 + 2);
            out.extend_from_slice(&[0xFF, 0xFE]);
            for u in content.encode_utf16() {
                out.extend_from_slice(&u.to_le_bytes());
            }
            out
        }
        "UTF-16BE" => {
            let mut out = Vec::with_capacity(content.len() * 2 + 2);
            out.extend_from_slice(&[0xFE, 0xFF]);
            for u in content.encode_utf16() {
                out.extend_from_slice(&u.to_be_bytes());
            }
            out
        }
        _ => {
            let enc = Encoding::for_label(norm.as_bytes()).unwrap_or(encoding_rs::UTF_8);
            let (cow, _, _) = enc.encode(content);
            cow.into_owned()
        }
    }
}

fn read_file_internal(path: &Path, force_encoding: Option<&str>) -> Result<OpenedFile, String> {
    use std::io::Read;
    let total_bytes = std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "Untitled".to_string());

    // Files > 25MB open instantaneously in streaming chunked mode (read only first 256KB)
    if total_bytes > 25_000_000 && force_encoding.is_none() {
        let file = std::fs::File::open(path).map_err(|e| format!("Failed to open large file: {e}"))?;
        let mut head = Vec::with_capacity(262_144);
        file.take(262_144)
            .read_to_end(&mut head)
            .map_err(|e| format!("Failed to read file head: {e}"))?;
        let preview = String::from_utf8_lossy(&head).to_string();
        return Ok(OpenedFile {
            path: clean_os_path(path),
            name,
            content: preview,
            encoding: "UTF-8".to_string(),
            line_ending: "LF".to_string(),
            mtime: file_mtime_ms(path),
            total_bytes,
            chunked: true,
        });
    }

    let bytes = std::fs::read(path).map_err(|e| format!("Failed to read file: {e}"))?;
    let (encoding, raw_text) = match force_encoding {
        Some(enc) => decode_bytes_with(&bytes, enc),
        None => decode_bytes_auto(&bytes),
    };

    let line_ending = if raw_text.contains("\r\n") {
        "CRLF"
    } else if raw_text.contains('\r') {
        "CR"
    } else {
        "LF"
    }
    .to_string();

    Ok(OpenedFile {
        path: clean_os_path(path),
        name,
        content: raw_text,
        encoding,
        line_ending,
        mtime: file_mtime_ms(path),
        total_bytes,
        chunked: false,
    })
}

fn write_file_internal(path: &Path, content: &str, encoding: &str) -> Result<u64, String> {
    let data = encode_text(content, encoding);
    std::fs::write(path, data).map_err(|e| format!("Failed to write file: {e}"))?;
    Ok(file_mtime_ms(path))
}

fn dispatch_open_path(app: &tauri::AppHandle, path_str: &str) {
    if let Some(webview) = app.get_webview_window("main") {
        if let Ok(json_path) = serde_json::to_string(path_str) {
            let js = format!(
                "window.__NOTEPAD_OPEN_PATH__ && window.__NOTEPAD_OPEN_PATH__({json_path});"
            );
            let _ = webview.eval(&js);
        }
    }
}

#[tauri::command]
fn get_startup_files(state: tauri::State<'_, PendingFiles>) -> Vec<String> {
    match state.0.lock() {
        Ok(mut files) => std::mem::take(&mut *files),
        Err(_) => Vec::new(),
    }
}

#[tauri::command]
async fn pick_and_open_file(app: tauri::AppHandle) -> Result<Option<OpenedFile>, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    app.dialog().file().pick_file(move |file_path| {
        let _ = tx.send(file_path);
    });
    let picked = rx.recv().map_err(|e| e.to_string())?;
    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path = file_path.into_path().map_err(|e| e.to_string())?;
    read_file_internal(&path, None).map(Some)
}

#[tauri::command]
async fn open_file_by_path(path: String) -> Result<OpenedFile, String> {
    read_file_internal(Path::new(&path), None)
}

#[tauri::command]
async fn reopen_file_with_encoding(path: String, encoding: String) -> Result<OpenedFile, String> {
    read_file_internal(Path::new(&path), Some(&encoding))
}

#[tauri::command]
async fn get_file_mtime(path: String) -> Result<u64, String> {
    Ok(file_mtime_ms(Path::new(&path)))
}

#[tauri::command]
async fn save_file(path: String, content: String, encoding: Option<String>) -> Result<u64, String> {
    let enc = encoding.as_deref().unwrap_or("UTF-8");
    write_file_internal(Path::new(&path), &content, enc)
}

#[tauri::command]
async fn save_file_as(
    app: tauri::AppHandle,
    default_name: Option<String>,
    content: String,
    encoding: Option<String>,
) -> Result<Option<SavedFile>, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    let mut builder = app.dialog().file();
    if let Some(name) = default_name {
        if !name.is_empty() {
            builder = builder.set_file_name(&name);
        }
    }
    builder.save_file(move |file_path| {
        let _ = tx.send(file_path);
    });
    let picked = rx.recv().map_err(|e| e.to_string())?;
    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path = file_path.into_path().map_err(|e| e.to_string())?;
    let enc = encoding.as_deref().unwrap_or("UTF-8");
    let mtime = write_file_internal(&path, &content, enc)?;
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "Untitled".to_string());
    Ok(Some(SavedFile {
        path: clean_os_path(&path),
        name,
        mtime,
    }))
}

#[tauri::command]
async fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Unsupported URL scheme".to_string());
    }
    #[cfg(target_os = "macos")]
    let status = std::process::Command::new("open").arg(&url).spawn();
    #[cfg(target_os = "windows")]
    let status = {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .creation_flags(0x08000000)
            .spawn()
    };
    #[cfg(target_os = "linux")]
    let status = std::process::Command::new("xdg-open").arg(&url).spawn();

    status.map(|_| ()).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_window_title(window: tauri::WebviewWindow, title: String) -> Result<(), String> {
    window.set_title(&title).map_err(|e| e.to_string())
}

#[tauri::command]
fn window_start_dragging(window: tauri::WebviewWindow) -> Result<(), String> {
    window.start_dragging().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_minimize(window: tauri::WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_toggle_maximize(window: tauri::WebviewWindow) -> Result<bool, String> {
    let maximized = window.is_maximized().map_err(|e| e.to_string())?;
    if maximized {
        window.unmaximize().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.maximize().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[tauri::command]
fn window_close(window: tauri::WebviewWindow) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DirSearchHit {
    path: String,
    name: String,
    line: usize,
    from: usize,
    to: usize,
    line_text: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DirReplaceResult {
    files_modified: usize,
    total_replacements: usize,
}

fn unescape_extended_rust(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut chars = s.chars();
    while let Some(c) = chars.next() {
        if c == '\\' {
            match chars.next() {
                Some('n') => out.push('\n'),
                Some('r') => out.push('\r'),
                Some('t') => out.push('\t'),
                Some('0') => out.push('\0'),
                Some('\\') => out.push('\\'),
                Some(other) => {
                    out.push('\\');
                    out.push(other);
                }
                None => out.push('\\'),
            }
        } else {
            out.push(c);
        }
    }
    out
}

fn build_rust_regex(
    query: &str,
    match_case: bool,
    whole_word: bool,
    use_regex: bool,
    dot_all: bool,
    use_extended: bool,
) -> Result<regex::Regex, String> {
    if query.is_empty() {
        return Err("Empty query".to_string());
    }
    let mut pat = if use_regex {
        query.to_string()
    } else if use_extended {
        regex::escape(&unescape_extended_rust(query))
    } else {
        regex::escape(query)
    };
    if whole_word {
        pat = format!(r"\b(?:{pat})\b");
    }
    let mut builder = regex::RegexBuilder::new(&pat);
    builder.case_insensitive(!match_case);
    builder.dot_matches_new_line(dot_all);
    builder.build().map_err(|e| format!("Invalid regex: {e}"))
}

fn matches_filter(file_name: &str, filters: &[String]) -> bool {
    if filters.is_empty() {
        return true;
    }
    let lower = file_name.to_ascii_lowercase();
    for f in filters {
        let pat = f.trim().to_ascii_lowercase();
        if pat.is_empty() || pat == "*" || pat == "*.*" {
            return true;
        }
        if let Some(ext) = pat.strip_prefix("*.") {
            if lower.ends_with(&format!(".{ext}")) {
                return true;
            }
        } else if lower.contains(&pat) {
            return true;
        }
    }
    false
}

fn collect_files_recursive(dir: &Path, include_subdirs: bool, filters: &[String], out: &mut Vec<std::path::PathBuf>) {
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        if out.len() >= 3000 {
            return;
        }
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if path.is_dir() {
            if include_subdirs
                && !matches!(
                    name.as_str(),
                    ".git" | "node_modules" | "target" | "dist" | "build" | ".venv" | "__pycache__"
                )
            {
                collect_files_recursive(&path, true, filters, out);
            }
        } else if path.is_file() && matches_filter(&name, filters) {
            if let Ok(meta) = entry.metadata() {
                if meta.len() <= 5 * 1024 * 1024 {
                    out.push(path);
                }
            }
        }
    }
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TreeEntry {
    name: String,
    path: String,
    is_dir: bool,
    children: Vec<TreeEntry>,
}

fn build_tree(dir: &Path, depth: usize, max_depth: usize, count: &mut usize) -> Vec<TreeEntry> {
    if depth > max_depth || *count >= 1500 {
        return Vec::new();
    }
    let Ok(rd) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut dirs = Vec::new();
    let mut files = Vec::new();
    for entry in rd.flatten() {
        if *count >= 1500 {
            break;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if matches!(
            name.as_str(),
            ".git" | "node_modules" | "target" | "dist" | "build" | ".venv" | "__pycache__" | ".DS_Store"
        ) {
            continue;
        }
        let path = entry.path();
        *count += 1;
        if path.is_dir() {
            let children = build_tree(&path, depth + 1, max_depth, count);
            dirs.push(TreeEntry {
                name,
                path: clean_os_path(&path),
                is_dir: true,
                children,
            });
        } else if path.is_file() {
            files.push(TreeEntry {
                name,
                path: clean_os_path(&path),
                is_dir: false,
                children: Vec::new(),
            });
        }
    }
    dirs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    dirs.extend(files);
    dirs
}

#[tauri::command]
async fn list_directory_tree(dir: String, max_depth: Option<usize>) -> Result<Vec<TreeEntry>, String> {
    let mut count = 0usize;
    Ok(build_tree(Path::new(&dir), 0, max_depth.unwrap_or(4), &mut count))
}

#[tauri::command]
async fn reveal_in_explorer(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    #[cfg(target_os = "macos")]
    let status = std::process::Command::new("open").args(["-R", &path]).spawn();
    #[cfg(target_os = "windows")]
    let status = std::process::Command::new("explorer.exe")
        .arg(format!("/select,{path}"))
        .spawn();
    #[cfg(target_os = "linux")]
    let status = {
        let target = p.parent().unwrap_or(p);
        std::process::Command::new("xdg-open").arg(target).spawn()
    };
    let _ = p;
    status.map(|_| ()).map_err(|e| e.to_string())
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HexRow {
    offset: String,
    hex: String,
    ascii: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HexDump {
    rows: Vec<HexRow>,
    total_bytes: u64,
    shown_bytes: usize,
    truncated: bool,
}

#[tauri::command]
async fn read_file_hex(path: String, max_bytes: Option<usize>) -> Result<HexDump, String> {
    use std::io::Read;
    let p = Path::new(&path);
    let total_bytes = std::fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    let limit = max_bytes.unwrap_or(131_072);
    let file = std::fs::File::open(p).map_err(|e| format!("Failed to open file: {e}"))?;
    let mut buf = Vec::with_capacity(limit.min(total_bytes as usize));
    file.take(limit as u64)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Failed to read bytes: {e}"))?;

    let mut rows = Vec::with_capacity((buf.len() + 15) / 16);
    for (idx, chunk) in buf.chunks(16).enumerate() {
        let offset = format!("{:08X}", idx * 16);
        let mut hex = String::with_capacity(49);
        let mut ascii = String::with_capacity(16);
        for (j, &b) in chunk.iter().enumerate() {
            if j == 8 {
                hex.push(' ');
            }
            hex.push_str(&format!("{:02X} ", b));
            ascii.push(if (0x20..=0x7E).contains(&b) { b as char } else { '.' });
        }
        rows.push(HexRow {
            offset,
            hex: hex.trim_end().to_string(),
            ascii,
        });
    }
    let shown_bytes = buf.len();
    Ok(HexDump {
        rows,
        total_bytes,
        shown_bytes,
        truncated: total_bytes > shown_bytes as u64,
    })
}

#[tauri::command]
async fn pick_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    app.dialog().file().pick_folder(move |folder_path| {
        let _ = tx.send(folder_path);
    });
    let picked = rx.recv().map_err(|e| e.to_string())?;
    let Some(fp) = picked else {
        return Ok(None);
    };
    let path = fp.into_path().map_err(|e| e.to_string())?;
    Ok(Some(clean_os_path(&path)))
}

#[tauri::command]
async fn search_in_directory(
    dir: String,
    query: String,
    filters: String,
    include_subdirs: bool,
    match_case: bool,
    whole_word: bool,
    use_regex: bool,
    dot_all: bool,
    use_extended: bool,
) -> Result<Vec<DirSearchHit>, String> {
    let re = build_rust_regex(&query, match_case, whole_word, use_regex, dot_all, use_extended)?;
    let filter_list: Vec<String> = filters
        .split(|c: char| c == ';' || c == ',' || c.is_whitespace())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .collect();
    let mut files = Vec::new();
    collect_files_recursive(Path::new(&dir), include_subdirs, &filter_list, &mut files);

    let mut hits = Vec::new();
    for path in files {
        let Ok(bytes) = std::fs::read(&path) else { continue };
        if bytes.iter().take(512).any(|&b| b == 0) {
            continue;
        }
        let (_, content) = decode_bytes_auto(&bytes);
        let name = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        let clean_path = clean_os_path(&path);

        let mut line_starts = vec![0usize];
        for (idx, b) in content.bytes().enumerate() {
            if b == b'\n' {
                line_starts.push(idx + 1);
            }
        }

        for m in re.find_iter(&content) {
            let line_idx = match line_starts.binary_search(&m.start()) {
                Ok(i) => i,
                Err(i) => i.saturating_sub(1),
            };
            let start = line_starts[line_idx];
            let end = if line_idx + 1 < line_starts.len() {
                line_starts[line_idx + 1].saturating_sub(1)
            } else {
                content.len()
            };
            let line_text = content[start..end].trim_end_matches('\r').trim();
            let preview: String = line_text.chars().take(140).collect();
            let char_from = content[..m.start()].chars().count();
            let char_to = char_from + content[m.start()..m.end()].chars().count();
            hits.push(DirSearchHit {
                path: clean_path.clone(),
                name: name.clone(),
                line: line_idx + 1,
                from: char_from,
                to: char_to,
                line_text: preview,
            });
            if hits.len() >= 1500 {
                return Ok(hits);
            }
        }
    }
    Ok(hits)
}

#[tauri::command]
async fn replace_in_directory(
    dir: String,
    query: String,
    replacement: String,
    filters: String,
    include_subdirs: bool,
    match_case: bool,
    whole_word: bool,
    use_regex: bool,
    dot_all: bool,
    use_extended: bool,
) -> Result<DirReplaceResult, String> {
    let re = build_rust_regex(&query, match_case, whole_word, use_regex, dot_all, use_extended)?;
    let rep = if use_extended {
        unescape_extended_rust(&replacement)
    } else {
        replacement
    };
    let filter_list: Vec<String> = filters
        .split(|c: char| c == ';' || c == ',' || c.is_whitespace())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .collect();
    let mut files = Vec::new();
    collect_files_recursive(Path::new(&dir), include_subdirs, &filter_list, &mut files);

    let mut files_modified = 0usize;
    let mut total_replacements = 0usize;
    for path in files {
        let Ok(bytes) = std::fs::read(&path) else { continue };
        if bytes.iter().take(512).any(|&b| b == 0) {
            continue;
        }
        let (enc, content) = decode_bytes_auto(&bytes);
        let count = re.find_iter(&content).count();
        if count > 0 {
            let replaced = if use_regex {
                re.replace_all(&content, rep.as_str()).into_owned()
            } else {
                re.replace_all(&content, regex::NoExpand(rep.as_str())).into_owned()
            };
            let _ = write_file_internal(&path, &replaced, &enc);
            files_modified += 1;
            total_replacements += count;
        }
    }
    Ok(DirReplaceResult {
        files_modified,
        total_replacements,
    })
}

#[tauri::command]
async fn download_and_install_update(
    app: tauri::AppHandle,
    url: String,
    file_name: String,
    total_bytes: Option<u64>,
) -> Result<String, String> {
    if !url.starts_with("https://github.com/svendou/Editor--/")
        && !url.starts_with("https://objects.githubusercontent.com/")
        && !url.starts_with("https://release-assets.githubusercontent.com/")
    {
        return Err("Untrusted update URL".to_string());
    }
    let safe_name: String = file_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .collect();
    if safe_name.is_empty() {
        return Err("Invalid update filename".to_string());
    }
    let dest = std::env::temp_dir().join(&safe_name);
    let _ = std::fs::remove_file(&dest);
    let dest_str = dest.to_string_lossy().to_string();
    let total = total_bytes.unwrap_or(0);

    #[cfg(target_os = "windows")]
    let mut child = {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("curl.exe")
            .args(["-fsSL", "--ssl-no-revoke", "-o", &dest_str, &url])
            .creation_flags(0x08000000)
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .map_err(|e| format!("Download failed: {e}"))?
    };

    #[cfg(not(target_os = "windows"))]
    let mut child = std::process::Command::new("curl")
        .args(["-fSL", "-o", &dest_str, &url])
        .spawn()
        .map_err(|e| format!("Download failed: {e}"))?;

    let status = loop {
        let downloaded = std::fs::metadata(&dest).map(|m| m.len()).unwrap_or(0);
        if let Some(webview) = app.get_webview_window("main") {
            let js = format!(
                "window.__UPDATE_PROGRESS__ && window.__UPDATE_PROGRESS__({downloaded}, {total});"
            );
            let _ = webview.eval(&js);
        }
        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) => std::thread::sleep(std::time::Duration::from_millis(120)),
            Err(e) => return Err(format!("Download error: {e}")),
        }
    };

    if !status.success() {
        return Err("Download failed — please check network connection".to_string());
    }

    let final_size = std::fs::metadata(&dest).map(|m| m.len()).unwrap_or(total);
    if let Some(webview) = app.get_webview_window("main") {
        let js = format!(
            "window.__UPDATE_PROGRESS__ && window.__UPDATE_PROGRESS__({final_size}, {});",
            final_size.max(total)
        );
        let _ = webview.eval(&js);
    }

    #[cfg(target_os = "windows")]
    {
        let current_exe = std::env::current_exe()
            .map(|p| clean_os_path(&p))
            .unwrap_or_default();
        let esc_dest = dest_str.replace("'", "''");
        let esc_exe = current_exe.replace("'", "''");
        let ps_cmd = format!(
            "Start-Sleep -Milliseconds 600; $p = Start-Process -FilePath '{esc_dest}' -ArgumentList '/S' -Verb RunAs -PassThru -Wait; if ($p.ExitCode -eq 0 -and (Test-Path '{esc_exe}')) {{ Start-Process -FilePath '{esc_exe}' }}"
        );
        {
            use std::os::windows::process::CommandExt;
            std::process::Command::new("powershell.exe")
                .args([
                    "-NoProfile",
                    "-WindowStyle",
                    "Hidden",
                    "-Command",
                    &ps_cmd,
                ])
                .creation_flags(0x08000000)
                .stdout(std::process::Stdio::null())
                .stderr(std::process::Stdio::null())
                .spawn()
                .map_err(|e| format!("Failed to launch updater: {e}"))?;
        }
        app.exit(0);
        return Ok("Installing update and restarting…".to_string());
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dest_str)
            .spawn()
            .map_err(|e| format!("Failed to open DMG: {e}"))?;
        return Ok(format!("Downloaded {safe_name} — drag Editor-- to Applications"));
    }

    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("chmod")
            .args(["+x", &dest_str])
            .status();
        let _ = std::process::Command::new("xdg-open").arg(&dest_str).spawn();
        return Ok(format!("Downloaded update to {dest_str}"));
    }
}


#[tauri::command]
fn create_fs_entry(parent_dir: String, name: String, is_dir: bool) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.contains('/') || trimmed.contains('\\') || trimmed == "." || trimmed == ".." {
        return Err("Invalid file or folder name".to_string());
    }
    let target = Path::new(&parent_dir).join(trimmed);
    if target.exists() {
        return Err("Target already exists".to_string());
    }
    if is_dir {
        std::fs::create_dir_all(&target).map_err(|e| format!("Failed to create folder: {e}"))?;
    } else {
        std::fs::write(&target, b"").map_err(|e| format!("Failed to create file: {e}"))?;
    }
    Ok(clean_os_path(&target))
}

#[tauri::command]
fn rename_fs_entry(old_path: String, new_name: String) -> Result<String, String> {
    let trimmed = new_name.trim();
    if trimmed.is_empty() || trimmed.contains('/') || trimmed.contains('\\') || trimmed == "." || trimmed == ".." {
        return Err("Invalid name".to_string());
    }
    let src = Path::new(&old_path);
    let parent = src.parent().ok_or_else(|| "Invalid parent path".to_string())?;
    let dst = parent.join(trimmed);
    if dst.exists() {
        return Err("Target already exists".to_string());
    }
    std::fs::rename(src, &dst).map_err(|e| format!("Failed to rename: {e}"))?;
    Ok(clean_os_path(&dst))
}

#[tauri::command]
fn delete_fs_entry(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Ok(());
    }
    if p.is_dir() {
        std::fs::remove_dir_all(p).map_err(|e| format!("Failed to delete folder: {e}"))?;
    } else {
        std::fs::remove_file(p).map_err(|e| format!("Failed to delete file: {e}"))?;
    }
    Ok(())
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileChunk {
    text: String,
    offset: u64,
    length: usize,
    total_bytes: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LargeSearchHit {
    line: usize,
    byte_offset: u64,
    preview: String,
}

#[tauri::command]
async fn read_file_chunk(path: String, offset: u64, limit: Option<usize>) -> Result<FileChunk, String> {
    use std::io::{Read, Seek, SeekFrom};
    let p = Path::new(&path);
    let total_bytes = std::fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    let max_len = limit.unwrap_or(262_144).min(1_048_576);
    let safe_offset = offset.min(total_bytes);
    let mut file = std::fs::File::open(p).map_err(|e| format!("Failed to open file: {e}"))?;
    file.seek(SeekFrom::Start(safe_offset))
        .map_err(|e| format!("Failed to seek file: {e}"))?;
    let mut buf = Vec::with_capacity(max_len);
    file.take(max_len as u64)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Failed to read chunk: {e}"))?;
    let length = buf.len();
    let text = String::from_utf8_lossy(&buf).to_string();
    Ok(FileChunk {
        text,
        offset: safe_offset,
        length,
        total_bytes,
    })
}

#[tauri::command]
async fn search_large_file(
    path: String,
    query: String,
    match_case: bool,
    max_hits: Option<usize>,
) -> Result<Vec<LargeSearchHit>, String> {
    use std::io::{BufRead, BufReader};
    if query.is_empty() {
        return Ok(Vec::new());
    }
    let file = std::fs::File::open(Path::new(&path)).map_err(|e| format!("Failed to open file: {e}"))?;
    let mut reader = BufReader::with_capacity(131_072, file);
    let needle = if match_case { query.clone() } else { query.to_lowercase() };
    let cap = max_hits.unwrap_or(200).min(1000);
    let mut hits = Vec::new();
    let mut line_num = 0usize;
    let mut byte_offset = 0u64;
    let mut buf = Vec::with_capacity(1024);

    loop {
        buf.clear();
        let n = reader.read_until(b'\n', &mut buf).map_err(|e| format!("Read error: {e}"))?;
        if n == 0 {
            break;
        }
        line_num += 1;
        let line_str = String::from_utf8_lossy(&buf);
        let matched = if match_case {
            line_str.contains(&needle)
        } else {
            line_str.to_lowercase().contains(&needle)
        };
        if matched {
            let trimmed = line_str.trim_end_matches(&['\r', '\n'][..]);
            let preview: String = trimmed.chars().take(200).collect();
            hits.push(LargeSearchHit {
                line: line_num,
                byte_offset,
                preview,
            });
            if hits.len() >= cap {
                break;
            }
        }
        byte_offset += n as u64;
    }
    Ok(hits)
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GitStatusInfo {
    is_repo: bool,
    branch: String,
    root: String,
    files: std::collections::HashMap<String, String>,
}

fn run_git_cmd(dir: &Path, args: &[&str]) -> Option<String> {
    let mut cmd = std::process::Command::new("git");
    cmd.args(args).current_dir(dir);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let out = cmd.output().ok()?;
    if !out.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).to_string())
}

#[tauri::command]
async fn git_workspace_status(dir: String) -> Result<GitStatusInfo, String> {
    let p = Path::new(&dir);
    let mut empty = GitStatusInfo {
        is_repo: false,
        branch: String::new(),
        root: String::new(),
        files: std::collections::HashMap::new(),
    };
    if !p.exists() {
        return Ok(empty);
    }
    let Some(root_raw) = run_git_cmd(p, &["rev-parse", "--show-toplevel"]) else {
        return Ok(empty);
    };
    let root = root_raw.trim().replace('\\', "/");
    let branch = run_git_cmd(p, &["rev-parse", "--abbrev-ref", "HEAD"])
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    let mut files = std::collections::HashMap::new();
    if let Some(porcelain) = run_git_cmd(p, &["status", "--porcelain"]) {
        for line in porcelain.lines() {
            if line.len() < 4 {
                continue;
            }
            let code = &line[0..2];
            let mut rel = line[3..].trim().trim_matches('"').replace('\\', "/");
            if let Some(pos) = rel.rfind(" -> ") {
                rel = rel[pos + 4..].to_string();
            }
            let badge = if code == "??" {
                "U"
            } else if code.contains('A') {
                "A"
            } else if code.contains('D') {
                "D"
            } else {
                "M"
            };
            files.insert(rel.to_lowercase(), badge.to_string());
        }
    }
    empty.is_repo = true;
    empty.branch = branch;
    empty.root = root;
    empty.files = files;
    Ok(empty)
}

#[tauri::command]
async fn git_show_head(file_path: String) -> Result<String, String> {
    let p = Path::new(&file_path);
    let parent = p.parent().ok_or_else(|| "Invalid file path".to_string())?;
    let root_raw = run_git_cmd(parent, &["rev-parse", "--show-toplevel"])
        .ok_or_else(|| "File is not inside a Git repository".to_string())?;
    let root = root_raw.trim().replace('\\', "/");
    let norm_file = clean_os_path(p).replace('\\', "/");
    let rel = if norm_file.to_lowercase().starts_with(&root.to_lowercase()) {
        norm_file[root.len()..].trim_start_matches('/').to_string()
    } else {
        return Err("Unable to resolve path relative to Git root".to_string());
    };
    let spec = format!("HEAD:{rel}");
    run_git_cmd(Path::new(&root), &["show", &spec])
        .ok_or_else(|| "File not committed in Git HEAD yet".to_string())
}


#[derive(Serialize, Deserialize)]
struct WindowState {
    width: u32,
    height: u32,
    maximized: bool,
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ScriptRunResult {
    stdout: String,
    stderr: String,
    exit_code: i32,
    duration_ms: u64,
    runner: String,
}

#[tauri::command]
async fn run_script(language: String, code: String, cwd: Option<String>) -> Result<ScriptRunResult, String> {
    let start = std::time::Instant::now();
    let lang = language.to_lowercase();
    let (ext, prog_candidates): (&str, Vec<(&str, Vec<&str>)>) = if lang == "python" {
        #[cfg(target_os = "windows")]
        { ("py", vec![("python", vec![]), ("py", vec!["-3"])]) }
        #[cfg(not(target_os = "windows"))]
        { ("py", vec![("python3", vec![]), ("python", vec![])]) }
    } else if lang == "javascript" || lang == "typescript" {
        ("mjs", vec![("node", vec![])])
    } else if lang == "shell" {
        #[cfg(target_os = "windows")]
        { ("ps1", vec![("powershell.exe", vec!["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"])]) }
        #[cfg(not(target_os = "windows"))]
        { ("sh", vec![("bash", vec![]), ("sh", vec![])]) }
    } else {
        return Err(format!("Unsupported script language: {language} (supports Python, JavaScript, Shell)"));
    };

    let tmp_name = format!("editormm_run_{}.{}", std::process::id(), ext);
    let tmp_path = std::env::temp_dir().join(tmp_name);
    std::fs::write(&tmp_path, code.as_bytes()).map_err(|e| format!("Failed to write temp script: {e}"))?;
    let tmp_str = tmp_path.to_string_lossy().to_string();

    let mut last_err = String::from("No compatible runtime found in PATH");
    for (prog, prefix_args) in prog_candidates {
        let mut cmd = std::process::Command::new(prog);
        for a in &prefix_args {
            cmd.arg(a);
        }
        cmd.arg(&tmp_str);
        if let Some(ref dir) = cwd {
            let p = Path::new(dir);
            if p.is_dir() {
                cmd.current_dir(p);
            }
        }
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000);
        }
        match cmd.output() {
            Ok(out) => {
                let _ = std::fs::remove_file(&tmp_path);
                return Ok(ScriptRunResult {
                    stdout: String::from_utf8_lossy(&out.stdout).to_string(),
                    stderr: String::from_utf8_lossy(&out.stderr).to_string(),
                    exit_code: out.status.code().unwrap_or(-1),
                    duration_ms: start.elapsed().as_millis() as u64,
                    runner: prog.to_string(),
                });
            }
            Err(e) => {
                last_err = format!("Failed to run {prog}: {e}");
            }
        }
    }
    let _ = std::fs::remove_file(&tmp_path);
    Err(last_err)
}

fn decode_base64_simple(input: &str) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let mut buf = 0u32;
    let mut bits = 0u32;
    for b in input.bytes() {
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            b'=' | b'\r' | b'\n' | b' ' => continue,
            _ => return Err("Invalid base64 character".to_string()),
        };
        buf = (buf << 6) | (val as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xff) as u8);
        }
    }
    Ok(out)
}

#[tauri::command]
fn save_binary_asset(base_dir: String, rel_dir: String, file_name: String, base64_data: String) -> Result<String, String> {
    let safe_name: String = file_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .collect();
    if safe_name.is_empty() {
        return Err("Invalid asset filename".to_string());
    }
    let bytes = decode_base64_simple(&base64_data)?;
    let target_dir = Path::new(&base_dir).join(&rel_dir);
    std::fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create assets dir: {e}"))?;
    let target = target_dir.join(&safe_name);
    std::fs::write(&target, bytes).map_err(|e| format!("Failed to write asset: {e}"))?;
    Ok(format!("{rel_dir}/{safe_name}"))
}


fn encode_base64_simple(data: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((data.len() + 2) / 3 * 4);
    for chunk in data.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((n >> 6) & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(n & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

#[tauri::command]
async fn read_image_data_url(base_dir: String, rel_path: String) -> Result<String, String> {
    let trimmed = rel_path.trim().replace('\\', "/");
    if trimmed.is_empty() || trimmed.contains("..") {
        return Err("Invalid relative image path".to_string());
    }
    let full = Path::new(&base_dir).join(&trimmed);
    let meta = std::fs::metadata(&full).map_err(|e| format!("Image not found: {e}"))?;
    if meta.len() > 15_000_000 {
        return Err("Image too large (>15MB)".to_string());
    }
    let bytes = std::fs::read(&full).map_err(|e| format!("Failed to read image: {e}"))?;
    let ext = full
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("png")
        .to_ascii_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "bmp" => "image/bmp",
        _ => "image/png",
    };
    Ok(format!("data:{mime};base64,{}", encode_base64_simple(&bytes)))
}

#[tauri::command]
async fn open_new_window(app: tauri::AppHandle, file_path: Option<String>) -> Result<(), String> {
    let ts = std::time::SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let label = format!("win-{ts}");
    let url = match file_path {
        Some(p) if !p.trim().is_empty() => {
            let mut enc = String::new();
            for b in p.bytes() {
                if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
                    enc.push(b as char);
                } else {
                    enc.push_str(&format!("%{:02X}", b));
                }
            }
            tauri::WebviewUrl::App(format!("index.html?open={enc}").into())
        }
        _ => tauri::WebviewUrl::App("index.html".into()),
    };
    tauri::WebviewWindowBuilder::new(&app, label, url)
        .title("Editor--")
        .inner_size(1120.0, 720.0)
        .min_inner_size(640.0, 420.0)
        .decorations(false)
        .build()
        .map_err(|e| format!("Failed to open window: {e}"))?;
    Ok(())
}

fn main() {
    let initial_files: Vec<String> = std::env::args()
        .skip(1)
        .filter_map(|arg| {
            let p = Path::new(&arg);
            if p.is_file() {
                let canon = p.canonicalize().unwrap_or_else(|_| p.to_path_buf());
                Some(clean_os_path(&canon))
            } else {
                None
            }
        })
        .collect();

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(webview) = app.get_webview_window("main") {
                let _ = webview.unminimize();
                let _ = webview.set_focus();
            }
            for arg in argv.into_iter().skip(1) {
                let p = Path::new(&arg);
                if p.is_file() {
                    let canon = p.canonicalize().unwrap_or_else(|_| p.to_path_buf());
                    dispatch_open_path(app, &clean_os_path(&canon));
                }
            }
        }))
        .manage(PendingFiles(Mutex::new(initial_files)))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if let (Ok(dir), Some(win)) = (app.path().app_data_dir(), app.get_webview_window("main")) {
                let state_path = dir.join("window-state.json");
                if let Ok(raw) = std::fs::read_to_string(&state_path) {
                    if let Ok(st) = serde_json::from_str::<WindowState>(&raw) {
                        if st.width >= 600 && st.height >= 400 && st.width <= 4096 && st.height <= 2560 {
                            let _ = win.set_size(tauri::Size::Physical(tauri::PhysicalSize::new(st.width, st.height)));
                        }
                        if st.maximized {
                            let _ = win.maximize();
                        }
                    }
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                for path in paths {
                    if path.is_file() {
                        dispatch_open_path(window.app_handle(), &clean_os_path(&path));
                    }
                }
            } else if let tauri::WindowEvent::CloseRequested { .. } = event {
                if let Ok(dir) = window.app_handle().path().app_data_dir() {
                    let _ = std::fs::create_dir_all(&dir);
                    if let Ok(sz) = window.inner_size() {
                        let maximized = window.is_maximized().unwrap_or(false);
                        let st = WindowState {
                            width: sz.width,
                            height: sz.height,
                            maximized,
                        };
                        if let Ok(json) = serde_json::to_string(&st) {
                            let _ = std::fs::write(dir.join("window-state.json"), json);
                        }
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_startup_files,
            pick_and_open_file,
            open_file_by_path,
            reopen_file_with_encoding,
            get_file_mtime,
            save_file,
            save_file_as,
            open_external_url,
            set_window_title,
            window_start_dragging,
            window_minimize,
            window_toggle_maximize,
            window_close,
            list_directory_tree,
            reveal_in_explorer,
            read_file_hex,
            create_fs_entry,
            rename_fs_entry,
            delete_fs_entry,
            read_file_chunk,
            search_large_file,
            git_workspace_status,
            git_show_head,
            run_script,
            save_binary_asset,
            read_image_data_url,
            open_new_window,
            pick_folder,
            search_in_directory,
            replace_in_directory,
            download_and_install_update,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Editor--");

    app.run(|_app_handle, _event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            for url in urls {
                if let Ok(path) = url.to_file_path() {
                    if path.is_file() {
                        let path_str = clean_os_path(&path);
                        if let Some(state) = _app_handle.try_state::<PendingFiles>() {
                            if let Ok(mut pending) = state.0.lock() {
                                pending.push(path_str.clone());
                            }
                        }
                        dispatch_open_path(_app_handle, &path_str);
                    }
                }
            }
        }
    });
}
