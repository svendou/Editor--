use crate::fs_ops::{clean_os_path, decode_bytes_auto, write_file_internal};
use serde::Serialize;
use std::path::Path;

pub struct DirSearchHit {
    path: String,
    name: String,
    line: usize,
    from: usize,
    to: usize,
    line_text: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirReplaceResult {
    files_modified: usize,
    total_replacements: usize,
}

pub fn unescape_extended_rust(s: &str) -> String {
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

pub fn build_rust_regex(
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

pub fn matches_filter(file_name: &str, filters: &[String]) -> bool {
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

pub fn collect_files_recursive(dir: &Path, include_subdirs: bool, filters: &[String], out: &mut Vec<std::path::PathBuf>) {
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

#[tauri::command]
pub async fn search_in_directory(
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
pub async fn replace_in_directory(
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

