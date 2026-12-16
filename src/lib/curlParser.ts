export interface ParsedCurl {
  method: string
  url: string
  baseUrl: string
  queryParams: Array<{ key: string; value: string }>
  headers: Array<{ key: string; value: string }>
  body: string
}

function tokenizeShell(input: string): string[] {
  const normalized = input.replace(/\\\r?\n/g, ' ').trim()
  const tokens: string[] = []
  let cur = ''
  let quote: "'" | '"' | null = null
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < normalized.length) {
        cur += normalized[i + 1]
        i += 1
      } else if (ch === quote) {
        quote = null
      } else {
        cur += ch
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch
    } else if (/\s/.test(ch)) {
      if (cur.length > 0) {
        tokens.push(cur)
        cur = ''
      }
    } else if (ch === '\\' && i + 1 < normalized.length) {
      cur += normalized[i + 1]
      i += 1
    } else {
      cur += ch
    }
  }
  if (cur.length > 0) tokens.push(cur)
  return tokens
}

export function parseCurlCommand(raw: string): ParsedCurl | null {
  const tokens = tokenizeShell(raw)
  if (tokens.length === 0) return null
  const start = tokens[0].toLowerCase() === 'curl' ? 1 : 0
  let method = ''
  let url = ''
  const headers: Array<{ key: string; value: string }> = []
  const dataParts: string[] = []

  for (let i = start; i < tokens.length; i++) {
    const tok = tokens[i]
    if ((tok === '-X' || tok === '--request') && i + 1 < tokens.length) {
      method = tokens[++i].toUpperCase()
    } else if ((tok === '-H' || tok === '--header') && i + 1 < tokens.length) {
      const h = tokens[++i]
      const colon = h.indexOf(':')
      if (colon > 0) {
        headers.push({ key: h.slice(0, colon).trim(), value: h.slice(colon + 1).trim() })
      }
    } else if (
      (tok === '-d' || tok === '--data' || tok === '--data-raw' || tok === '--data-binary' || tok === '--data-urlencode') &&
      i + 1 < tokens.length
    ) {
      dataParts.push(tokens[++i])
    } else if (tok === '--url' && i + 1 < tokens.length) {
      url = tokens[++i]
    } else if (!tok.startsWith('-') && !url && /^https?:\/\//i.test(tok)) {
      url = tok
    }
  }

  if (!url) return null
  const body = dataParts.join('&')
  if (!method) method = body ? 'POST' : 'GET'

  let baseUrl = url
  const queryParams: Array<{ key: string; value: string }> = []
  try {
    const u = new URL(url)
    baseUrl = `${u.origin}${u.pathname}`
    u.searchParams.forEach((value, key) => {
      queryParams.push({ key, value })
    })
  } catch {
    // keep raw url
  }

  return { method, url, baseUrl, queryParams, headers, body }
}

export function curlToFetch(p: ParsedCurl): string {
  const opts: string[] = [`  method: '${p.method}',`]
  if (p.headers.length > 0) {
    const hLines = p.headers.map((h) => `    ${JSON.stringify(h.key)}: ${JSON.stringify(h.value)},`).join('\n')
    opts.push(`  headers: {\n${hLines}\n  },`)
  }
  if (p.body) {
    opts.push(`  body: ${JSON.stringify(p.body)},`)
  }
  return `const res = await fetch(${JSON.stringify(p.url)}, {\n${opts.join('\n')}\n});\nconst data = await res.text();\nconsole.log(res.status, data);`
}

export function curlToPythonRequests(p: ParsedCurl): string {
  const lines = ['import requests', '']
  lines.push(`url = ${JSON.stringify(p.url)}`)
  if (p.headers.length > 0) {
    lines.push('headers = {')
    for (const h of p.headers) {
      lines.push(`    ${JSON.stringify(h.key)}: ${JSON.stringify(h.value)},`)
    }
    lines.push('}')
  }
  const args = ['url']
  if (p.headers.length > 0) args.push('headers=headers')
  if (p.body) {
    let isJson = false
    try {
      JSON.parse(p.body)
      isJson = true
    } catch {
      isJson = false
    }
    if (isJson) {
      lines.push(`payload = ${p.body}`)
      args.push('json=payload')
    } else {
      lines.push(`payload = ${JSON.stringify(p.body)}`)
      args.push('data=payload')
    }
  }
  lines.push(`resp = requests.${p.method.toLowerCase()}(${args.join(', ')})`)
  lines.push('print(resp.status_code, resp.text)')
  return lines.join('\n')
}
