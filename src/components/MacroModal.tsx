import { useState } from 'react'
import { Play, Plus, Save, Trash2, X } from 'lucide-react'
import { linesToSqlIn, sortJsonKeys } from '../lib/devTools'

export type MacroOpKind =
  | 'trim'
  | 'removeEmpty'
  | 'dedupe'
  | 'sort'
  | 'upper'
  | 'lower'
  | 'regexReplace'
  | 'wrap'
  | 'jsonSort'
  | 'sqlIn'

export interface MacroStep {
  id: string
  op: MacroOpKind
  arg1?: string
  arg2?: string
}

export interface SavedMacro {
  id: string
  name: string
  steps: MacroStep[]
}

const STORAGE_KEY = 'editormm-macros-v1'

const BUILTIN_MACROS: SavedMacro[] = [
  {
    id: 'builtin-clean',
    name: '清理空白行 + 去重 + 排序',
    steps: [
      { id: 's1', op: 'trim' },
      { id: 's2', op: 'removeEmpty' },
      { id: 's3', op: 'dedupe' },
      { id: 's4', op: 'sort' },
    ],
  },
  {
    id: 'builtin-json',
    name: 'JSON 格式化并按键排序',
    steps: [{ id: 's1', op: 'jsonSort' }],
  },
  {
    id: 'builtin-sql',
    name: '清洗列表并转 SQL IN (...)',
    steps: [
      { id: 's1', op: 'trim' },
      { id: 's2', op: 'removeEmpty' },
      { id: 's3', op: 'dedupe' },
      { id: 's4', op: 'sqlIn' },
    ],
  },
]

export function runMacroSteps(input: string, steps: MacroStep[], repeat = 1): string {
  let text = input
  const times = Math.max(1, Math.min(50, repeat))
  for (let r = 0; r < times; r += 1) {
    for (const step of steps) {
      const lines = text.split(/\r?\n/)
      if (step.op === 'trim') {
        text = lines.map((l) => l.trim()).join('\n')
      } else if (step.op === 'removeEmpty') {
        text = lines.filter((l) => l.trim().length > 0).join('\n')
      } else if (step.op === 'dedupe') {
        text = Array.from(new Set(lines)).join('\n')
      } else if (step.op === 'sort') {
        text = [...lines].sort((a, b) => a.localeCompare(b)).join('\n')
      } else if (step.op === 'upper') {
        text = text.toUpperCase()
      } else if (step.op === 'lower') {
        text = text.toLowerCase()
      } else if (step.op === 'regexReplace') {
        if (step.arg1) {
          const re = new RegExp(step.arg1, 'g')
          text = text.replace(re, step.arg2 ?? '')
        }
      } else if (step.op === 'wrap') {
        const pre = step.arg1 ?? ''
        const suf = step.arg2 ?? ''
        text = lines.map((l) => (l.length > 0 ? `${pre}${l}${suf}` : l)).join('\n')
      } else if (step.op === 'jsonSort') {
        text = sortJsonKeys(text)
      } else if (step.op === 'sqlIn') {
        text = linesToSqlIn(text)
      }
    }
  }
  return text
}

interface MacroModalProps {
  open: boolean
  locale: 'zh' | 'en'
  onClose: () => void
  onExecute: (steps: MacroStep[], repeat: number) => void
}

export function MacroModal({ open, locale, onClose, onExecute }: MacroModalProps) {
  const zh = locale === 'zh'
  const [saved, setSaved] = useState<SavedMacro[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed as SavedMacro[]
      }
    } catch {
      // ignore
    }
    return BUILTIN_MACROS
  })
  const [steps, setSteps] = useState<MacroStep[]>(BUILTIN_MACROS[0].steps)
  const [macroName, setMacroName] = useState('')
  const [repeat, setRepeat] = useState(1)

  if (!open) return null

  const opLabels: Record<MacroOpKind, string> = {
    trim: zh ? '去除每行首尾空白' : 'Trim Line Spaces',
    removeEmpty: zh ? '删除空行' : 'Remove Empty Lines',
    dedupe: zh ? '去除重复行' : 'Deduplicate Lines',
    sort: zh ? '按字母排序' : 'Sort Lines (A→Z)',
    upper: zh ? '全部转大写' : 'UPPERCASE',
    lower: zh ? '全部转小写' : 'lowercase',
    regexReplace: zh ? '正则替换' : 'Regex Replace',
    wrap: zh ? '行首/行尾添加前后缀' : 'Add Prefix / Suffix',
    jsonSort: zh ? 'JSON 格式化并按键排序' : 'Format & Sort JSON Keys',
    sqlIn: zh ? '多行转 SQL IN (...)' : 'Lines → SQL IN (...)',
  }

  const persistSaved = (next: SavedMacro[]) => {
    setSaved(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const addStep = (op: MacroOpKind) => {
    setSteps((prev) => [...prev, { id: crypto.randomUUID(), op, arg1: '', arg2: '' }])
  }

  const saveCurrentMacro = () => {
    const name = macroName.trim() || (zh ? `自定义宏 ${saved.length + 1}` : `Macro ${saved.length + 1}`)
    if (steps.length === 0) return
    const next: SavedMacro[] = [{ id: crypto.randomUUID(), name, steps }, ...saved]
    persistSaved(next)
    setMacroName('')
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card macro-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <div className="modal-title">{zh ? '宏与批量文本流水线' : 'Macro & Text Pipeline Studio'}</div>
          <button type="button" className="mini-btn" onClick={onClose}><X size={14} /></button>
        </div>

        <div className="macro-presets">
          {saved.map((m) => (
            <div key={m.id} className="macro-preset-chip">
              <button type="button" className="macro-preset-load" onClick={() => setSteps(m.steps)}>
                {m.name}
              </button>
              {!m.id.startsWith('builtin-') && (
                <button
                  type="button"
                  className="lg-inline-btn"
                  title={zh ? '删除预设' : 'Delete preset'}
                  onClick={() => persistSaved(saved.filter((x) => x.id !== m.id))}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="macro-steps-list">
          {steps.length === 0 ? (
            <div className="results-empty">{zh ? '点击下方按钮添加处理步骤…' : 'Add pipeline steps below…'}</div>
          ) : (
            steps.map((st, idx) => (
              <div key={st.id} className="macro-step-row">
                <span className="macro-step-idx">{idx + 1}</span>
                <span className="macro-step-name">{opLabels[st.op]}</span>
                {(st.op === 'regexReplace' || st.op === 'wrap') && (
                  <div className="macro-step-args">
                    <input
                      placeholder={st.op === 'regexReplace' ? (zh ? '正则…' : 'Regex…') : (zh ? '前缀…' : 'Prefix…')}
                      value={st.arg1 ?? ''}
                      onChange={(e) =>
                        setSteps((prev) => prev.map((x) => (x.id === st.id ? { ...x, arg1: e.target.value } : x)))
                      }
                    />
                    <input
                      placeholder={st.op === 'regexReplace' ? (zh ? '替换为…' : 'Replace…') : (zh ? '后缀…' : 'Suffix…')}
                      value={st.arg2 ?? ''}
                      onChange={(e) =>
                        setSteps((prev) => prev.map((x) => (x.id === st.id ? { ...x, arg2: e.target.value } : x)))
                      }
                    />
                  </div>
                )}
                <button
                  type="button"
                  className="lg-inline-btn"
                  onClick={() => setSteps((prev) => prev.filter((x) => x.id !== st.id))}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="macro-add-bar">
          {(Object.keys(opLabels) as MacroOpKind[]).map((op) => (
            <button key={op} type="button" className="lg-chip" onClick={() => addStep(op)}>
              <Plus size={10} /> {opLabels[op]}
            </button>
          ))}
        </div>

        <div className="macro-foot">
          <div className="lg-input-shell" style={{ flex: 1, height: 28 }}>
            <input
              placeholder={zh ? '保存为预设名称…' : 'Save preset name…'}
              value={macroName}
              onChange={(e) => setMacroName(e.target.value)}
            />
          </div>
          <button type="button" className="lg-act-btn" onClick={saveCurrentMacro}>
            <Save size={12} /> {zh ? '保存预设' : 'Save'}
          </button>
          <div className="macro-repeat">
            <span>{zh ? '重复' : '×'}</span>
            <input
              type="number"
              min={1}
              max={50}
              value={repeat}
              onChange={(e) => setRepeat(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
            />
          </div>
          <button
            type="button"
            className="lg-act-btn primary"
            disabled={steps.length === 0}
            onClick={() => onExecute(steps, repeat)}
          >
            <Play size={12} /> {zh ? '运行宏' : 'Run Macro'}
          </button>
        </div>
      </div>
    </div>
  )
}
