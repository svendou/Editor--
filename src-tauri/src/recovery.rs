use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::time::UNIX_EPOCH;
use tauri::Manager;

const MAX_DRAFT_BYTES: usize = 20 * 1024 * 1024;

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryDraft {
    pub id: String,
    pub title: String,
    pub content: String,
    pub language: String,
    pub eol: String,
    pub encoding: String,
    pub updated_at: u64,
}

fn recovery_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?
        .join("recovery");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create recovery dir: {e}"))?;
    Ok(dir)
}

fn safe_draft_name(id: &str) -> Result<String, String> {
    let clean: String = id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
        .take(64)
        .collect();
    if clean.is_empty() {
        return Err("Invalid draft id".to_string());
    }
    Ok(format!("draft_{clean}.json"))
}

#[tauri::command]
pub async fn save_recovery_draft(
    app: tauri::AppHandle,
    id: String,
    title: String,
    content: String,
    language: String,
    eol: String,
    encoding: String,
) -> Result<(), String> {
    if content.len() > MAX_DRAFT_BYTES {
        return Err("Draft exceeds 20MB recovery limit".to_string());
    }
    let dir = recovery_dir(&app)?;
    let fname = safe_draft_name(&id)?;
    let now = std::time::SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    let draft = RecoveryDraft {
        id,
        title,
        content,
        language,
        eol,
        encoding,
        updated_at: now,
    };
    let json = serde_json::to_string(&draft).map_err(|e| format!("Serialize error: {e}"))?;
    let target = dir.join(&fname);
    let tmp = dir.join(format!("{fname}.tmp"));
    std::fs::write(&tmp, json).map_err(|e| format!("Write error: {e}"))?;
    std::fs::rename(&tmp, &target).map_err(|e| format!("Rename error: {e}"))?;
    Ok(())
}

#[tauri::command]
pub async fn load_recovery_drafts(app: tauri::AppHandle) -> Result<Vec<RecoveryDraft>, String> {
    let dir = recovery_dir(&app)?;
    let mut drafts = Vec::new();
    let entries = match std::fs::read_dir(&dir) {
        Ok(rd) => rd,
        Err(_) => return Ok(drafts),
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        if let Ok(raw) = std::fs::read_to_string(&p) {
            if let Ok(draft) = serde_json::from_str::<RecoveryDraft>(&raw) {
                drafts.push(draft);
            }
        }
    }
    drafts.sort_by_key(|d| d.updated_at);
    Ok(drafts)
}

#[tauri::command]
pub async fn delete_recovery_draft(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let dir = recovery_dir(&app)?;
    let fname = safe_draft_name(&id)?;
    let target = dir.join(fname);
    if target.exists() {
        let _ = std::fs::remove_file(target);
    }
    Ok(())
}

#[tauri::command]
pub async fn clear_recovery_drafts(app: tauri::AppHandle) -> Result<(), String> {
    let dir = recovery_dir(&app)?;
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file() {
                let _ = std::fs::remove_file(p);
            }
        }
    }
    Ok(())
}
