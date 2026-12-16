use chardetng::EncodingDetector;
use encoding_rs::Encoding;
use serde::Serialize;
use std::path::Path;
use std::time::UNIX_EPOCH;
use tauri_plugin_dialog::DialogExt;

pub struct OpenedFile {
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
pub struct SavedFile {
    path: String,
    name: String,
    mtime: u64,
}

pub fn clean_os_path(path: &Path) -> String {
    let s = path.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
}

pub fn file_mtime_ms(path: &Path) -> u64 {
    std::fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn normalize_encoding_label(name: &str) -> String {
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

pub fn decode_bytes_auto(bytes: &[u8]) -> (String, String) {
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

pub fn decode_bytes_with(bytes: &[u8], encoding_label: &str) -> (String, String) {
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

pub fn encode_text(content: &str, encoding_label: &str) -> Vec<u8> {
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

pub fn read_file_internal(path: &Path, force_encoding: Option<&str>) -> Result<OpenedFile, String> {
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

pub fn write_file_internal(path: &Path, content: &str, encoding: &str) -> Result<u64, String> {
    let data = encode_text(content, encoding);
    std::fs::write(path, data).map_err(|e| format!("Failed to write file: {e}"))?;
    Ok(file_mtime_ms(path))
}


#[tauri::command]
pub async fn pick_and_open_file(app: tauri::AppHandle) -> Result<Option<OpenedFile>, String> {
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
pub async fn open_file_by_path(path: String) -> Result<OpenedFile, String> {
    read_file_internal(Path::new(&path), None)
}

#[tauri::command]
pub async fn reopen_file_with_encoding(path: String, encoding: String) -> Result<OpenedFile, String> {
    read_file_internal(Path::new(&path), Some(&encoding))
}

#[tauri::command]
pub async fn get_file_mtime(path: String) -> Result<u64, String> {
    Ok(file_mtime_ms(Path::new(&path)))
}

#[tauri::command]
pub async fn save_file(path: String, content: String, encoding: Option<String>) -> Result<u64, String> {
    let enc = encoding.as_deref().unwrap_or("UTF-8");
    write_file_internal(Path::new(&path), &content, enc)
}

#[tauri::command]
pub async fn save_file_as(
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
pub async fn open_external_url(url: String) -> Result<(), String> {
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


pub struct TreeEntry {
    name: String,
    path: String,
    is_dir: bool,
    children: Vec<TreeEntry>,
}

pub fn build_tree(dir: &Path, depth: usize, max_depth: usize, count: &mut usize) -> Vec<TreeEntry> {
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
pub async fn list_directory_tree(dir: String, max_depth: Option<usize>) -> Result<Vec<TreeEntry>, String> {
    let mut count = 0usize;
    Ok(build_tree(Path::new(&dir), 0, max_depth.unwrap_or(4), &mut count))
}

#[tauri::command]
pub async fn reveal_in_explorer(path: String) -> Result<(), String> {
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

#[tauri::command]
pub async fn pick_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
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
pub fn create_fs_entry(parent_dir: String, name: String, is_dir: bool) -> Result<String, String> {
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
pub fn rename_fs_entry(old_path: String, new_name: String) -> Result<String, String> {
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
pub fn delete_fs_entry(path: String) -> Result<(), String> {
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

pub fn decode_base64_simple(input: &str) -> Result<Vec<u8>, String> {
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
pub fn save_binary_asset(base_dir: String, rel_dir: String, file_name: String, base64_data: String) -> Result<String, String> {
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


pub fn encode_base64_simple(data: &[u8]) -> String {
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
pub async fn read_image_data_url(base_dir: String, rel_path: String) -> Result<String, String> {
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

