use std::io::Write;
use std::process::{Command, Stdio};

fn validate_target(target: &str) -> Result<String, String> {
    let t = target.trim();
    if t.is_empty()
        || t.len() > 128
        || !t
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | '@'))
    {
        return Err("Invalid SSH target (use user@host or SSH config alias)".to_string());
    }
    Ok(t.to_string())
}

fn posix_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "'\\''"))
}

fn build_ssh_cmd(target: &str, port: Option<u16>, remote_cmd: &str) -> Command {
    let mut cmd = Command::new("ssh");
    cmd.args([
        "-o",
        "BatchMode=yes",
        "-o",
        "StrictHostKeyChecking=accept-new",
        "-o",
        "ConnectTimeout=8",
    ]);
    if let Some(p) = port {
        if p > 0 {
            cmd.args(["-p", &p.to_string()]);
        }
    }
    cmd.arg(target).arg(remote_cmd);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd
}

#[tauri::command]
pub async fn ssh_list_dir(
    target: String,
    remote_dir: String,
    port: Option<u16>,
) -> Result<Vec<String>, String> {
    let tgt = validate_target(&target)?;
    let dir = if remote_dir.trim().is_empty() {
        ".".to_string()
    } else {
        remote_dir.trim().to_string()
    };
    let remote_cmd = format!("ls -1p -- {} 2>/dev/null | head -n 200", posix_quote(&dir));
    let out = build_ssh_cmd(&tgt, port, &remote_cmd)
        .output()
        .map_err(|e| format!("Failed to launch ssh: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            "SSH directory listing failed".to_string()
        } else {
            err
        });
    }
    let list = String::from_utf8_lossy(&out.stdout)
        .lines()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    Ok(list)
}

#[tauri::command]
pub async fn ssh_read_file(
    target: String,
    remote_path: String,
    port: Option<u16>,
) -> Result<String, String> {
    let tgt = validate_target(&target)?;
    let p = remote_path.trim();
    if p.is_empty() {
        return Err("Remote path is required".to_string());
    }
    let remote_cmd = format!("cat -- {}", posix_quote(p));
    let out = build_ssh_cmd(&tgt, port, &remote_cmd)
        .output()
        .map_err(|e| format!("Failed to launch ssh: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            "SSH read failed".to_string()
        } else {
            err
        });
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

#[tauri::command]
pub async fn ssh_write_file(
    target: String,
    remote_path: String,
    content: String,
    port: Option<u16>,
) -> Result<(), String> {
    let tgt = validate_target(&target)?;
    let p = remote_path.trim();
    if p.is_empty() {
        return Err("Remote path is required".to_string());
    }
    let remote_cmd = format!("cat > {}", posix_quote(p));
    let mut child = build_ssh_cmd(&tgt, port, &remote_cmd)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to launch ssh: {e}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin
            .write_all(content.as_bytes())
            .map_err(|e| format!("Failed to send content: {e}"))?;
    }
    let out = child
        .wait_with_output()
        .map_err(|e| format!("SSH write failed: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            "SSH write failed".to_string()
        } else {
            err
        });
    }
    Ok(())
}

#[tauri::command]
pub async fn ssh_tail_file(
    target: String,
    remote_path: String,
    lines: Option<usize>,
    port: Option<u16>,
) -> Result<String, String> {
    let tgt = validate_target(&target)?;
    let p = remote_path.trim();
    if p.is_empty() {
        return Err("Remote path is required".to_string());
    }
    let n = lines.unwrap_or(200).clamp(10, 5000);
    let remote_cmd = format!("tail -n {n} -- {}", posix_quote(p));
    let out = build_ssh_cmd(&tgt, port, &remote_cmd)
        .output()
        .map_err(|e| format!("Failed to launch ssh: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            "SSH tail failed".to_string()
        } else {
            err
        });
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}
