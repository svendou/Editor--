use serde::Serialize;
use std::path::Path;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HexRow {
    offset: String,
    hex: String,
    ascii: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HexDump {
    rows: Vec<HexRow>,
    total_bytes: u64,
    shown_bytes: usize,
    truncated: bool,
}

#[tauri::command]
pub async fn read_file_hex(path: String, max_bytes: Option<usize>) -> Result<HexDump, String> {
    use std::io::Read;
    let p = Path::new(&path);
    let total_bytes = std::fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    let limit = max_bytes.unwrap_or(131_072);
    let file = std::fs::File::open(p).map_err(|e| format!("Failed to open file: {e}"))?;
    let mut buf = Vec::with_capacity(limit.min(total_bytes as usize));
    file.take(limit as u64)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Failed to read bytes: {e}"))?;

    let mut rows = Vec::with_capacity((buf.len() + 15) / 16);
    for (idx, chunk) in buf.chunks(16).enumerate() {
        let offset = format!("{:08X}", idx * 16);
        let mut hex = String::with_capacity(49);
        let mut ascii = String::with_capacity(16);
        for (j, &b) in chunk.iter().enumerate() {
            if j == 8 {
                hex.push(' ');
            }
            hex.push_str(&format!("{:02X} ", b));
            ascii.push(if (0x20..=0x7E).contains(&b) { b as char } else { '.' });
        }
        rows.push(HexRow {
            offset,
            hex: hex.trim_end().to_string(),
            ascii,
        });
    }
    let shown_bytes = buf.len();
    Ok(HexDump {
        rows,
        total_bytes,
        shown_bytes,
        truncated: total_bytes > shown_bytes as u64,
    })
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileChunk {
    text: String,
    offset: u64,
    length: usize,
    total_bytes: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LargeSearchHit {
    line: usize,
    byte_offset: u64,
    preview: String,
}

#[tauri::command]
pub async fn read_file_chunk(path: String, offset: u64, limit: Option<usize>) -> Result<FileChunk, String> {
    use std::io::{Read, Seek, SeekFrom};
    let p = Path::new(&path);
    let total_bytes = std::fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    let max_len = limit.unwrap_or(262_144).min(1_048_576);
    let safe_offset = offset.min(total_bytes);
    let mut file = std::fs::File::open(p).map_err(|e| format!("Failed to open file: {e}"))?;
    file.seek(SeekFrom::Start(safe_offset))
        .map_err(|e| format!("Failed to seek file: {e}"))?;
    let mut buf = Vec::with_capacity(max_len);
    file.take(max_len as u64)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Failed to read chunk: {e}"))?;
    let length = buf.len();
    let text = String::from_utf8_lossy(&buf).to_string();
    Ok(FileChunk {
        text,
        offset: safe_offset,
        length,
        total_bytes,
    })
}

#[tauri::command]
pub async fn search_large_file(
    path: String,
    query: String,
    match_case: bool,
    max_hits: Option<usize>,
) -> Result<Vec<LargeSearchHit>, String> {
    use std::io::{BufRead, BufReader};
    if query.is_empty() {
        return Ok(Vec::new());
    }
    let file = std::fs::File::open(Path::new(&path)).map_err(|e| format!("Failed to open file: {e}"))?;
    let mut reader = BufReader::with_capacity(131_072, file);
    let needle = if match_case { query.clone() } else { query.to_lowercase() };
    let cap = max_hits.unwrap_or(200).min(1000);
    let mut hits = Vec::new();
    let mut line_num = 0usize;
    let mut byte_offset = 0u64;
    let mut buf = Vec::with_capacity(1024);

    loop {
        buf.clear();
        let n = reader.read_until(b'\n', &mut buf).map_err(|e| format!("Read error: {e}"))?;
        if n == 0 {
            break;
        }
        line_num += 1;
        let line_str = String::from_utf8_lossy(&buf);
        let matched = if match_case {
            line_str.contains(&needle)
        } else {
            line_str.to_lowercase().contains(&needle)
        };
        if matched {
            let trimmed = line_str.trim_end_matches(&['\r', '\n'][..]);
            let preview: String = trimmed.chars().take(200).collect();
            hits.push(LargeSearchHit {
                line: line_num,
                byte_offset,
                preview,
            });
            if hits.len() >= cap {
                break;
            }
        }
        byte_offset += n as u64;
    }
    Ok(hits)
}


