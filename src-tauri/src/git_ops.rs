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

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitCommitEntry {
    pub hash: String,
    pub short_hash: String,
    pub date: String,
    pub author: String,
    pub message: String,
}

#[tauri::command]
pub async fn git_file_history(file_path: String, limit: Option<usize>) -> Result<Vec<GitCommitEntry>, String> {
    let p = Path::new(&file_path);
    let parent = p.parent().ok_or_else(|| "Invalid file path".to_string())?;
    let top = run_git_cmd(parent, &["rev-parse", "--show-toplevel"])
        .ok_or_else(|| "Not inside a Git repository".to_string())?;
    let norm_top = top.replace('\\', "/").trim_end_matches('/').to_string();
    let norm_file = clean_os_path(p).replace('\\', "/");
    let rel = norm_file
        .strip_prefix(&format!("{norm_top}/"))
        .ok_or_else(|| "File is outside repository".to_string())?;
    let n = limit.unwrap_or(20).clamp(1, 50).to_string();
    let out = run_git_cmd(
        Path::new(&top),
        &[
            "log",
            "-n",
            &n,
            "--date=short",
            "--pretty=format:%H%x1f%h%x1f%ad%x1f%an%x1f%s",
            "--",
            rel,
        ],
    )
    .unwrap_or_default();
    let mut entries = Vec::new();
    for line in out.lines() {
        let parts: Vec<&str> = line.split('\x1f').collect();
        if parts.len() >= 5 {
            entries.push(GitCommitEntry {
                hash: parts[0].to_string(),
                short_hash: parts[1].to_string(),
                date: parts[2].to_string(),
                author: parts[3].to_string(),
                message: parts[4..].join(" "),
            });
        }
    }
    Ok(entries)
}

#[tauri::command]
pub async fn git_show_commit(file_path: String, commit: String) -> Result<String, String> {
    let c = commit.trim();
    if c.is_empty() || c.len() > 64 || !c.chars().all(|ch| ch.is_ascii_hexdigit()) {
        return Err("Invalid commit hash".to_string());
    }
    let p = Path::new(&file_path);
    let parent = p.parent().ok_or_else(|| "Invalid file path".to_string())?;
    let top = run_git_cmd(parent, &["rev-parse", "--show-toplevel"])
        .ok_or_else(|| "Not inside a Git repository".to_string())?;
    let norm_top = top.replace('\\', "/").trim_end_matches('/').to_string();
    let norm_file = clean_os_path(p).replace('\\', "/");
    let rel = norm_file
        .strip_prefix(&format!("{norm_top}/"))
        .ok_or_else(|| "File is outside repository".to_string())?;
    let spec = format!("{c}:{rel}");
    run_git_cmd(Path::new(&top), &["show", &spec])
        .ok_or_else(|| format!("Failed to read {spec} from Git"))
}
