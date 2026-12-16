export interface MdHeading {
  level: number
  text: string
  index: number
}

export function extractMarkdownHeadings(markdown: string): MdHeading[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const headings: MdHeading[] = []
  let inFence = false
  let idx = 0
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m = /^(#{1,4})\s+(.+?)\s*#*$/.exec(line)
    if (m) {
      const text = m[2].replace(/[*_`~[\]]/g, '').trim()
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
body{max-width:860px;margin:40px auto;padding:0 24px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.75;color:#1e293b;background:#ffffff}
h1,h2,h3,h4{color:#0f172a;margin-top:1.5em}
code{background:#f1f5f9;padding:2px 6px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em}
pre{background:#0f172a;color:#e2e8f0;padding:14px 16px;border-radius:10px;overflow:auto}
pre code{background:none;padding:0;color:inherit}
table{border-collapse:collapse;width:100%;margin:16px 0}
th,td{border:1px solid #cbd5e1;padding:7px 12px;text-align:left}
th{background:#f8fafc}
blockquote{border-left:3px solid #38bdf8;margin:14px 0;padding:6px 14px;color:#475569;background:#f8fafc;border-radius:0 6px 6px 0}
img{max-width:100%;height:auto;border-radius:8px}
mark{background:#fef08a;padding:1px 3px;border-radius:3px}
</style>
</head><body>${bodyHtml}</body></html>`
}
