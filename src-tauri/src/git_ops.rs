use crate::fs_ops::clean_os_path;
use serde::Serialize;
use std::path::Path;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusInfo {
    is_repo: bool,
    branch: String,
    root: String,
    files: std::collections::HashMap<String, String>,
}

pub fn run_git_cmd(dir: &Path, args: &[&str]) -> Option<String> {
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
pub async fn git_workspace_status(dir: String) -> Result<GitStatusInfo, String> {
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
pub async fn git_show_head(file_path: String) -> Result<String, String> {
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


