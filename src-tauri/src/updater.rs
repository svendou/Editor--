#[cfg(target_os = "windows")]
use crate::fs_ops::clean_os_path;
use tauri::Manager;

#[tauri::command]
pub async fn download_and_install_update(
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


