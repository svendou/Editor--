import { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType, crosshairCursor, highlightWhitespace, keymap, rectangularSelection, type Command } from '@codemirror/view'
import {
  Compartment,
  EditorSelection,
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
  Transaction,
  type Extension,
} from '@codemirror/state'
import { HighlightStyle, foldAll, indentUnit, syntaxHighlighting, unfoldAll } from '@codemirror/language'
import { copyLineDown, deleteLine, indentWithTab, moveLineDown, moveLineUp, toggleComment } from '@codemirror/commands'
import { tags } from '@lezer/highlight'
import { getLanguageExtension } from '../lib/detectLanguage'

export interface CursorInfo {
  line: number
  col: number
  selected: number
  selectedText: string
  selFrom: number
  selTo: number
}

export interface SearchHighlightPayload {
  matches: Array<{ from: number; to: number }>
  activeIdx: number
}

interface CodeEditorProps {
  tabId: string
  value: string
  language: string
  dark: boolean
  wordWrap: boolean
  fontSize: number
  fontFamily?: 'mono' | 'sans' | 'serif'
  lineHeight?: number
  tabSize: number
  useTabs: boolean
  showWhitespace?: boolean
  readOnly?: boolean
  showMinimap?: boolean
  errorLine?: number | null
  keymapPreset?: 'notepadpp' | 'vscode'
  gotoLine: { line: number; seq: number } | null
  selectionRange: { from: number; to: number } | null
  searchHighlights: SearchHighlightPayload | null
  markHighlights: Array<{ from: number; to: number }> | null
  bookmarks: number[]
  scrollToBottomSeq: number
  foldAction?: { kind: 'foldAll' | 'unfoldAll'; seq: number } | null
  onScrollRatio?: (ratio: number) => void
  onChange: (value: string) => void
  onCursorChange: (info: CursorInfo) => void
}

const setSearchHighlights = StateEffect.define<SearchHighlightPayload>()
const setMarkHighlights = StateEffect.define<Array<{ from: number; to: number }>>()
const setBookmarkLines = StateEffect.define<number[]>()
const setErrorLine = StateEffect.define<number | null>()

const bookmarkField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none
  },
  update(deco, tr) {
    for (const e of tr.effects) {
      if (e.is(setBookmarkLines)) {
        const builder = new RangeSetBuilder<Decoration>()
        const sorted = Array.from(new Set(e.value)).sort((a, b) => a - b)
        const total = tr.state.doc.lines
        for (const ln of sorted) {
          if (ln >= 1 && ln <= total) {
            const lineObj = tr.state.doc.line(ln)
            builder.add(lineObj.from, lineObj.from, Decoration.line({ class: 'cm-bookmarked-line' }))
          }
        }
        return builder.finish()
      }
    }
    if (tr.docChanged) return deco.map(tr.changes)
    return deco
  },
  provide: (f) => EditorView.decorations.from(f),
})

const errorLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none
  },
  update(deco, tr) {
    for (const e of tr.effects) {
      if (e.is(setErrorLine)) {
        if (!e.value || e.value < 1 || e.value > tr.state.doc.lines) {
          return Decoration.none
        }
        const lineObj = tr.state.doc.line(e.value)
        return Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(lineObj.from)])
      }
    }
    if (tr.docChanged) return deco.map(tr.changes)
    return deco
  },
  provide: (f) => EditorView.decorations.from(f),
})

// Notepad++ / Sublime-style Smart Highlighting: highlights exact occurrences of selected token in visible viewport only (<0.2ms)
const selMatchMark = Decoration.mark({ class: 'cm-sel-match' })
const selectionMatchPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = this.build(view)
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.selectionSet || update.viewportChanged) {
        this.decorations = this.build(update.view)
      }
    }
    build(view: EditorView): DecorationSet {
      const sel = view.state.selection.main
      if (sel.empty) return Decoration.none
      const len = sel.to - sel.from
      if (len < 2 || len > 80) return Decoration.none
      const needle = view.state.sliceDoc(sel.from, sel.to)
      if (!needle.trim() || needle.includes('\n') || needle.includes('\r')) return Decoration.none

      const builder = new RangeSetBuilder<Decoration>()
      let count = 0
      for (const { from, to } of view.visibleRanges) {
        const chunk = view.state.sliceDoc(from, to)
        let idx = 0
        while (idx <= chunk.length - len) {
          const hit = chunk.indexOf(needle, idx)
          if (hit === -1) break
          const absFrom = from + hit
          const absTo = absFrom + len
          if (absFrom !== sel.from || absTo !== sel.to) {
            builder.add(absFrom, absTo, selMatchMark)
            count += 1
            if (count >= 200) break
          }
          idx = hit + len
        }
        if (count >= 200) break
      }
      return builder.finish()
    }
  },
  { decorations: (v) => v.decorations }
)

// Subtle vertical indent guides for YAML / JSON / Python / code readability (<0.2ms viewport-only)
const indentGuideMark = Decoration.mark({ class: 'cm-indent-guide' })
const indentGuidesPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = this.build(view)
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = this.build(update.view)
      }
    }
    build(view: EditorView): DecorationSet {
      const builder = new RangeSetBuilder<Decoration>()
      const step = Math.max(2, view.state.tabSize || 2)
      for (const { from, to } of view.visibleRanges) {
        let pos = from
        while (pos <= to) {
          const line = view.state.doc.lineAt(pos)
          const text = line.text
          let i = 0
          while (i < text.length && (text[i] === ' ' || text[i] === '\t')) {
            if (text[i] === '\t') {
              builder.add(line.from + i, line.from + i + 1, indentGuideMark)
              i += 1
            } else {
              if (i % step === 0 && i + step <= text.length) {
                let allSpace = true
                for (let k = 0; k < step; k += 1) {
                  if (text[i + k] !== ' ') { allSpace = false; break }
                }
                if (allSpace) {
                  builder.add(line.from + i, line.from + i + 1, indentGuideMark)
                }
              }
              i += 1
            }
          }
          pos = line.to + 1
        }
      }
      return builder.finish()
    }
  },
  { decorations: (v) => v.decorations }
)

// Rainbow Brackets (4 harmonious depths, viewport-only <0.2ms)
const rbMarks = [
  Decoration.mark({ class: 'cm-rb-0' }),
  Decoration.mark({ class: 'cm-rb-1' }),
  Decoration.mark({ class: 'cm-rb-2' }),
  Decoration.mark({ class: 'cm-rb-3' }),
]

const rainbowBracketsPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = this.build(view)
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = this.build(update.view)
      }
    }
    build(view: EditorView): DecorationSet {
      const builder = new RangeSetBuilder<Decoration>()
      let depth = 0
      for (const { from, to } of view.visibleRanges) {
        const text = view.state.sliceDoc(from, to)
        let inStr: string | null = null
        for (let i = 0; i < text.length; i += 1) {
          const ch = text[i]
          if (inStr) {
            if (ch === '\\') { i += 1; continue }
            if (ch === inStr || ch === '\n') inStr = null
            continue
          }
          if (ch === '"' || ch === "'" || ch === '`') {
            inStr = ch
            continue
          }
          if (ch === '(' || ch === '[' || ch === '{') {
            builder.add(from + i, from + i + 1, rbMarks[depth % 4])
            depth += 1
          } else if (ch === ')' || ch === ']' || ch === '}') {
            depth = Math.max(0, depth - 1)
            builder.add(from + i, from + i + 1, rbMarks[depth % 4])
          }
        }
      }
      return builder.finish()
    }
  },
  { decorations: (v) => v.decorations }
)

// Inline Color Swatches for #RGB / #RRGGBB / rgb(r,g,b) literals
class ColorSwatchWidget extends WidgetType {
  readonly color: string
  constructor(color: string) {
    super()
    this.color = color
  }
  eq(other: ColorSwatchWidget) {
    return other.color === this.color
  }
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-color-swatch'
    span.style.backgroundColor = this.color
    span.title = this.color
    return span
  }
}

const COLOR_RE = /(?:#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))/g

const colorSwatchPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = this.build(view)
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = this.build(update.view)
      }
    }
    build(view: EditorView): DecorationSet {
      const builder = new RangeSetBuilder<Decoration>()
      let count = 0
      for (const { from, to } of view.visibleRanges) {
        const chunk = view.state.sliceDoc(from, to)
        COLOR_RE.lastIndex = 0
        let m: RegExpExecArray | null
        while ((m = COLOR_RE.exec(chunk)) !== null) {
          const pos = from + m.index
          builder.add(pos, pos, Decoration.widget({ widget: new ColorSwatchWidget(m[0]), side: -1 }))
          count += 1
          if (count >= 120) break
        }
        if (count >= 120) break
      }
      return builder.finish()
    }
  },
  { decorations: (v) => v.decorations }
)

const markHighlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none
  },
  update(deco, tr) {
    for (const e of tr.effects) {
      if (e.is(setMarkHighlights)) {
        const builder = new RangeSetBuilder<Decoration>()
        const maxLen = tr.state.doc.length
        for (const m of e.value) {
          if (m.from >= 0 && m.to > m.from && m.to <= maxLen) {
            builder.add(m.from, m.to, Decoration.mark({ class: 'cm-mark-match' }))
          }
        }
        return builder.finish()
      }
    }
    if (tr.docChanged) return deco.map(tr.changes)
    return deco
  },
  provide: (f) => EditorView.decorations.from(f),
})

const searchHighlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none
  },
  update(deco, tr) {
    for (const e of tr.effects) {
      if (e.is(setSearchHighlights)) {
        const builder = new RangeSetBuilder<Decoration>()
        const { matches, activeIdx } = e.value
        const maxLen = tr.state.doc.length
        for (let i = 0; i < matches.length; i++) {
          const m = matches[i]
          if (m.from >= 0 && m.to > m.from && m.to <= maxLen) {
            builder.add(
              m.from,
              m.to,
              Decoration.mark({
                class: i === activeIdx ? 'cm-search-match-active' : 'cm-search-match',
              })
            )
          }
        }
        return builder.finish()
      }
    }
    if (tr.docChanged) {
      return deco.map(tr.changes)
    }
    return deco
  },
  provide: (f) => EditorView.decorations.from(f),
})

const darkHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword], color: '#9ecbff' },
  { tag: [tags.string, tags.special(tags.string)], color: '#a5e6ba' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: '#f6bd60' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#6b778c', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.definition(tags.function(tags.variableName))], color: '#c4b5fd' },
  { tag: [tags.typeName, tags.className, tags.namespace], color: '#7dd3fc' },
  { tag: [tags.propertyName, tags.attributeName], color: '#93c5fd' },
  { tag: [tags.tagName], color: '#f9a8d4' },
  { tag: [tags.operator, tags.punctuation], color: '#94a3b8' },
  { tag: [tags.heading], color: '#7dd3fc', fontWeight: '700' },
  { tag: [tags.meta], color: '#c084fc', fontWeight: '600' },
  { tag: [tags.special(tags.variableName)], color: '#fbbf24' },
])

const lightHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword], color: '#1d4ed8' },
  { tag: [tags.string, tags.special(tags.string)], color: '#15803d' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: '#b45309' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#64748b', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.definition(tags.function(tags.variableName))], color: '#6d28d9' },
  { tag: [tags.typeName, tags.className, tags.namespace], color: '#0369a1' },
  { tag: [tags.propertyName, tags.attributeName], color: '#2563eb' },
  { tag: [tags.tagName], color: '#be185d' },
  { tag: [tags.operator, tags.punctuation], color: '#475569' },
  { tag: [tags.heading], color: '#1d4ed8', fontWeight: '700' },
  { tag: [tags.meta], color: '#7c3aed', fontWeight: '600' },
  { tag: [tags.special(tags.variableName)], color: '#d97706' },
  { tag: [tags.invalid], color: '#e11d48', fontWeight: '700' },
])

const transformSelectionCase = (toUpper: boolean): Command => (view) => {
  const changes = view.state.changeByRange((range) => {
    if (range.empty) return { range }
    const text = view.state.sliceDoc(range.from, range.to)
    const next = toUpper ? text.toUpperCase() : text.toLowerCase()
    return {
      changes: { from: range.from, to: range.to, insert: next },
      range: EditorSelection.range(range.from, range.from + next.length),
    }
  })
  view.dispatch(changes)
  return true
}

const joinLinesCmd: Command = (view) => {
  const sel = view.state.selection.main
  const startLine = view.state.doc.lineAt(sel.from)
  const endLine = sel.empty
    ? view.state.doc.line(Math.min(startLine.number + 1, view.state.doc.lines))
    : view.state.doc.lineAt(sel.to)
  if (startLine.number === endLine.number) return true
  const raw = view.state.sliceDoc(startLine.from, endLine.to)
  const joined = raw.replace(/\r?\n[ \t]*/g, ' ')
  view.dispatch({
    changes: { from: startLine.from, to: endLine.to, insert: joined },
  })
  return true
}

const insertLineBelowCmd: Command = (view) => {
  const sel = view.state.selection.main
  const line = view.state.doc.lineAt(sel.head)
  const indent = (line.text.match(/^[ \t]*/) || [''])[0]
  const insert = '\n' + indent
  view.dispatch({
    changes: { from: line.to, to: line.to, insert },
    selection: { anchor: line.to + insert.length },
    scrollIntoView: true,
  })
  return true
}

const insertLineAboveCmd: Command = (view) => {
  const sel = view.state.selection.main
  const line = view.state.doc.lineAt(sel.head)
  const indent = (line.text.match(/^[ \t]*/) || [''])[0]
  const insert = indent + '\n'
  view.dispatch({
    changes: { from: line.from, to: line.from, insert },
    selection: { anchor: line.from + indent.length },
    scrollIntoView: true,
  })
  return true
}

const selectNextOccurrenceCmd: Command = (view) => {
  const { state } = view
  const ranges = state.selection.ranges
  const last = ranges[ranges.length - 1]
  if (last.empty) {
    const word = state.wordAt(last.head)
    if (!word) return false
    view.dispatch({ selection: EditorSelection.range(word.from, word.to), scrollIntoView: true })
    return true
  }
  const needle = state.sliceDoc(last.from, last.to)
  if (!needle) return false
  const full = state.doc.toString()
  let nextIdx = full.indexOf(needle, last.to)
  if (nextIdx === -1) nextIdx = full.indexOf(needle, 0)
  if (nextIdx === -1) return false
  const nextTo = nextIdx + needle.length
  if (ranges.some((r) => r.from === nextIdx && r.to === nextTo)) return false
  view.dispatch({
    selection: EditorSelection.create([...ranges, EditorSelection.range(nextIdx, nextTo)], ranges.length),
    scrollIntoView: true,
  })
  return true
}

function createEditorKeymap(preset: 'notepadpp' | 'vscode'): Extension {
  return keymap.of([
    indentWithTab,
    { key: 'Alt-j', run: selectNextOccurrenceCmd },
    ...(preset === 'vscode'
      ? [
          { key: 'Mod-d', run: selectNextOccurrenceCmd },
          { key: 'Alt-Shift-ArrowDown', run: copyLineDown },
        ]
      : [
          { key: 'Mod-Shift-d', run: selectNextOccurrenceCmd },
          { key: 'Mod-d', run: copyLineDown },
        ]),
    { key: 'Mod-l', run: deleteLine },
    { key: 'Mod-Shift-k', run: deleteLine },
    { key: 'Mod-Enter', run: insertLineBelowCmd },
    { key: 'Mod-Shift-Enter', run: insertLineAboveCmd },
    { key: 'Mod-Shift-ArrowUp', run: moveLineUp },
    { key: 'Mod-Shift-ArrowDown', run: moveLineDown },
    { key: 'Alt-ArrowUp', run: moveLineUp },
    { key: 'Alt-ArrowDown', run: moveLineDown },
    { key: 'Mod-q', run: toggleComment },
    { key: 'Mod-/', run: toggleComment },
    { key: 'Mod-u', run: transformSelectionCase(false) },
    { key: 'Mod-Shift-u', run: transformSelectionCase(true) },
    { key: 'Mod-j', run: joinLinesCmd },
  ])
}

const FONT_STACKS: Record<'mono' | 'sans' | 'serif', string> = {
  mono: "'SF Mono', 'JetBrains Mono', 'Cascadia Code', Menlo, Consolas, ui-monospace, monospace",
  sans: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif",
  serif: "'New York', Georgia, 'Songti SC', 'Noto Serif SC', serif",
}

function createThemeExtension(
  dark: boolean,
  fontSize: number,
  fontFamily: 'mono' | 'sans' | 'serif',
  lineHeight: number
): Extension {
  return [
    EditorView.theme(
      {
        '&': {
          height: '100%',
          backgroundColor: 'transparent',
          color: dark ? '#dde4f0' : '#1f2937',
          fontSize: `${fontSize}px`,
        },
        '.cm-scroller': {
          fontFamily: FONT_STACKS[fontFamily],
          lineHeight: String(lineHeight),
          overflow: 'auto',
        },
        '.cm-content': {
          padding: '16px 20px 40vh 10px',
          caretColor: dark ? '#8ec9ff' : '#2563eb',
        },
        '.cm-gutters': {
          backgroundColor: 'transparent',
          color: dark ? '#5c687e' : '#8592a6',
          borderRight: dark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(15,23,42,0.06)',
          paddingLeft: '8px',
          paddingRight: '6px',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'transparent',
          color: dark ? '#b8c7e0' : '#1e293b',
        },
        '.cm-activeLine': {
          backgroundColor: dark ? 'rgba(255,255,255,0.035)' : 'rgba(37,99,235,0.045)',
        },
        '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
          backgroundColor: dark ? 'rgba(116,178,255,0.24)' : 'rgba(59,130,246,0.2)',
        },
        '.cm-cursor': {
          borderLeftColor: dark ? '#8ec9ff' : '#2563eb',
          borderLeftWidth: '2px',
        },
        '.cm-foldPlaceholder': {
          backgroundColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
          border: 'none',
          color: dark ? '#9fb3d1' : '#475569',
          borderRadius: '4px',
          padding: '0 6px',
        },
        '.cm-search-match': {
          backgroundColor: dark ? 'rgba(250, 204, 21, 0.24)' : 'rgba(250, 204, 21, 0.42)',
          borderRadius: '2px',
        },
        '.cm-search-match-active': {
          backgroundColor: dark ? 'rgba(56, 189, 248, 0.36)' : 'rgba(37, 99, 235, 0.28)',
          outline: dark ? '1px solid rgba(56, 189, 248, 0.9)' : '1px solid rgba(37, 99, 235, 0.85)',
          borderRadius: '2px',
        },
        '.cm-mark-match': {
          backgroundColor: dark ? 'rgba(244, 63, 94, 0.32)' : 'rgba(244, 63, 94, 0.26)',
          borderBottom: '1px solid rgba(244, 63, 94, 0.85)',
          borderRadius: '2px',
        },
        '.cm-bookmarked-line': {
          backgroundColor: dark ? 'rgba(56, 189, 248, 0.11)' : 'rgba(37, 99, 235, 0.08)',
          boxShadow: 'inset 3px 0 0 #38bdf8',
        },
        '.cm-error-line': {
          backgroundColor: dark ? 'rgba(244, 63, 94, 0.14)' : 'rgba(225, 29, 72, 0.09)',
          boxShadow: 'inset 3px 0 0 #fb7185',
        },
        '.cm-sel-match': {
          backgroundColor: dark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(37, 99, 235, 0.13)',
          outline: dark ? '1px solid rgba(56, 189, 248, 0.36)' : '1px solid rgba(37, 99, 235, 0.32)',
          borderRadius: '2px',
        },
        '.cm-indent-guide': {
          boxShadow: dark ? 'inset 1px 0 0 rgba(255, 255, 255, 0.085)' : 'inset 1px 0 0 rgba(15, 23, 42, 0.085)',
        },
        '.cm-rb-0': { color: dark ? '#38bdf8' : '#2563eb' },
        '.cm-rb-1': { color: dark ? '#fbbf24' : '#d97706' },
        '.cm-rb-2': { color: dark ? '#c084fc' : '#7c3aed' },
        '.cm-rb-3': { color: dark ? '#34d399' : '#059669' },
        '.cm-color-swatch': {
          display: 'inline-block',
          width: '9px',
          height: '9px',
          borderRadius: '3px',
          marginRight: '4px',
          verticalAlign: 'middle',
          border: dark ? '1px solid rgba(255,255,255,0.28)' : '1px solid rgba(15,23,42,0.22)',
          boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
        },
      },
      { dark }
    ),
    syntaxHighlighting(dark ? darkHighlight : lightHighlight),
  ]
}

export function CodeEditor({
  tabId,
  value,
  language,
  dark,
  wordWrap,
  fontSize,
  fontFamily = 'mono',
  lineHeight = 1.65,
  tabSize,
  useTabs,
  showWhitespace = false,
  readOnly = false,
  showMinimap = false,
  errorLine = null,
  keymapPreset = 'notepadpp',
  gotoLine,
  selectionRange,
  searchHighlights,
  markHighlights,
  bookmarks,
  scrollToBottomSeq,
  foldAction,
  onScrollRatio,
  onChange,
  onCursorChange,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const langComp = useRef(new Compartment())
  const themeComp = useRef(new Compartment())
  const wrapComp = useRef(new Compartment())
  const indentComp = useRef(new Compartment())
  const wsComp = useRef(new Compartment())
  const readOnlyComp = useRef(new Compartment())
  const keymapComp = useRef(new Compartment())
  const onChangeRef = useRef(onChange)
  const onCursorRef = useRef(onCursorChange)
  const onScrollRatioRef = useRef(onScrollRatio)
  onScrollRatioRef.current = onScrollRatio
  const activeTabRef = useRef(tabId)
  const syncingRef = useRef(false)
  const tabStatesRef = useRef<Map<string, EditorState>>(new Map())
  const tabScrollRef = useRef<Map<string, { top: number; left: number }>>(new Map())
  const updateListenerRef = useRef<Extension | null>(null)

  onChangeRef.current = onChange
  onCursorRef.current = onCursorChange

  const makeExtensions = () => {
    if (!updateListenerRef.current) {
      updateListenerRef.current = EditorView.updateListener.of((update) => {
        if (update.docChanged && !syncingRef.current) {
          onChangeRef.current(update.state.doc.toString())
        }
        if (update.selectionSet || update.docChanged) {
          const sel = update.state.selection.main
          const line = update.state.doc.lineAt(sel.head)
          const selected = Math.abs(sel.to - sel.from)
          const rawSel =
            selected > 0 && selected <= 200 ? update.state.sliceDoc(sel.from, sel.to) : ''
          onCursorRef.current({
            line: line.number,
            col: sel.head - line.from + 1,
            selected,
            selectedText: rawSel.includes('\n') ? '' : rawSel,
            selFrom: Math.min(sel.from, sel.to),
            selTo: Math.max(sel.from, sel.to),
          })
        }
      })
    }
    return [
      basicSetup,
      rectangularSelection(),
      crosshairCursor(),
      keymapComp.current.of(createEditorKeymap(keymapPreset)),
      searchHighlightField,
      markHighlightField,
      bookmarkField,
      errorLineField,
      selectionMatchPlugin,
      indentGuidesPlugin,
      rainbowBracketsPlugin,
      colorSwatchPlugin,
      langComp.current.of(getLanguageExtension(language)),
      themeComp.current.of(createThemeExtension(dark, fontSize, fontFamily, lineHeight)),
      wrapComp.current.of(wordWrap ? EditorView.lineWrapping : []),
      wsComp.current.of(showWhitespace ? highlightWhitespace() : []),
      readOnlyComp.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
      indentComp.current.of([
        EditorState.tabSize.of(tabSize),
        indentUnit.of(useTabs ? '\t' : ' '.repeat(tabSize)),
      ]),
      updateListenerRef.current,
    ]
  }

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const state = EditorState.create({
      doc: value.replace(/\r\n?/g, '\n'),
      extensions: makeExtensions(),
    })

    const view = new EditorView({ state, parent: host })
    viewRef.current = view

    const scroller = view.scrollDOM
    const handleScroll = () => {
      if (!onScrollRatioRef.current) return
      const max = scroller.scrollHeight - scroller.clientHeight
      onScrollRatioRef.current(max > 0 ? scroller.scrollTop / max : 0)
    }
    scroller.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      scroller.removeEventListener('scroll', handleScroll)
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const normalizedValue = value.replace(/\r\n?/g, '\n')

    if (activeTabRef.current !== tabId) {
      // Preserve complete EditorState (Undo/Redo history, code folds, multi-cursors) + scroll offset
      tabStatesRef.current.set(activeTabRef.current, view.state)
      tabScrollRef.current.set(activeTabRef.current, {
        top: view.scrollDOM.scrollTop,
        left: view.scrollDOM.scrollLeft,
      })
      if (tabStatesRef.current.size > 40) {
        const oldestKey = tabStatesRef.current.keys().next().value
        if (oldestKey && oldestKey !== tabId) {
          tabStatesRef.current.delete(oldestKey)
          tabScrollRef.current.delete(oldestKey)
        }
      }

      activeTabRef.current = tabId
      const cached = tabStatesRef.current.get(tabId)
      if (cached) {
        view.setState(cached)
        // Re-sync live preferences & any external content updates
        view.dispatch({
          effects: [
            langComp.current.reconfigure(getLanguageExtension(language)),
            themeComp.current.reconfigure(createThemeExtension(dark, fontSize, fontFamily, lineHeight)),
            wrapComp.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
            wsComp.current.reconfigure(showWhitespace ? highlightWhitespace() : []),
            readOnlyComp.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
            indentComp.current.reconfigure([
              EditorState.tabSize.of(tabSize),
              indentUnit.of(useTabs ? '\t' : ' '.repeat(tabSize)),
            ]),
          ],
        })
        const cachedDoc = view.state.doc.toString()
        if (cachedDoc !== normalizedValue) {
          syncingRef.current = true
          try {
            view.dispatch({
              changes: { from: 0, to: cachedDoc.length, insert: normalizedValue },
              annotations: Transaction.addToHistory.of(false),
            })
          } finally {
            syncingRef.current = false
          }
        }
      } else {
        const fresh = EditorState.create({
          doc: normalizedValue,
          extensions: makeExtensions(),
        })
        view.setState(fresh)
      }

      const scroll = tabScrollRef.current.get(tabId)
      const targetTop = scroll?.top ?? 0
      const targetLeft = scroll?.left ?? 0
      window.requestAnimationFrame(() => {
        if (viewRef.current) {
          viewRef.current.scrollDOM.scrollTop = targetTop
          viewRef.current.scrollDOM.scrollLeft = targetLeft
        }
      })

      const sel = view.state.selection.main
      const line = view.state.doc.lineAt(sel.head)
      const selected = Math.abs(sel.to - sel.from)
      onCursorRef.current({
        line: line.number,
        col: sel.head - line.from + 1,
        selected,
        selectedText: '',
        selFrom: Math.min(sel.from, sel.to),
        selTo: Math.max(sel.from, sel.to),
      })
      return
    }

    const currentDoc = view.state.doc.toString()
    if (currentDoc !== normalizedValue) {
      syncingRef.current = true
      try {
        view.dispatch({
          changes: { from: 0, to: currentDoc.length, insert: normalizedValue },
        })
      } finally {
        syncingRef.current = false
      }
    }
  }, [tabId, value])

  useEffect(() => {
    const view = viewRef.current
    if (!view || !foldAction) return
    if (foldAction.kind === 'foldAll') foldAll(view)
    else unfoldAll(view)
  }, [foldAction])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({ effects: setErrorLine.of(errorLine ?? null) })
  }, [errorLine, tabId])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({ effects: keymapComp.current.reconfigure(createEditorKeymap(keymapPreset)) })
  }, [keymapPreset])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: langComp.current.reconfigure(getLanguageExtension(language)),
    })
  }, [language])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: themeComp.current.reconfigure(createThemeExtension(dark, fontSize, fontFamily, lineHeight)),
    })
  }, [dark, fontSize, fontFamily, lineHeight])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: wrapComp.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
    })
  }, [wordWrap])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: wsComp.current.reconfigure(showWhitespace ? highlightWhitespace() : []),
    })
  }, [showWhitespace])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: readOnlyComp.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    })
  }, [readOnly])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: indentComp.current.reconfigure([
        EditorState.tabSize.of(tabSize),
        indentUnit.of(useTabs ? '\t' : ' '.repeat(tabSize)),
      ]),
    })
  }, [tabSize, useTabs])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: setSearchHighlights.of(
        searchHighlights ?? { matches: [], activeIdx: -1 }
      ),
    })
  }, [searchHighlights, tabId])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: setMarkHighlights.of(markHighlights ?? []),
    })
  }, [markHighlights, tabId])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: setBookmarkLines.of(bookmarks),
    })
  }, [bookmarks, tabId])

  useEffect(() => {
    const view = viewRef.current
    if (!view || scrollToBottomSeq === 0) return
    const endPos = view.state.doc.length
    view.dispatch({
      selection: { anchor: endPos },
      effects: EditorView.scrollIntoView(endPos, { y: 'end' }),
    })
  }, [scrollToBottomSeq])

  useEffect(() => {
    const view = viewRef.current
    if (!view || !gotoLine) return
    const clamped = Math.max(1, Math.min(gotoLine.line, view.state.doc.lines))
    const lineObj = view.state.doc.line(clamped)
    view.dispatch({
      selection: { anchor: lineObj.from },
      effects: EditorView.scrollIntoView(lineObj.from, { y: 'center' }),
    })
    view.focus()
  }, [gotoLine])

  useEffect(() => {
    const view = viewRef.current
    if (!view || !selectionRange) return
    const max = view.state.doc.length
    const from = Math.max(0, Math.min(selectionRange.from, max))
    const to = Math.max(from, Math.min(selectionRange.to, max))
    view.dispatch({
      selection: { anchor: from, head: to },
      effects: EditorView.scrollIntoView(from, { y: 'center' }),
    })
  }, [selectionRange])

  const minimapRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!showMinimap) return
    const canvas = minimapRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = 84
    const h = canvas.clientHeight || 500
    canvas.width = w
    canvas.height = h
    ctx.clearRect(0, 0, w, h)

    const lines = value.split(/\r?\n/)
    const total = Math.max(1, lines.length)
    const maxSample = Math.min(total, Math.floor(h / 2))
    const step = total / maxSample

    ctx.fillStyle = dark ? 'rgba(203, 213, 225, 0.32)' : 'rgba(51, 65, 85, 0.28)'
    for (let i = 0; i < maxSample; i += 1) {
      const ln = lines[Math.floor(i * step)] ?? ''
      if (!ln.trim()) continue
      const indent = (ln.match(/^[ \t]*/) || [''])[0].length
      const contentLen = Math.min(72, Math.max(4, ln.trim().length * 0.72))
      const x = Math.min(36, 4 + indent * 1.2)
      ctx.fillRect(x, i * 2 + 2, Math.min(w - x - 4, contentLen), 1.3)
    }
  }, [dark, showMinimap, value])

  const seekMinimap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const view = viewRef.current
    const canvas = minimapRef.current
    if (!view || !canvas) return
    const rect = canvas.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)))
    const scroller = view.scrollDOM
    scroller.scrollTop = ratio * Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  }

  return (
    <div className="editor-pane-shell">
      <div ref={hostRef} className="cm-host" />
      {showMinimap && (
        <canvas
          ref={minimapRef}
          className="editor-minimap"
          onMouseDown={(e) => seekMinimap(e)}
          onMouseMove={(e) => { if (e.buttons === 1) seekMinimap(e) }}
        />
      )}
    </div>
  )
}
