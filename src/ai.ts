import { loadSettings, type Settings } from './settings'

// A tiny client for any OpenAI-compatible API (OpenAI, xAI, Anthropic's compatibility endpoint, OpenRouter, ...).
// Plain fetch with only the headers we need, so as many providers as possible accept the browser request.

export const hasAiKey = () => loadSettings().apiKey.trim() !== ''

function request(settings: Settings, path: string, body: BodyInit, contentType?: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${settings.apiKey.trim()}` }
  if (contentType) headers['Content-Type'] = contentType
  // Anthropic only allows calls straight from a browser when this header is present.
  if (settings.baseUrl.includes('anthropic.com')) headers['anthropic-dangerous-direct-browser-access'] = 'true'
  return fetch(settings.baseUrl.replace(/\/+$/, '') + path, { method: 'POST', headers, body })
}

async function readJson(response: Response) {
  if (!response.ok) throw new Error(`AI error ${response.status}: ${(await response.text()).slice(0, 300)}`)
  return response.json()
}

/** Sends one system + user message and returns the reply text. */
export async function askAi(system: string, user: string): Promise<string> {
  const settings = loadSettings()
  const messages = [
    { role: 'system', content: system + (settings.language === 'tr' ? '\nAnswer in Turkish.' : '\nAnswer in English.') },
    { role: 'user', content: user },
  ]
  const response = await request(settings, '/chat/completions', JSON.stringify({ model: settings.model, messages }), 'application/json')
  return (await readJson(response)).choices[0].message.content
}

/** Like askAi, but the reply must be a JSON object, which is parsed and returned. */
export async function askAiJson<T>(system: string, user: string): Promise<T> {
  const reply = await askAi(system + '\nReply with a single JSON object only, no markdown.', user)
  // Cut away any text or ```json fences around the object.
  return JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1))
}

/** Turns recorded speech into text with the provider's Whisper-style transcription endpoint. */
export async function transcribe(audio: Blob): Promise<string> {
  const settings = loadSettings()
  const extension = audio.type.includes('mp4') ? 'mp4' : audio.type.includes('ogg') ? 'ogg' : 'webm' // Safari records mp4
  const form = new FormData()
  form.append('file', audio, `speech.${extension}`)
  form.append('model', settings.transcriptionModel)
  form.append('language', settings.language)
  return (await readJson(await request(settings, '/audio/transcriptions', form))).text
}
