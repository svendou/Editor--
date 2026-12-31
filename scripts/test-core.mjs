import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

writeFileSync(resolve('.test-dist', 'package.json'), '{"type":"commonjs"}\n')
const require = createRequire(import.meta.url)

function loadLib(name) {
  const flat = resolve('.test-dist', `${name}.js`)
  if (existsSync(flat)) return require(flat)
  const nested = resolve('.test-dist', 'lib', `${name}.js`)
  return require(nested)
}

const yamlJson = loadLib('yamlJson')
const pythonDict = loadLib('pythonDict')
const formatCode = loadLib('formatCode')
const devTools = loadLib('devTools')
const diffLines = loadLib('diffLines')
const renderMarkdown = loadLib('renderMarkdown')
const validateSyntax = loadLib('validateSyntax')
const searchEngine = loadLib('searchEngine')
const snippets = loadLib('snippets')
const markdownExport = loadLib('markdownExport')
const logFilter = loadLib('logFilter')
const dataTree = loadLib('dataTree')
const csvTable = loadLib('csvTable')
const columnEdit = loadLib('columnEdit')
const regexLab = loadLib('regexLab')
const curlParser = loadLib('curlParser')
const docHealth = loadLib('docHealth')
const templates = loadLib('templates')
const userScripts = loadLib('userScripts')
const cronParser = loadLib('cronParser')
const externalTools = loadLib('externalTools')
const codeCard = loadLib('codeCard')
const profileSync = loadLib('profileSync')
const colorTools = loadLib('colorTools')
const cryptoBase = loadLib('cryptoBase')
const aiClient = loadLib('aiClient')
const cryptoVault = loadLib('cryptoVault')

test('yamlJson: JSON <-> YAML round-trip', () => {
  const src = JSON.stringify({ name: 'Editor--', version: 1.5, enabled: true, tags: ['mac', 'win'] })
  const yaml = yamlJson.jsonToYaml(src)
  assert.match(yaml, /name:\s*Editor--/)
  assert.match(yaml, /- mac/)
  const back = JSON.parse(yamlJson.yamlToJson(yaml))
  assert.equal(back.name, 'Editor--')
  assert.equal(back.enabled, true)
  assert.deepEqual(back.tags, ['mac', 'win'])
})

test('pythonDict: Python dict <-> JSON conversion & format', () => {
  const py = "{'ok': True, 'empty': None, 'nums': [1, 2, 3,]}"
  const jsonStr = pythonDict.pythonDictToJson(py)
  const parsed = JSON.parse(jsonStr)
  assert.deepEqual(parsed, { ok: true, empty: null, nums: [1, 2, 3] })
  const formatted = pythonDict.formatPythonDict(py)
  assert.match(formatted, /['"]ok['"]:\s*True/)
  const backPy = pythonDict.jsonToPythonDict('{"a": false, "b": null}')
  assert.match(backPy, /False/)
  assert.match(backPy, /None/)
})

test('formatCode: SQL, XML/HTML & indentation detection', () => {
  const sql = formatCode.formatSql('select id, name from users where active = 1 order by id')
  assert.match(sql, /SELECT/)
  assert.match(sql, /\nFROM/)
  assert.match(sql, /\nWHERE/)
  const xml = formatCode.formatXmlHtml('<root><item>1</item><item>2</item></root>')
  assert.match(xml, /\n  <item>/)
  assert.equal(formatCode.minifyXmlHtml('<root>\n  <!-- c -->\n  <item>1</item>\n</root>'), '<root><item>1</item></root>')
  const ind2 = formatCode.detectIndentation('a:\n  b: 1\n  c: 2\n  d: 3\n')
  assert.deepEqual(ind2, { kind: 'spaces', size: 2 })
  const indTab = formatCode.detectIndentation('fn main() {\n\ta();\n\tb();\n\tc();\n}\n')
  assert.deepEqual(indTab, { kind: 'tabs', size: 4 })
})

test('devTools: Base64, Unicode, JWT, ANSI, CSV->MD, JSON sort, extractors', () => {
  const b64 = devTools.base64EncodeUtf8('你好 Editor--')
  assert.equal(devTools.base64DecodeUtf8(b64), '你好 Editor--')

  const uni = devTools.unicodeEscape('中文')
  assert.equal(uni, '\\u4e2d\\u6587')
  assert.equal(devTools.unicodeUnescape(uni), '中文')

  assert.equal(devTools.toggleCamelSnake('user_first_name'), 'userFirstName')
  assert.equal(devTools.toggleCamelSnake('userFirstName'), 'user_first_name')

  assert.equal(devTools.stripAnsiCodes('\u001b[31mERROR\u001b[0m ok'), 'ERROR ok')

  const mdTbl = devTools.csvToMarkdownTable('Name,Score\nAlice,95\nBob,88')
  assert.match(mdTbl, /\| Name\s+\| Score \|/)
  assert.match(mdTbl, /\| Alice \| 95\s+\|/)

  const sortedJson = devTools.sortJsonKeys('{"b":1,"a":{"d":2,"c":3}}')
  assert.ok(sortedJson.indexOf('"a"') < sortedJson.indexOf('"b"'))
  assert.ok(sortedJson.indexOf('"c"') < sortedJson.indexOf('"d"'))

  const freq = devTools.countLineFrequencies('err\nok\nerr\nerr')
  assert.match(freq, /^3 × err/)

  assert.equal(devTools.extractUniqueIps('a 10.0.0.1 b 192.168.1.1 a 10.0.0.1'), '10.0.0.1\n192.168.1.1')
  assert.equal(devTools.extractUniqueUrls('see https://example.com/a. and https://example.com/a'), 'https://example.com/a')
  assert.equal(devTools.extractUniqueEmails('hi a@b.com, c@d.org, a@b.com'), 'a@b.com\nc@d.org')
  assert.equal(devTools.linesToSqlIn('a\nb\nc'), "('a', 'b', 'c')")
})

test('diffLines: computes added and removed counts accurately', () => {
  const res = diffLines.computeLineDiff('a\nb\nc', 'a\nx\nc\nd')
  assert.equal(res.added, 2)
  assert.equal(res.removed, 1)
  assert.ok(res.lines.some((l) => l.kind === 'equal' && l.text === 'a'))
  assert.ok(res.lines.some((l) => l.kind === 'del' && l.text === 'b'))
  assert.ok(res.lines.some((l) => l.kind === 'add' && l.text === 'x'))
})

test('renderMarkdown: renders alerts, highlight, code copy & reading meta', () => {
  const html = renderMarkdown.renderMarkdown('> [!NOTE]\n> Hello ==world==\n\n```ts\nconst x = 1\n```')
  assert.match(html, /md-alert-note/)
  assert.match(html, /<mark>world<\/mark>/)
  assert.match(html, /md-copy-btn/)
  const meta = renderMarkdown.estimateMarkdownReading('你好世界 hello world')
  assert.equal(meta.words, 6)
  assert.ok(meta.minutes >= 1)
})

test('validateSyntax: detects invalid JSON, YAML tabs & XML mismatch', () => {
  assert.equal(validateSyntax.validateDocumentSyntax('{"a": 1}', 'JSON'), null)
  const jsonErr = validateSyntax.validateDocumentSyntax('{\n  "a": \n}', 'JSON')
  assert.ok(jsonErr !== null && jsonErr.line >= 1)

  const yamlErr = validateSyntax.validateDocumentSyntax('a: 1\n\tb: 2', 'YAML')
  assert.ok(yamlErr !== null && yamlErr.line === 2)

  assert.equal(validateSyntax.validateDocumentSyntax('<root><a/></root>', 'XML'), null)
  const xmlErr = validateSyntax.validateDocumentSyntax('<root>\n  <a></b>\n</root>', 'XML')
  assert.ok(xmlErr !== null && xmlErr.line === 2)
})

test('searchEngine: normal, wholeWord, extended & regex matching', () => {
  const hits = searchEngine.findMatches('foo bar fooBar\nfoo', 'foo', true, true, 'normal', false)
  assert.equal(hits.length, 2)
  assert.equal(hits[0].line, 1)
  assert.equal(hits[1].line, 2)

  const extHits = searchEngine.findMatches('a\nb\nc', 'a\\nb', true, false, 'extended', false)
  assert.equal(extHits.length, 1)

  const reHits = searchEngine.findMatches('id=12 id=345', 'id=\\d+', true, false, 'regex', false)
  assert.equal(reHits.length, 2)
  assert.equal(reHits[1].text, 'id=345')
})


test('snippets: expands date, datetime, filename & uuid variables', () => {
  const fixed = new Date(2026, 11, 16, 9, 5, 3)
  const out = snippets.expandSnippetTemplate('File={{filename}} Date={{date}} DT={{datetime}} ID={{uuid}}', {
    filename: 'app.py',
    now: fixed,
    uuid: 'abc-123',
  })
  assert.equal(out, 'File=app.py Date=2026-12-16 DT=2026-12-16 09:05:03 ID=abc-123')
  assert.ok(snippets.BUILTIN_SNIPPETS.length >= 5)
})


test('devTools.computeSelectionStats: sums numbers in selection', () => {
  assert.equal(devTools.computeSelectionStats('only 42'), null)
  const st = devTools.computeSelectionStats('item1: 10.5\nitem2: 20\nitem3: -0.5')
  assert.deepEqual(st, { count: 3, sum: 30, avg: 10 })
})

test('renderMarkdown: renders remote and local relative images', () => {
  const html = renderMarkdown.renderMarkdown('![shot](assets/img-1.png) ![web](https://example.com/a.png)')
  assert.match(html, /data-local-src="assets\/img-1\.png"/)
  assert.match(html, /src="https:\/\/example\.com\/a\.png"/)
})

test('markdownExport: extracts TOC headings and inlines local images into standalone HTML', async () => {
  const md = '# Title\n```md\n# Fake Heading\n```\n## Section One\n### Sub *Bold*\n'
  const headings = markdownExport.extractMarkdownHeadings(md)
  assert.deepEqual(headings, [
    { level: 1, text: 'Title', index: 0 },
    { level: 2, text: 'Section One', index: 1 },
    { level: 3, text: 'Sub Bold', index: 2 },
  ])
  const rawHtml = '<p><img alt="shot" data-local-src="assets/a.png" class="md-img"></p>'
  const inlined = await markdownExport.inlineLocalImagesInHtml(rawHtml, async (rel) =>
    rel === 'assets/a.png' ? 'data:image/png;base64,AAAA' : null
  )
  assert.match(inlined, /src="data:image\/png;base64,AAAA"/)
  assert.equal(inlined.includes('data-local-src'), false)
  const doc = markdownExport.buildStandaloneHtml('Demo <Doc>', inlined)
  assert.match(doc, /<title>Demo &lt;Doc&gt;<\/title>/)
  assert.match(doc, /data:image\/png;base64,AAAA/)
})

test('rust integrity: all modules clean (LF/CRLF safe), pub commands match handlers & tauri.ts', () => {
  const rsDir = resolve('src-tauri/src')
  const rsFiles = readdirSync(rsDir).filter((f) => f.endsWith('.rs')).sort()
  assert.ok(rsFiles.length >= 7, `Expected modular Rust files, got ${rsFiles.length}`)

  const cmds = new Set()
  for (const file of rsFiles) {
    const rs = readFileSync(resolve(rsDir, file), 'utf8')
    assert.equal(/\r(?!\n)/.test(rs), false, `${file} must not contain bare CR bytes`)
    assert.equal(/b'[^'\\]*[\r\n]/.test(rs), false, `${file} has unescaped CR/LF in byte literal`)
    const rsLines = rs.replace(/\r\n/g, '\n').split('\n')
    for (let li = 0; li < rsLines.length; li++) {
      if (/^\s*#\[(derive|serde)\(/.test(rsLines[li])) {
        let next = li + 1
        while (next < rsLines.length && /^\s*#\[/.test(rsLines[next])) next++
        assert.ok(
          next < rsLines.length && /^\s*(?:pub\s+)?(?:struct|enum)\s+/.test(rsLines[next]),
          `${file}:${li + 1} has orphaned derive/serde attribute`
        )
      }
    }
    for (const m of rs.matchAll(/#\[tauri::command\]\s*(?:pub\s+)?(?:async\s+)?fn\s+(\w+)/g)) {
      if (file !== 'main.rs') {
        assert.match(
          rs,
          new RegExp(`#\\[tauri::command\\]\\s*pub\\s+(?:async\\s+)?fn\\s+${m[1]}`),
          `${file} command ${m[1]} must be pub`
        )
      }
      cmds.add(m[1])
    }
  }

  const mainRs = readFileSync(resolve(rsDir, 'main.rs'), 'utf8')
  const hm = mainRs.match(/tauri::generate_handler!\[([\s\S]*?)\]/)
  assert.ok(hm, 'generate_handler! not found in main.rs')
  const registered = new Set(
    hm[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => s.split('::').pop())
  )
  assert.deepEqual(registered, cmds, 'Rust #[tauri::command] set must match generate_handler!')

  const ts = readFileSync(resolve('src/lib/tauri.ts'), 'utf8')
  const invoked = new Set([...ts.matchAll(/tauriInvoke(?:<[^>]+>)?\(\s*'(\w+)'/g)].map((m) => m[1]))
  for (const name of invoked) {
    assert.ok(cmds.has(name), `tauri.ts invokes unknown Rust command: ${name}`)
  }
})

test('release metadata: all 6 version files are in sync', () => {
  const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version
  const lock = JSON.parse(readFileSync(resolve('package-lock.json'), 'utf8'))
  const cargo = readFileSync(resolve('src-tauri/Cargo.toml'), 'utf8').match(/^version = "([^"]+)"/m)?.[1]
  const tauriConf = JSON.parse(readFileSync(resolve('src-tauri/tauri.conf.json'), 'utf8')).version
  const appVer = readFileSync(resolve('src/main.tsx'), 'utf8').match(/const APP_VERSION = '([^']+)'/)?.[1]
  const cask = readFileSync(resolve('Casks/editormm.rb'), 'utf8').match(/version "([^"]+)"/)?.[1]
  assert.equal(lock.version, pkg, 'package-lock.json root version mismatch')
  assert.equal(lock.packages[''].version, pkg, 'package-lock.json packages[""] version mismatch')
  assert.equal(cargo, pkg, 'Cargo.toml version mismatch')
  assert.equal(tauriConf, pkg, 'tauri.conf.json version mismatch')
  assert.equal(appVer, pkg, 'src/main.tsx APP_VERSION mismatch')
  assert.equal(cask, pkg, 'Casks/editormm.rb version mismatch')
})

test('logFilter: filters regex with context lines and parses multi-color highlight rules', () => {
  const sample = 'INFO boot\nWARN slow\nERROR db timeout\nINFO retry\nINFO ok'
  const res = logFilter.filterLogLines(sample, 'ERROR', {
    isRegex: true,
    matchCase: false,
    invert: false,
    contextLines: 1,
  })
  assert.equal(res.matchCount, 1)
  assert.deepEqual(
    res.lines.map((l) => [l.lineNumber, l.isMatch]),
    [
      [2, false],
      [3, true],
      [4, false],
    ]
  )
  const rules = logFilter.parseHighlightRules('ERROR, WARN, error, Timeout')
  assert.equal(rules.length, 3)
  assert.equal(rules[0].term, 'ERROR')
})

test('dataTree: parses JSON/YAML/Python Dict and filters tree paths', () => {
  const py = "{'user': {'name': 'Alice', 'roles': ['admin', 'dev']}, 'active': True}"
  const parsed = dataTree.parseStructuredDataTree(py, 'Python')
  assert.equal(parsed.format, 'Python Dict')
  assert.ok(parsed.root)
  const filtered = dataTree.filterDataTree(parsed.root, 'admin')
  assert.ok(filtered)
  const rolesNode = filtered.children?.[0]?.children?.[0]
  assert.equal(rolesNode?.path, 'user.roles')
  assert.equal(dataTree.findKeyLineInText('{\n  "name": "Alice"\n}', 'name'), 2)
})

test('csvTable: parses RFC 4180 CSV/TSV, sorts numerically, and computes column stats', () => {
  const csv = 'name,price,note\n"Apple, Red",12.5,"He said ""hi"""\nBanana,2.5,fresh\nCherry,15,sweet'
  const parsed = csvTable.parseDelimitedTable(csv, undefined, 'items.csv')
  assert.deepEqual(parsed.headers, ['name', 'price', 'note'])
  assert.equal(parsed.totalRows, 3)
  assert.equal(parsed.rows[0][0], 'Apple, Red')
  assert.equal(parsed.rows[0][2], 'He said "hi"')
  const sorted = csvTable.sortTableRows(parsed.rows, 1, 'asc')
  assert.equal(sorted[0][0], 'Banana')
  assert.equal(sorted[2][0], 'Cherry')
  const stats = csvTable.computeColumnStats(parsed.rows, 1)
  assert.deepEqual(stats, { count: 3, sum: 30, avg: 10, min: 2.5, max: 15 })
})

test('columnEdit: applies prefix/suffix and padded numeric sequences', () => {
  const outText = columnEdit.applyColumnEdit('a\n\nb', {
    mode: 'text',
    prefix: "'",
    suffix: "',",
    skipEmpty: true,
    start: 1,
    step: 1,
    padWidth: 0,
    radix: 10,
    position: 'start',
  })
  assert.equal(outText, "'a',\n\n'b',")

  const outNum = columnEdit.applyColumnEdit('alpha\nbeta', {
    mode: 'number',
    prefix: '#',
    suffix: ' ',
    skipEmpty: true,
    start: 1,
    step: 2,
    padWidth: 3,
    radix: 10,
    position: 'start',
  })
  assert.equal(outNum, '#001 alpha\n#003 beta')
})

test('regexLab: extracts capture groups and computes replacement preview', () => {
  const res = regexLab.runRegexLab('id=10\nid=25', '(\\w+)=(\\d+)', 'g', '$2:$1')
  assert.equal(res.matches.length, 2)
  assert.deepEqual(res.matches[0].groups, ['id', '10'])
  assert.equal(res.matches[1].line, 2)
  assert.equal(res.replacedPreview, '10:id\n25:id')
})

test('dataTree.queryJsonPath: supports wildcards and recursive descent', () => {
  const doc = { data: { items: [{ id: 1, price: 10 }, { id: 2, price: 20 }] } }
  assert.deepEqual(dataTree.queryJsonPath(doc, '$.data.items[*].price'), [10, 20])
  assert.deepEqual(dataTree.queryJsonPath(doc, '..id'), [1, 2])
})

test('diffLines.computeInlineDiff: highlights changed substrings between paired lines', () => {
  const pair = diffLines.computeInlineDiff('const count = 10;', 'const count = 42;')
  assert.deepEqual(pair.left, [
    { text: 'const count = ', kind: 'equal' },
    { text: '10', kind: 'del' },
    { text: ';', kind: 'equal' },
  ])
  assert.deepEqual(pair.right, [
    { text: 'const count = ', kind: 'equal' },
    { text: '42', kind: 'add' },
    { text: ';', kind: 'equal' },
  ])
})

test('csvTable: serializes edits and exports Markdown, JSON, and SQL INSERT', () => {
  const headers = ['id', 'name']
  const rows = [['1', 'Alice'], ['002', "O'Brien"]]
  assert.equal(csvTable.serializeDelimitedTable(headers, rows, ','), "id,name\n1,Alice\n002,O'Brien")
  assert.match(csvTable.tableToMarkdown(headers, rows), /\| id \| name \|/)
  assert.equal(JSON.parse(csvTable.tableToJson(headers, rows))[1].id, '002')
  const sql = csvTable.tableToSqlInsert(headers, rows, 'users')
  assert.match(sql, /VALUES \(1, 'Alice'\);/)
  assert.match(sql, /VALUES \('002', 'O''Brien'\);/)
})

test('curlParser: parses cURL command and converts to fetch & Python requests', () => {
  const cmd = "curl -X POST 'https://api.test.io/v1/items?page=2' -H 'Authorization: Bearer tok' -d '{\"name\":\"book\"}'"
  const p = curlParser.parseCurlCommand(cmd)
  assert.ok(p)
  assert.equal(p.method, 'POST')
  assert.equal(p.queryParams[0].key, 'page')
  assert.equal(p.headers[0].key, 'Authorization')
  assert.match(curlParser.curlToFetch(p), /fetch\("https:\/\/api\.test\.io\/v1\/items\?page=2"/)
  assert.match(curlParser.curlToPythonRequests(p), /requests\.post\(/)
})

test('docHealth: detects hidden chars, sanitizes text, and toggles Markdown checkboxes', () => {
  const dirty = '你好\u200B世界\u3000  \nhello world'
  const rep = docHealth.inspectDocumentHealth(dirty)
  assert.equal(rep.cjkChars, 4)
  assert.equal(rep.zeroWidthCount, 1)
  assert.equal(rep.fullWidthSpaceCount, 1)
  assert.equal(rep.trailingSpaceLines, 1)
  assert.equal(docHealth.sanitizeHiddenChars(dirty), '你好世界\nhello world')
  const md = '- [ ] Task A\n- [x] Task B'
  assert.equal(docHealth.toggleMarkdownCheckboxAt(md, 0), '- [x] Task A\n- [x] Task B')
  assert.equal(docHealth.toggleMarkdownCheckboxAt(md, 1), '- [ ] Task A\n- [ ] Task B')
})

test('templates: provides valid starter file templates and regex presets', () => {
  assert.ok(templates.FILE_TEMPLATES.length >= 6)
  assert.ok(templates.REGEX_PRESETS.length >= 6)
  for (const pr of templates.REGEX_PRESETS) {
    assert.doesNotThrow(() => new RegExp(pr.pattern, pr.flags))
  }
})

test('userScripts: executes builtin and custom JS text transformations safely', () => {
  const res = userScripts.executeUserScript(
    'return text.split("\\n").map(s => s.toUpperCase()).join("|");',
    'a\nb',
    { filename: 'a.txt', language: 'Plain Text' }
  )
  assert.equal(res.output, 'A|B')
  const bad = userScripts.executeUserScript('throw new Error("boom")', 'x', { filename: 'a.txt', language: 'Plain Text' })
  assert.match(bad.error, /boom/)
})

test('cronParser: parses standard 5-field cron and computes next runs', () => {
  const r = cronParser.explainCron('*/15 * * * *', new Date(2026, 0, 1, 10, 2, 0), 3)
  assert.equal(r.valid, true)
  assert.deepEqual(r.nextRuns, ['2026-01-01 10:15', '2026-01-01 10:30', '2026-01-01 10:45'])
  assert.equal(cronParser.explainCron('invalid').valid, false)
})

test('externalTools: expands {{file}}, {{dir}}, and {{name}} placeholders', () => {
  const out = externalTools.expandToolCommand('git diff "{{file}}" in {{dir}} ({{name}})', {
    file: '/repo/a.ts',
    dir: '/repo',
    name: 'a.ts',
  })
  assert.equal(out, 'git diff "/repo/a.ts" in /repo (a.ts)')
})

test('codeCard: renders SVG card and masks sensitive credentials', () => {
  const svg = codeCard.renderCodeCardSvg('const x = 1 < 2;', 'demo.ts')
  assert.match(svg, /^<svg /)
  assert.match(svg, /1 &lt; 2;/)
  const env = 'DB_PASSWORD=supersecret123\nAuthorization: Bearer abcdef1234567890\nKEY=sk-1234567890abcdef'
  const masked = codeCard.maskSensitiveText(env)
  assert.equal(masked.count, 3)
  assert.equal(masked.masked.includes('supersecret123'), false)
  assert.equal(masked.masked.includes('abcdef1234567890'), false)
})

test('profileSync: exports and imports allowlisted Editor-- settings safely', () => {
  const store = new Map([['editormm-theme', 'nord'], ['unrelated-key', 'ignore']])
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v),
  }
  const bundle = profileSync.exportProfileBundle(mockStorage)
  assert.equal(bundle.entries['editormm-theme'], 'nord')
  assert.equal('unrelated-key' in bundle.entries, false)
  const target = new Map()
  const res = profileSync.importProfileBundle(JSON.stringify(bundle), {
    setItem: (k, v) => target.set(k, v),
  })
  assert.equal(res.importedCount, 1)
  assert.equal(target.get('editormm-theme'), 'nord')
})

test('colorTools: converts HEX/RGB/HSL and computes WCAG contrast ratio', () => {
  const rgb = colorTools.parseHexColor('#38BDF8')
  assert.deepEqual(rgb, { r: 56, g: 189, b: 248 })
  assert.equal(colorTools.rgbToHex(rgb), '#38BDF8')
  const hsl = colorTools.rgbToHsl(rgb)
  assert.equal(hsl.h, 198)
  const ratio = colorTools.contrastRatio({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 })
  assert.equal(ratio, 21)
})

test('cryptoBase: converts 64-bit integers across bases and encodes UTF-8 hex', () => {
  const res = cryptoBase.convertNumberBase('255', 10)
  assert.equal(res.valid, true)
  assert.equal(res.hex, '0xFF')
  assert.equal(res.bin, '0b11111111')
  assert.equal(res.oct, '0o377')
  const big = cryptoBase.convertNumberBase('9007199254740993', 10)
  assert.equal(big.dec, '9007199254740993')
  assert.equal(cryptoBase.textToUtf8Hex('AB'), '41 42')
})

test('aiClient: builds OpenAI-compatible payload with language context', () => {
  const payload = aiClient.buildAiRequestPayload('qwen2.5-coder:7b', 'Explain this', 'const a = 1', 'TypeScript')
  assert.equal(payload.model, 'qwen2.5-coder:7b')
  assert.equal(payload.messages.length, 2)
  assert.match(payload.messages[1].content, /\[Language: TypeScript\]/)
  assert.match(payload.messages[1].content, /const a = 1/)
})

test('devTools.countExactOccurrences: counts exact non-overlapping matches safely', () => {
  assert.equal(devTools.countExactOccurrences('foo bar foo baz foo', 'foo'), 3)
  assert.equal(devTools.countExactOccurrences('aaaa', 'aa'), 2)
  assert.equal(devTools.countExactOccurrences('hello', 'a'), 0)
})

test('csvTable.parseJsonLinesTable: parses JSONL/NDJSON into tabular columns', () => {
  const jsonl = '{"id":1,"user":"Alice","score":90}\n{"id":2,"user":"Bob","extra":"vip"}'
  const t = csvTable.parseJsonLinesTable(jsonl)
  assert.deepEqual(t.headers, ['id', 'user', 'score', 'extra'])
  assert.equal(t.totalRows, 2)
  assert.equal(t.rows[0][1], 'Alice')
  assert.equal(t.rows[1][3], 'vip')
})

test('diffLines.normalizeSemanticJson: ignores object key order for semantic comparison', () => {
  const a = '{"b": 2, "a": {"y": 1, "x": 0}}'
  const b = '{"a": {"x": 0, "y": 1}, "b": 2}'
  assert.equal(diffLines.normalizeSemanticJson(a), diffLines.normalizeSemanticJson(b))
})

test('cryptoVault: encrypts and decrypts text round-trip with AES-256-GCM', async () => {
  const secret = 'Top secret config: token=xyz-123\n你好世界'
  const enc = await cryptoVault.encryptTextAesGcm(secret, 'pass1234!')
  assert.equal(cryptoVault.isEncryptedBlock(enc), true)
  const dec = await cryptoVault.decryptTextAesGcm(enc, 'pass1234!')
  assert.equal(dec, secret)
  await assert.rejects(() => cryptoVault.decryptTextAesGcm(enc, 'wrong-pass'))
})

test('css integrity: liquid-glass.css defines modal-input and core theme aliases', () => {
  const css = readFileSync(resolve('src/styles/liquid-glass.css'), 'utf8')
  assert.match(css, /textarea\.modal-input/)
  assert.match(css, /--border:\s*var\(--border-hairline\)/)
  assert.match(css, /--text:\s*var\(--text-main\)/)
  assert.match(css, /--editor-bg:\s*var\(--bg-editor\)/)
})

test('renderMarkdown: renders indented fenced code blocks inside lists and ~~~ fences', () => {
  const md = '- 修复建议:\n\n  ```css\n  .box {\n    color: red;\n  }\n  ```\n\n~~~c++\nint x = 1;\n~~~'
  const html = renderMarkdown.renderMarkdown(md)
  assert.match(html, /class="md-code-block"/)
  assert.match(html, /class="lang-css"/)
  assert.match(html, /hl-sel">\.box</)
  assert.match(html, /hl-prop">color</)
  assert.match(html, /hl-kw">int</)
  assert.match(html, /class="lang-c\+\+"/)
})

test('renderMermaid & renderMarkdown: renders Mermaid flowchart SVG, toggle controls & fixes --> comment bug', () => {
  const mmd = [
    '```mermaid',
    'flowchart TD',
    '    A["播放器发起媒体流请求"] --> B{"探测请求判定 (HEAD 或 <1KiB Range)"}',
    '    B -->|"是 (probeOnly)"| C["仅查询现有会话锁，不建会话、不耗重试"]',
    '    B -->|"否"| D["解析身份与上下文 (Node / Device / Item / Band / Network / Source)"]',
    '    D --> E["加载分组状态 policyState 与 30 天时段统计"]',
    '    E --> F["执行纯函数决策树 chooseRoute(decisionFacts)"]',
    '    F -->|"返回 direct"| G["302 重定向至外部媒体源"]',
    '    F -->|"返回 vps"| H["VPS 代理拉流 + 10s 启动带宽预留 + 吞吐计量"]',
    '    G --> I["监听 Sessions/Playing 进度与停止上报"]',
    '    H --> I',
    '```',
  ].join('\n')
  const html = renderMarkdown.renderMarkdown(mmd)
  assert.match(html, /class="md-code-block md-mermaid-card"/)
  assert.match(html, /<svg class="mm-svg"/)
  assert.match(html, /mm-node-decision/)
  assert.match(html, /chooseRoute\(decisionFacts\)/)
  assert.match(html, /是 \(probeOnly\)/)
  assert.match(html, /data-mm-toggle="1"/)
  // Ensure Mermaid source code highlighting does NOT turn --> lines into .hl-com comments
  assert.doesNotMatch(html, /hl-com">--&gt;/)

  // Ensure JS decrement i-- does not turn rest of line into SQL comment, while SQL -- still does
  const jsHtml = renderMarkdown.renderMarkdown('```ts\nfor (let i = 9; i >= 0; i--) { run(i) }\n```')
  assert.doesNotMatch(jsHtml, /hl-com">--/)
  const sqlHtml = renderMarkdown.renderMarkdown('```sql\nSELECT 1; -- query comment\n```')
  assert.match(sqlHtml, /hl-com">-- query comment</)
})

test('renderMermaid: supports sequenceDiagram, stateDiagram, mindmap & pie', () => {
  const seq = renderMarkdown.renderMarkdown('```mermaid\nsequenceDiagram\n  Client->>Server: Request\n  Server-->>Client: 200 OK\n```')
  assert.match(seq, /mermaid · sequence/)
  assert.match(seq, /mm-seq-lifeline/)

  const st = renderMarkdown.renderMarkdown('```mermaid\nstateDiagram-v2\n  [*] --> Idle\n  Idle --> Active : start\n  Active --> [*]\n```')
  assert.match(st, /mermaid · state/)
  assert.match(st, /mm-node-start/)

  const pie = renderMarkdown.renderMarkdown('```mermaid\npie title Traffic\n  "Direct" : 75\n  "Relay" : 25\n```')
  assert.match(pie, /mermaid · pie/)
  assert.match(pie, /mm-pie-slice/)
})

test('renderMath & renderMarkdown: renders LaTeX display/inline MathML and preserves ordered list numbering across indented blocks', () => {
  const doc = [
    '- **具体表现**:',
    '  1. 设计文档开篇确立的核心原则',
    '  2. 初始达标线 `initialThreshold = 85` 对跨网直连源天然偏严。按现行评分权重公式:',
    '  $$\\text{Score} = \\mathrm{round}\\left(\\frac{0.10 \\cdot A + 0.35 \\cdot R + 0.25 \\cdot S_{\\text{stall}} + 0.20 \\cdot S_{\\text{startup}} + 0.10 \\cdot S_{\\text{seek}}}{W}\\right)$$',
    '  若某跨国直连源起播耗时 `6s`，最终得分为 **84 分**。',
    '  3. 为弥补 `85` 分过高的问题，串行叠加了三套补丁：',
    '     - `st.threshold()`',
    '     - `st.watchThreshold()`',
  ].join('\n')
  const html = renderMarkdown.renderMarkdown(doc)
  assert.match(html, /class="md-math-block"/)
  assert.match(html, /<math xmlns="http:\/\/www\.w3\.org\/1998\/Math\/MathML" display="block">/)
  assert.match(html, /<mfrac>/)
  assert.match(html, /<mtext>Score<\/mtext>/)
  assert.match(html, /<mtext>stall<\/mtext>/)
  // All 3 numbered items must remain inside ONE single <ol> instead of splitting and resetting item 3 to 1
  const olCount = (html.match(/<ol\b/g) || []).length
  assert.equal(olCount, 1)

  // Inline math vs currency prices
  const inline = renderMarkdown.renderMarkdown('其中 $W > 0$ 为权重，价格 $100 与 $200 不应误判为公式。')
  assert.match(inline, /class="md-math-inline"/)
  assert.match(inline, /价格 \$100 与 \$200/)
})

test('renderMarkdown: renders GFM <details>/<summary> collapsible blocks, <br>, <kbd>, <sup>/<sub> & strips HTML comments safely', () => {
  const md = [
    '<!-- top hidden comment -->',
    '<details>',
    '<summary>展开复现代码 · `review_audit_test.go`</summary>',
    '',
    '在独立开发副本中运行 `go test -run \'^TestAudit\' -count=1 -v`。',
    '',
    '```go',
    'package main',
    'func main() {}',
    '```',
    '</details>',
    '',
    '| 快捷键 | 说明 |',
    '| --- | --- |',
    '| <kbd>Ctrl+F</kbd> | 第一行<br>第二行 2<sup>10</sup> H<sub>2</sub>O |',
    '',
    '<script>alert(1)</script>',
  ].join('\n')

  const html = renderMarkdown.renderMarkdown(md)
  assert.doesNotMatch(html, /top hidden comment/)
  assert.match(html, /<details class="md-details">/)
  assert.match(html, /<summary class="md-summary">展开复现代码 · <code>review_audit_test\.go<\/code><\/summary>/)
  assert.match(html, /class="lang-go"/)
  assert.match(html, /hl-kw">package</)
  assert.match(html, /<kbd class="md-kbd">Ctrl\+F<\/kbd>/)
  assert.match(html, /第一行<br \/>第二行/)
  assert.match(html, /<sup>10<\/sup>/)
  assert.match(html, /<sub>2<\/sub>/)
  // Unsafe script tags must still be strictly escaped
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
})

test('markdownExport.extractMarkdownHeadings: handles nested 4-backtick fences, links, inline HTML & ignores comments', () => {
  const md = [
    '<!--',
    '## Commented Out Heading',
    '-->',
    '# Title [v1](https://example.com)',
    '````md',
    '```go',
    '# Not a heading',
    '```',
    '````',
    '## 6. 测试记录与复现 <kbd>Go</kbd>',
  ].join('\n')
  const headings = markdownExport.extractMarkdownHeadings(md)
  assert.deepEqual(headings, [
    { level: 1, text: 'Title v1', index: 0 },
    { level: 2, text: '6. 测试记录与复现 Go', index: 1 },
  ])
})
