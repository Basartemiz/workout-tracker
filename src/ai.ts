import { loadSettings, type Settings } from './settings'

// Two kinds of AI provider, both called with plain fetch straight from the browser:
// - "openai": any OpenAI-compatible API (OpenAI, xAI, OpenRouter, ...) at settings.baseUrl
// - "anthropic": Anthropic's own Messages API (Claude)

export const hasAiKey = () => loadSettings().apiKey.trim() !== ''

/** Speech-to-text needs an OpenAI-style /audio/transcriptions endpoint; Anthropic has none. */
export const canTranscribe = () => hasAiKey() && loadSettings().provider === 'openai'

function request(settings: Settings, path: string, body: BodyInit, contentType?: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${settings.apiKey.trim()}` }
  if (contentType) headers['Content-Type'] = contentType
  return fetch(settings.baseUrl.replace(/\/+$/, '') + path, { method: 'POST', headers, body })
}

async function readJson(response: Response) {
  if (!response.ok) throw new Error(`AI error ${response.status}: ${(await response.text()).slice(0, 300)}`)
  return response.json()
}

async function askOpenAi(settings: Settings, system: string, user: string): Promise<string> {
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]
  const response = await request(settings, '/chat/completions', JSON.stringify({ model: settings.model, messages }), 'application/json')
  return (await readJson(response)).choices[0].message.content
}

async function askAnthropic(settings: Settings, system: string, user: string): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': settings.apiKey.trim(),
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true', // Anthropic only allows browser calls with this header
      'content-type': 'application/json',
    },
    // max_tokens caps the reply length (thinking included); 16000 leaves plenty of room without risking a timeout.
    body: JSON.stringify({ model: settings.model, max_tokens: 16000, system, messages: [{ role: 'user', content: user }] }),
  })
  const reply: { stop_reason: string; content: { type: string; text?: string }[] } = await readJson(response)
  if (reply.stop_reason === 'refusal') throw new Error('The AI declined this request.')
  // The reply is a list of blocks. Current Claude models think before answering, so besides the "text" blocks
  // (the answer) there can be "thinking" blocks, which are skipped.
  return reply.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
}

/** Sends one system + user message and returns the reply text. */
export async function askAi(system: string, user: string): Promise<string> {
  const settings = loadSettings()
  const fullSystem = system + (settings.language === 'tr' ? '\nAnswer in Turkish.' : '\nAnswer in English.')
  return settings.provider === 'anthropic' ? askAnthropic(settings, fullSystem, user) : askOpenAi(settings, fullSystem, user)
}

/** Like askAi, but the reply must be a JSON object, which is parsed and returned. */
export async function askAiJson<T>(system: string, user: string): Promise<T> {
  const reply = await askAi(system + '\nReply with a single JSON object only, no markdown.', user)
  // Cut away any text or ```json fences around the object.
  return JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1))
}

/** Turns recorded speech into text with an OpenAI-compatible, Whisper-style transcription endpoint. */
export async function transcribe(audio: Blob): Promise<string> {
  const settings = loadSettings()
  const extension = audio.type.includes('mp4') ? 'mp4' : audio.type.includes('ogg') ? 'ogg' : 'webm' // Safari records mp4
  const form = new FormData()
  form.append('file', audio, `speech.${extension}`)
  form.append('model', settings.transcriptionModel)
  form.append('language', settings.language)
  return (await readJson(await request(settings, '/audio/transcriptions', form))).text
}
