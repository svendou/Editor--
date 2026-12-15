export interface DocSymbol {
  name: string
  kind: string
  line: number
}

export function extractSymbols(content: string, language: string): DocSymbol[] {
  const lines = content.split(/\r\n|\r|\n/)
  const symbols: DocSymbol[] = []
  const maxLines = Math.min(lines.length, 15000)

  for (let i = 0; i < maxLines; i++) {
    const line = lines[i]
    const ln = i + 1

    if (language === 'Markdown') {
      const m = line.match(/^(#{1,4})\s+(.+?)\s*#*$/)
      if (m) symbols.push({ name: m[2].trim(), kind: `H${m[1].length}`, line: ln })
      continue
    }

    if (language === 'YAML') {
      const m = line.match(/^([A-Za-z0-9_.-]+)\s*:(?:\s|$)/)
      if (m) symbols.push({ name: m[1], kind: 'key', line: ln })
      continue
    }

    if (language === 'JSON') {
      const m = line.match(/^\s{0,2}"([^"]+)"\s*:/)
      if (m) symbols.push({ name: m[1], kind: 'key', line: ln })
      continue
    }

    if (language === 'TOML / INI') {
      const m = line.match(/^\s*\[+([^\]]+)\]+/)
      if (m) symbols.push({ name: m[1].trim(), kind: 'sec', line: ln })
      continue
    }

    if (language === 'Python') {
      const cls = line.match(/^\s*class\s+([A-Za-z_]\w*)/)
      if (cls) { symbols.push({ name: cls[1], kind: 'class', line: ln }); continue }
      const fn = line.match(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/)
      if (fn) { symbols.push({ name: fn[1], kind: 'def', line: ln }); continue }
      continue
    }

    if (language === 'Rust') {
      const fn = line.match(/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)/)
      if (fn) { symbols.push({ name: fn[1], kind: 'fn', line: ln }); continue }
      const ty = line.match(/^\s*(?:pub(?:\([^)]*\))?\s+)?(struct|enum|trait|impl)\s+([A-Za-z_][\w<>,\s]*?)(?:\s*\{|\s+for\b|\s*;)/)
      if (ty) { symbols.push({ name: ty[2].trim(), kind: ty[1], line: ln }); continue }
      continue
    }

    if (language === 'TypeScript' || language === 'JavaScript') {
      const fn = line.match(/^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/)
      if (fn) { symbols.push({ name: fn[1], kind: 'fn', line: ln }); continue }
      const cls = line.match(/^\s*(?:export\s+(?:default\s+)?)?(?:abstract\s+)?(class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/)
      if (cls) { symbols.push({ name: cls[2], kind: cls[1], line: ln }); continue }
      const arrow = line.match(/^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/)
      if (arrow) { symbols.push({ name: arrow[1], kind: 'fn', line: ln }); continue }
      continue
    }

    if (language === 'Go') {
      const fn = line.match(/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/)
      if (fn) { symbols.push({ name: fn[1], kind: 'func', line: ln }); continue }
      const ty = line.match(/^type\s+([A-Za-z_]\w*)\s+(struct|interface)/)
      if (ty) { symbols.push({ name: ty[1], kind: ty[2], line: ln }); continue }
      continue
    }

    if (language === 'SQL') {
      const m = line.match(/^\s*CREATE\s+(?:OR\s+REPLACE\s+)?(TABLE|VIEW|INDEX|FUNCTION|PROCEDURE)\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"'\w.]+)/i)
      if (m) symbols.push({ name: m[2], kind: m[1].toLowerCase(), line: ln })
      continue
    }

    if (language === 'Java' || language === 'C / C++' || language === 'Swift') {
      const ty = line.match(/^\s*(?:public|private|protected|internal|final|static|open|\s)*(class|struct|enum|interface|protocol)\s+([A-Za-z_]\w*)/)
      if (ty) { symbols.push({ name: ty[2], kind: ty[1], line: ln }); continue }
      const fn = line.match(/^\s*(?:public|private|protected|internal|static|override|async|\s)*func\s+([A-Za-z_]\w*)/)
      if (fn) { symbols.push({ name: fn[1], kind: 'func', line: ln }); continue }
    }
  }

  return symbols.slice(0, 800)
}
