export interface AiConfig {
  endpoint: string
  model: string
  apiKey: string
}

export const AI_PROVIDER_PRESETS: Array<{ id: string; label: string; endpoint: string; model: string }> = [
  { id: 'ollama', label: 'Ollama (Local)', endpoint: 'http://localhost:11434/v1/chat/completions', model: 'qwen2.5-coder:7b' },
  { id: 'deepseek', label: 'DeepSeek', endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-chat' },
  { id: 'openai', label: 'OpenAI', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  { id: 'gemini', label: 'Gemini (OAI)', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.5-flash' },
]

export const DEFAULT_AI_CONFIG: AiConfig = {
  endpoint: AI_PROVIDER_PRESETS[0].endpoint,
  model: AI_PROVIDER_PRESETS[0].model,
  apiKey: '',
}

const STORAGE_KEY = 'editormm-ai-cfg-v5'

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_AI_CONFIG
    const parsed = JSON.parse(raw)
    return {
      endpoint: typeof parsed.endpoint === 'string' && parsed.endpoint.trim() ? parsed.endpoint : DEFAULT_AI_CONFIG.endpoint,
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model : DEFAULT_AI_CONFIG.model,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    }
  } catch {
    return DEFAULT_AI_CONFIG
  }
}

export function saveAiConfig(cfg: AiConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
  } catch {
    // ignore
  }
}

export function buildAiRequestPayload(
  model: string,
  instruction: string,
  contextText: string,
  language: string
) {
  const trimmedCtx = contextText.slice(0, 24000)
  return {
    model,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content: 'You are a concise, precise assistant embedded inside Editor-- (a lightweight code & text editor). Answer directly without filler.',
      },
      {
        role: 'user',
        content: trimmedCtx
          ? `${instruction}\n\n[Language: ${language}]\n\`\`\`\n${trimmedCtx}\n\`\`\``
          : instruction,
      },
    ],
  }
}

export async function runAiCompletion(
  cfg: AiConfig,
  instruction: string,
  contextText: string,
  language: string
): Promise<string> {
  const url = cfg.endpoint.trim()
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('Invalid AI endpoint URL (must start with http:// or https://)')
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (cfg.apiKey.trim()) {
    headers.Authorization = `Bearer ${cfg.apiKey.trim()}`
  }
  const payload = buildAiRequestPayload(cfg.model.trim() || 'gpt-4o-mini', instruction, contextText, language)
  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '')
    throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 240) || resp.statusText}`)
  }
  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = data.choices?.[0]?.message?.content
  if (typeof content !== 'string') {
    throw new Error('Unexpected response format from AI endpoint')
  }
  return content.trim()
}
