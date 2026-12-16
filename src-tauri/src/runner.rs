use serde::Serialize;
use std::path::Path;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScriptRunResult {
    stdout: String,
    stderr: String,
    exit_code: i32,
    duration_ms: u64,
    runner: String,
}

#[tauri::command]
pub async fn run_script(language: String, code: String, cwd: Option<String>) -> Result<ScriptRunResult, String> {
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

