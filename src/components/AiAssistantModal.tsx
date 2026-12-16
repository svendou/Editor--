import React, { useState } from 'react'
import { Copy, FilePlus2, Replace, Send, Sparkles, X } from 'lucide-react'
import {
  AI_PROVIDER_PRESETS,
  loadAiConfig,
  runAiCompletion,
  saveAiConfig,
  type AiConfig,
} from '../lib/aiClient'

interface AiAssistantModalProps {
  open: boolean
  locale: 'zh' | 'en'
  targetText: string
  hasSelection: boolean
  language: string
  onApplyText: (nextText: string) => void
  onExportTab: (title: string, text: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

const QUICK_PROMPTS = [
  { id: 'explain', zh: '解释这段代码', en: 'Explain Code', promptZh: '用简洁中文解释下面这段代码的核心逻辑与潜在问题：', promptEn: 'Explain the logic and potential issues in this code concisely:' },
  { id: 'log', zh: '分析报错日志', en: 'Analyze Error Log', promptZh: '总结下面日志中的核心报错根因并给出排查建议：', promptEn: 'Summarize the root cause of errors in this log and suggest fixes:' },
  { id: 'regex', zh: '生成正则表达式', en: 'Generate Regex', promptZh: '根据下面描述或样本，给出精确的正则表达式与简短说明：', promptEn: 'Generate a precise regex for this sample or requirement:' },
  { id: 'refactor', zh: '重构/优化代码', en: 'Refactor Code', promptZh: '优化并重构下面代码，保持逻辑等价，只输出改进后的代码：', promptEn: 'Refactor and improve this code while preserving behavior:' },
  { id: 'translate', zh: '中英技术润色', en: 'Translate / Polish', promptZh: '将下面技术文本翻译或润色为更清晰专业的表达：', promptEn: 'Translate or polish this technical text clearly:' },
]

export const AiAssistantModal = React.memo(function AiAssistantModal({
  open,
  locale,
  targetText,
  hasSelection,
  language,
  onApplyText,
  onExportTab,
  onNotify,
  onClose,
}: AiAssistantModalProps) {
  const zh = locale === 'zh'
  const [cfg, setCfg] = useState<AiConfig>(loadAiConfig)
  const [showCfg, setShowCfg] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (!open) return null

  const updateCfg = (next: AiConfig) => {
    setCfg(next)
    saveAiConfig(next)
  }

  const run = async (customPrompt?: string) => {
    const q = (customPrompt ?? prompt).trim()
    if (!q) return
    setLoading(true)
    setError('')
    try {
      const res = await runAiCompletion(cfg, q, targetText, language)
      setOutput(res)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card glass-float log-modal"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          }
        }}
      >
        <div className="modal-head-row">
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <Sparkles size={15} />
            <span>{zh ? 'AI 轻助手（BYOK / 本地 Ollama）' : 'AI Assistant (BYOK / Local Ollama)'}</span>
            <span className="clip-count-pill">
              {hasSelection ? (zh ? '已带入选区' : 'Selection') : (zh ? '已带入全文' : 'Full Doc')}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className={'mini-action' + (showCfg ? ' active' : '')} onClick={() => setShowCfg((v) => !v)}>
              {zh ? '模型配置' : 'API Config'}
            </button>
            <button type="button" className="mini-btn" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        {showCfg && (
          <div className="health-diag" style={{ gap: 8 }}>
            <div className="log-controls-row">
              {AI_PROVIDER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={'lg-chip' + (cfg.endpoint === p.endpoint ? ' active' : '')}
                  onClick={() => updateCfg({ ...cfg, endpoint: p.endpoint, model: p.model })}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input
              className="modal-input"
              style={{ fontSize: 12, fontFamily: 'var(--font-mono, monospace)' }}
              value={cfg.endpoint}
              onChange={(e) => updateCfg({ ...cfg, endpoint: e.target.value })}
              placeholder="Endpoint URL (OpenAI-compatible)"
            />
            <div className="log-controls-row">
              <input
                className="modal-input"
                style={{ flex: 1, fontSize: 12 }}
                value={cfg.model}
                onChange={(e) => updateCfg({ ...cfg, model: e.target.value })}
                placeholder="Model name"
              />
              <input
                type="password"
                className="modal-input"
                style={{ flex: 1, fontSize: 12 }}
                value={cfg.apiKey}
                onChange={(e) => updateCfg({ ...cfg, apiKey: e.target.value })}
                placeholder={zh ? 'API Key（本地 Ollama 可留空）' : 'API Key (blank for local Ollama)'}
              />
            </div>
          </div>
        )}

        <div className="log-controls-row">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.id}
              type="button"
              className="lg-chip"
              disabled={loading}
              onClick={() => {
                const text = zh ? qp.promptZh : qp.promptEn
                setPrompt(text)
                void run(text)
              }}
            >
              {zh ? qp.zh : qp.en}
            </button>
          ))}
        </div>

        <div className="log-controls-row">
          <input
            className="modal-input"
            style={{ flex: 1 }}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !loading) {
                e.preventDefault()
                void run()
              }
            }}
            placeholder={zh ? '输入指令（Enter 发送，完全按需请求不自动上传）…' : 'Enter instruction (Enter to send)…'}
          />
          <button type="button" className="lg-act-btn primary" disabled={loading || !prompt.trim()} onClick={() => void run()}>
            <Send size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
            {loading ? (zh ? '思考中…' : 'Running…') : (zh ? '发送' : 'Send')}
          </button>
        </div>

        {error && <div className="log-err-bar">{error}</div>}

        <div className="col-preview-box" style={{ flex: 1 }}>
          <pre className="col-preview-pre" style={{ maxHeight: '38vh' }}>
            {output || (zh ? '点击上方快捷指令或输入问题开始（支持本地 Ollama / DeepSeek / OpenAI / Gemini）。' : 'Pick a quick action or enter a prompt.')}
          </pre>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="lg-act-btn"
            disabled={!output}
            onClick={async () => {
              await navigator.clipboard.writeText(output)
              onNotify(zh ? '已复制 AI 回复' : 'Copied AI response')
            }}
          >
            <Copy size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '复制' : 'Copy'}
          </button>
          <button
            type="button"
            className="lg-act-btn"
            disabled={!output}
            onClick={() => {
              onExportTab('ai-result.md', output)
              onClose()
            }}
          >
            <FilePlus2 size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {zh ? '导出新标签' : 'New Tab'}
          </button>
          <button
            type="button"
            className="lg-act-btn primary"
            disabled={!output}
            onClick={() => {
              onApplyText(output)
              onClose()
            }}
          >
            <Replace size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            {hasSelection ? (zh ? '替换选区' : 'Replace Selection') : (zh ? '替换全文' : 'Replace Doc')}
          </button>
        </div>
      </div>
    </div>
  )
})
