function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderCodeCardSvg(code: string, title = 'snippet.txt', maxLines = 80): string {
  const lines = code.replace(/\r\n?/g, '\n').split('\n').slice(0, maxLines)
  const maxCols = Math.max(28, ...lines.map((l) => l.length))
  const padX = 36
  const padY = 32
  const winPadX = 22
  const headerH = 38
  const lineH = 21
  const winW = Math.min(1160, Math.max(460, maxCols * 8.2 + winPadX * 2 + 44))
  const winH = headerH + lines.length * lineH + 24
  const svgW = Math.round(winW + padX * 2)
  const svgH = Math.round(winH + padY * 2)

  const textLines = lines
    .map((ln, idx) => {
      const y = padY + headerH + 20 + idx * lineH
      const numX = padX + 18
      const codeX = padX + 52
      return `<text x="${numX}" y="${y}" fill="#64748b" font-size="12" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">${idx + 1}</text><text x="${codeX}" y="${y}" fill="#e2e8f0" font-size="13" xml:space="preserve" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">${escXml(ln)}</text>`
    })
    .join('\n  ')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#0c4a6e"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="125%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000000" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect width="${svgW}" height="${svgH}" rx="18" fill="url(#bg)"/>
  <rect x="${padX}" y="${padY}" width="${winW}" height="${winH}" rx="12" fill="#0d1117" stroke="#334155" stroke-width="1" filter="url(#shadow)"/>
  <circle cx="${padX + 20}" cy="${padY + 19}" r="5.5" fill="#ff5f56"/>
  <circle cx="${padX + 38}" cy="${padY + 19}" r="5.5" fill="#ffbd2e"/>
  <circle cx="${padX + 56}" cy="${padY + 19}" r="5.5" fill="#27c93f"/>
  <text x="${padX + winW / 2}" y="${padY + 23}" text-anchor="middle" fill="#94a3b8" font-size="12.5" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif">${escXml(title)}</text>
  <line x1="${padX}" y1="${padY + headerH}" x2="${padX + winW}" y2="${padY + headerH}" stroke="#1e293b" stroke-width="1"/>
  ${textLines}
</svg>`
}

export function maskSensitiveText(input: string): { masked: string; count: number } {
  let count = 0
  let out = input
  // 1. Mask Bearer tokens & sk-... style API keys FIRST so Authorization: Bearer <tok> masks the token, not "Bearer"
  out = out.replace(/\b(Bearer\s+)([A-Za-z0-9._-]{10,})/g, (_m, p1: string) => {
    count += 1
    return `${p1}••••••••`
  })
  out = out.replace(/\b(sk-[A-Za-z0-9_-]{12,})\b/g, () => {
    count += 1
    return 'sk-••••••••'
  })
  // 2. Mask KEY=VALUE / key: value for sensitive key names
  out = out.replace(
    /^(\s*["']?[A-Za-z0-9_.-]*(?:PASS(?:WORD)?|SECRET|TOKEN|API[_-]?KEY|ACCESS[_-]?KEY|PRIVATE[_-]?KEY|AUTH)[A-Za-z0-9_.-]*["']?\s*[:=]\s*["']?)([^\s"'#,;]+)(["']?)/gim,
    (_m, p1: string, val: string, p3: string) => {
      if (val === '••••••••' || val === 'Bearer' || val.startsWith('sk-••') || val.length < 3) {
        return `${p1}${val}${p3}`
      }
      count += 1
      return `${p1}••••••••${p3}`
    }
  )
  return { masked: out, count }
}
