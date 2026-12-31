export interface MdHeading {
  level: number
  text: string
  index: number
}

export function extractMarkdownHeadings(markdown: string): MdHeading[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const headings: MdHeading[] = []
  let activeFence: { ch: string; len: number } | null = null
  let inComment = false
  let idx = 0

  for (const line of lines) {
    if (!activeFence) {
      const fm = /^\s*(`{3,}|~{3,})/.exec(line)
      if (fm) {
        activeFence = { ch: fm[1][0], len: fm[1].length }
        continue
      }
    } else {
      const closeRe = new RegExp(`^\\s*${activeFence.ch === '`' ? '`' : '~'}{${activeFence.len},}\\s*$`)
      if (closeRe.test(line)) {
        activeFence = null
      }
      continue
    }

    const trimLn = line.trim()
    if (!inComment && trimLn.startsWith('<!--')) {
      if (!trimLn.endsWith('-->')) inComment = true
      continue
    }
    if (inComment) {
      if (trimLn.indexOf('-->') !== -1) inComment = false
      continue
    }

    const m = /^(#{1,4})\s+(.+?)\s*#*$/.exec(line)
    if (m) {
      const text = m[2]
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/[*_`~]/g, '')
        .trim()
      if (text) {
        headings.push({ level: m[1].length, text, index: idx++ })
      }
    }
  }
  return headings
}

export async function inlineLocalImagesInHtml(
  html: string,
  resolveDataUrl: (relPath: string) => Promise<string | null>
): Promise<string> {
  const regex = /<img([^>]*?)\sdata-local-src="([^"]+)"([^>]*)>/g
  const matches = [...html.matchAll(regex)]
  if (matches.length === 0) return html

  let out = ''
  let lastIdx = 0
  for (const m of matches) {
    const full = m[0]
    const before = m[1] ?? ''
    const rel = m[2] ?? ''
    const after = m[3] ?? ''
    const start = m.index ?? 0
    out += html.slice(lastIdx, start)
    let dataUrl: string | null = null
    try {
      dataUrl = await resolveDataUrl(rel)
    } catch {
      dataUrl = null
    }
    if (dataUrl) {
      const cleanedBefore = before.replace(/\ssrc="[^"]*"/, '')
      const cleanedAfter = after.replace(/\ssrc="[^"]*"/, '')
      out += `<img${cleanedBefore} src="${dataUrl}"${cleanedAfter}>`
    } else {
      out += full
    }
    lastIdx = start + full.length
  }
  out += html.slice(lastIdx)
  return out
}

export function buildStandaloneHtml(title: string, bodyHtml: string): string {
  const safeTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${safeTitle}</title>
<style>
body{max-width:880px;margin:40px auto;padding:0 24px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.75;color:#1e293b;background:#ffffff}
h1,h2,h3,h4{color:#0f172a;margin-top:1.5em}
code{background:#f1f5f9;padding:2px 6px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em}
kbd,.md-kbd{display:inline-block;padding:1px 6px;font-size:.82em;line-height:1.4;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0f172a;background:#f8fafc;border:1px solid #cbd5e1;border-bottom-width:2px;border-radius:5px}
.md-details{margin:1em 0;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;overflow:hidden}
.md-summary{padding:9px 14px;font-weight:600;color:#0f172a;cursor:pointer;user-select:none}
.md-details[open]>.md-summary{border-bottom:1px solid #e2e8f0;background:#f1f5f9}
.md-details-body{padding:12px 16px;background:#ffffff}
.md-details-body>:first-child{margin-top:0}
.md-details-body>:last-child{margin-bottom:0}
.md-code-block{margin:1em 0;border-radius:10px;border:1px solid #e2e8f0;overflow:hidden;background:#0f172a}
.md-code-head{display:flex;align-items:center;justify-content:space-between;padding:5px 12px;font-size:11px;color:#94a3b8;background:#1e293b;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.md-copy-btn,.md-mermaid-actions{display:none!important}
pre{background:#0f172a;color:#e2e8f0;padding:14px 16px;margin:0;overflow:auto}
pre code{background:none;padding:0;color:inherit}
.md-code-block .hl-kw{color:#c084fc;font-weight:500}
.md-code-block .hl-str{color:#86efac}
.md-code-block .hl-num{color:#fbbf24}
.md-code-block .hl-com{color:#64748b;font-style:italic}
.md-code-block .hl-prop{color:#7dd3fc}
.md-code-block .hl-fn{color:#60a5fa}
.md-code-block .hl-sel{color:#f472b6}
.md-code-block .hl-tag{color:#f87171}
.md-mermaid-card{background:#f8fafc}
.md-mermaid-card .md-code-head{background:#f1f5f9;color:#475569;border-bottom:1px solid #e2e8f0}
.md-mermaid-stage{padding:20px 16px;display:flex;justify-content:center;overflow-x:auto;background:#ffffff}
.md-mermaid-src{display:none!important}
.mm-svg{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
.mm-subgraph rect{fill:rgba(241,245,249,0.75);stroke:#cbd5e1;stroke-width:1.2;stroke-dasharray:5 4}
.mm-subgraph-title{fill:#475569;font-size:12px;font-weight:600}
.mm-edge{stroke:#64748b;stroke-width:1.65}
.mm-edge-thick{stroke-width:2.8}
.mm-marker-fill{fill:#64748b}
.mm-marker-hollow{fill:#ffffff;stroke:#64748b;stroke-width:1.5}
.mm-marker-stroke{stroke:#64748b;stroke-width:1.8;fill:none}
.mm-node rect,.mm-node polygon,.mm-node ellipse,.mm-node path{fill:#f8fafc;stroke:#94a3b8;stroke-width:1.4}
.mm-node-decision polygon{fill:#eff6ff;stroke:#3b82f6}
.mm-node-terminal rect,.mm-node-terminal ellipse{fill:#ecfeff;stroke:#0891b2}
.mm-node-db path{fill:#f5f3ff;stroke:#7c3aed}
.mm-node-start circle{fill:#334155}
.mm-node-end .mm-end-outer{fill:none;stroke:#334155;stroke-width:1.8}
.mm-node-end .mm-end-inner{fill:#334155}
.mm-node-text{fill:#0f172a;font-size:13px;font-weight:500}
.mm-node-detail{fill:#334155;font-size:11.5px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.mm-class-sep,.mm-sub-line,.mm-cyl-lid{stroke:#94a3b8;stroke-width:1.2}
.mm-edge-label rect{fill:#f1f5f9;stroke:#cbd5e1;stroke-width:1}
.mm-edge-label text{fill:#334155;font-size:11.5px;font-weight:500}
.mm-seq-lifeline{stroke:#94a3b8;stroke-width:1.2}
.mm-seq-msg-text{fill:#1e293b;font-size:12px}
.mm-seq-note rect{fill:#fef9c3;stroke:#eab308;stroke-width:1.1}
.mm-seq-note text{fill:#713f12;font-size:12px}
.mm-seq-block rect{fill:rgba(241,245,249,0.35);stroke:#94a3b8;stroke-width:1.2}
.mm-seq-block-tag{fill:#e2e8f0;stroke:#94a3b8;stroke-width:1}
.mm-seq-block-kind{fill:#0f172a;font-size:10.5px;font-weight:700}
.mm-seq-block-label{fill:#475569;font-size:11.5px}
.mm-seq-block-div{stroke:#94a3b8;stroke-width:1.1}
.mm-pie-title{fill:#0f172a;font-size:14px;font-weight:600}
.mm-pie-slice{stroke:#ffffff;stroke-width:1.8}
.md-math-block{margin:1em 0;padding:12px 16px;overflow-x:auto;text-align:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px}
.md-math-block math,.md-math-display math,.md-math-inline math{font-family:"STIX Two Math","Cambria Math","Latin Modern Math","Times New Roman",serif;font-size:1.08em}
.md-math-display{display:block;margin:0.8em 0;overflow-x:auto;text-align:center}
.md-li-cont{margin-top:0.45em}
table{border-collapse:collapse;width:100%;margin:16px 0}
th,td{border:1px solid #cbd5e1;padding:7px 12px;text-align:left}
th{background:#f8fafc}
blockquote{border-left:3px solid #38bdf8;margin:14px 0;padding:6px 14px;color:#475569;background:#f8fafc;border-radius:0 6px 6px 0}
img{max-width:100%;height:auto;border-radius:8px}
mark{background:#fef08a;padding:1px 3px;border-radius:3px}
</style>
</head><body>${bodyHtml}</body></html>`
}
