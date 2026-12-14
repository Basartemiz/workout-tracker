import { createContext, useContext, useState, type ReactNode } from 'react'
import { translate, type Language, type TKey } from './i18n'

// Settings (including the AI key) are kept in localStorage on this device only.
// They are deliberately NOT part of the JSON export, so a backup file never contains the key.

export type Settings = {
  language: Language
  baseUrl: string // any OpenAI-compatible API, e.g. https://api.openai.com/v1
  model: string
  apiKey: string
  transcriptionModel: string
}

const STORAGE_KEY = 'settings'

const DEFAULTS: Settings = {
  language: 'tr',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-5-mini',
  apiKey: '',
  transcriptionModel: 'whisper-1',
}

export function loadSettings(): Settings {
  return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') }
}

type SettingsContextValue = { settings: Settings; saveSettings: (changes: Partial<Settings>) => void }

const SettingsContext = createContext<SettingsContextValue>(null!)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(loadSettings)

  function saveSettings(changes: Partial<Settings>) {
    const next = { ...settings, ...changes }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setSettings(next)
  }

  return <SettingsContext value={{ settings, saveSettings }}>{children}</SettingsContext>
}

export const useSettings = () => useContext(SettingsContext)

/** Returns t(key, vars) for the current language. */
export function useT() {
  const { language } = useSettings().settings
  return (key: TKey, vars?: Record<string, string | number>) => translate(language, key, vars)
}

export type T = ReturnType<typeof useT>
