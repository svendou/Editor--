#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod dir_search;
mod fs_ops;
mod git_ops;
mod large_file;
mod recovery;
mod remote_ssh;
mod runner;
mod updater;

use crate::fs_ops::clean_os_path;
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;
use std::time::UNIX_EPOCH;
use tauri::Manager;

struct PendingFiles(Mutex<Vec<String>>);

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
fn window_is_maximized(window: tauri::WebviewWindow) -> Result<bool, String> {
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_close(window: tauri::WebviewWindow) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}


#[derive(Serialize, Deserialize)]
struct WindowState {
    width: u32,
    height: u32,
    maximized: bool,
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
            let candidate = if let Some((base, line_part)) = arg.rsplit_once(':') {
                if !base.is_empty() && line_part.chars().all(|c| c.is_ascii_digit()) && Path::new(base).is_file() {
                    base
                } else {
                    arg.as_str()
                }
            } else {
                arg.as_str()
            };
            let p = Path::new(candidate);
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
            set_window_title,
            window_start_dragging,
            window_minimize,
            window_toggle_maximize,
            window_is_maximized,
            window_close,
            open_new_window,
            fs_ops::pick_and_open_file,
            fs_ops::open_file_by_path,
            fs_ops::reopen_file_with_encoding,
            fs_ops::get_file_mtime,
            fs_ops::save_file,
            fs_ops::save_file_as,
            fs_ops::open_external_url,
            fs_ops::list_directory_tree,
            fs_ops::reveal_in_explorer,
            fs_ops::pick_folder,
            fs_ops::create_fs_entry,
            fs_ops::rename_fs_entry,
            fs_ops::delete_fs_entry,
            fs_ops::save_binary_asset,
            fs_ops::read_image_data_url,
            dir_search::search_in_directory,
            dir_search::replace_in_directory,
            large_file::read_file_hex,
            large_file::read_file_chunk,
            large_file::search_large_file,
            git_ops::git_workspace_status,
            git_ops::git_show_head,
            git_ops::git_file_history,
            git_ops::git_show_commit,
            runner::run_script,
            updater::download_and_install_update,
            recovery::save_recovery_draft,
            recovery::load_recovery_drafts,
            recovery::delete_recovery_draft,
            recovery::clear_recovery_drafts,
            remote_ssh::ssh_list_dir,
            remote_ssh::ssh_read_file,
            remote_ssh::ssh_write_file,
            remote_ssh::ssh_tail_file,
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
