#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::path::Path;
use std::sync::Mutex;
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
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SavedFile {
    path: String,
    name: String,
}

fn read_file_internal(path: &Path) -> Result<OpenedFile, String> {
    let bytes = std::fs::read(path).map_err(|e| format!("Failed to read file: {e}"))?;
    let (encoding, raw_text) = if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        (
            "UTF-8 BOM".to_string(),
            String::from_utf8_lossy(&bytes[3..]).into_owned(),
        )
    } else {
        match String::from_utf8(bytes.clone()) {
            Ok(s) => ("UTF-8".to_string(), s),
            Err(_) => (
                "UTF-8 (Lossy)".to_string(),
                String::from_utf8_lossy(&bytes).into_owned(),
            ),
        }
    };

    let line_ending = if raw_text.contains("\r\n") {
        "CRLF"
    } else if raw_text.contains('\r') {
        "CR"
    } else {
        "LF"
    }
    .to_string();

    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "Untitled".to_string());

    let clean_path = {
        let s = path.to_string_lossy().to_string();
        s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
    };

    Ok(OpenedFile {
        path: clean_path,
        name,
        content: raw_text,
        encoding,
        line_ending,
    })
}

fn write_file_internal(path: &Path, content: &str, encoding: &str) -> Result<(), String> {
    let mut data: Vec<u8> = Vec::with_capacity(content.len() + 3);
    if encoding == "UTF-8 BOM" {
        data.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
    }
    data.extend_from_slice(content.as_bytes());
    std::fs::write(path, data).map_err(|e| format!("Failed to write file: {e}"))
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
    read_file_internal(&path).map(Some)
}

#[tauri::command]
async fn open_file_by_path(path: String) -> Result<OpenedFile, String> {
    read_file_internal(Path::new(&path))
}

#[tauri::command]
async fn save_file(path: String, content: String, encoding: Option<String>) -> Result<(), String> {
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
    write_file_internal(&path, &content, enc)?;
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "Untitled".to_string());
    Ok(Some(SavedFile {
        path: path.to_string_lossy().to_string(),
        name,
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
    let status = std::process::Command::new("cmd")
        .args(["/C", "start", "", &url])
        .spawn();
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

#[tauri::command]
async fn download_and_install_update(
    app: tauri::AppHandle,
    url: String,
    file_name: String,
) -> Result<String, String> {
    if !url.starts_with("https://github.com/svendou/NotepadForMac/")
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
    let dest_str = dest.to_string_lossy().to_string();

    #[cfg(target_os = "windows")]
    let output = std::process::Command::new("curl.exe")
        .args(["-fSL", "--ssl-no-revoke", "-o", &dest_str, &url])
        .output()
        .map_err(|e| format!("Download failed: {e}"))?;

    #[cfg(not(target_os = "windows"))]
    let output = std::process::Command::new("curl")
        .args(["-fSL", "-o", &dest_str, &url])
        .output()
        .map_err(|e| format!("Download failed: {e}"))?;

    if !output.status.success() {
        return Err(format!(
            "Download failed: {}",
            String::from_utf8_lossy(&output.stderr)
        ));
    }

    #[cfg(target_os = "windows")]
    {
        let current_exe = std::env::current_exe()
            .map(|p| {
                let s = p.to_string_lossy().to_string();
                s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
            })
            .unwrap_or_default();
        let esc_dest = dest_str.replace(''', "''");
        let esc_exe = current_exe.replace(''', "''");
        let ps_cmd = format!(
            "Start-Sleep -Milliseconds 600; $p = Start-Process -FilePath '{esc_dest}' -ArgumentList '/S' -Verb RunAs -PassThru -Wait; if ($p.ExitCode -eq 0 -and (Test-Path '{esc_exe}')) {{ Start-Process -FilePath '{esc_exe}' }}"
        );
        std::process::Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-WindowStyle",
                "Hidden",
                "-Command",
                &ps_cmd,
            ])
            .spawn()
            .map_err(|e| format!("Failed to launch updater: {e}"))?;
        app.exit(0);
        return Ok("Installing update and restarting…".to_string());
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dest_str)
            .spawn()
            .map_err(|e| format!("Failed to open DMG: {e}"))?;
        let _ = app;
        return Ok(format!("Downloaded {safe_name} — drag Editor-- to Applications"));
    }

    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("chmod")
            .args(["+x", &dest_str])
            .status();
        let _ = std::process::Command::new("xdg-open").arg(&dest_str).spawn();
        let _ = app;
        return Ok(format!("Downloaded update to {dest_str}"));
    }
}

fn main() {
    let initial_files: Vec<String> = std::env::args()
        .skip(1)
        .filter_map(|arg| {
            let p = Path::new(&arg);
            if p.is_file() {
                Some({
                    let s = p
                        .canonicalize()
                        .unwrap_or_else(|_| p.to_path_buf())
                        .to_string_lossy()
                        .to_string();
                    s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
                })
            } else {
                None
            }
        })
        .collect();

    let app = tauri::Builder::default()
        .manage(PendingFiles(Mutex::new(initial_files)))
        .plugin(tauri_plugin_dialog::init())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                for path in paths {
                    if path.is_file() {
                        dispatch_open_path(window.app_handle(), &path.to_string_lossy());
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_startup_files,
            pick_and_open_file,
            open_file_by_path,
            save_file,
            save_file_as,
            open_external_url,
            set_window_title,
            window_start_dragging,
            window_minimize,
            window_toggle_maximize,
            window_close,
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
                        let path_str = path.to_string_lossy().to_string();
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
