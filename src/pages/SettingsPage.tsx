import { exportDB, importInto } from 'dexie-export-import'
import { useState } from 'react'
import { askAi } from '../ai'
import { db, today } from '../db'
import { useSettings, useT } from '../settings'

// Model names change often: check your provider's docs for the current ones.
const PRESETS = [
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-5-mini' },
  { name: 'Anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-haiku-5-5' },
  { name: 'xAI', baseUrl: 'https://api.x.ai/v1', model: 'grok-4' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-5-mini' },
]

export default function SettingsPage() {
  const t = useT()
  const { settings, saveSettings } = useSettings()
  const [testMessage, setTestMessage] = useState('')

  async function testConnection() {
    setTestMessage(t('aiThinking'))
    try {
      setTestMessage(`✅ ${await askAi('Reply with one short, friendly sentence.', 'Hello!')}`)
    } catch (error) {
      setTestMessage(`❌ ${error}`)
    }
  }

  async function exportData() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(await exportDB(db, { prettyJson: true }))
    link.download = `workout-backup-${today()}.json`
    link.click()
  }

  async function importData(file: File | undefined) {
    if (!file || !confirm(t('confirmImport'))) return
    try {
      await importInto(db, file, { clearTablesBeforeImport: true })
      alert(t('importDone'))
    } catch (error) {
      alert(String(error))
    }
  }

  async function deleteAllData() {
    if (confirm(t('confirmDeleteAll'))) await Promise.all(db.tables.map((table) => table.clear()))
  }

  return (
    <div className="page">
      <h1>{t('tabSettings')}</h1>

      <div className="card">
        <h2>{t('language')}</h2>
        <div className="segmented">
          <button className={settings.language === 'tr' ? 'active' : ''} onClick={() => saveSettings({ language: 'tr' })}>
            Türkçe
          </button>
          <button className={settings.language === 'en' ? 'active' : ''} onClick={() => saveSettings({ language: 'en' })}>
            English
          </button>
        </div>
      </div>

      <div className="card">
        <h2>🤖 {t('aiProvider')}</h2>
        <p className="muted small">{t('aiExplained')}</p>
        <div className="row wrap">
          {PRESETS.map((preset) => (
            <button key={preset.name} className="btn small" onClick={() => saveSettings({ baseUrl: preset.baseUrl, model: preset.model })}>
              {preset.name}
            </button>
          ))}
        </div>
        <label className="field">
          {t('baseUrl')}
          <input value={settings.baseUrl} onChange={(e) => saveSettings({ baseUrl: e.target.value })} autoCapitalize="off" />
        </label>
        <label className="field">
          {t('model')}
          <input value={settings.model} onChange={(e) => saveSettings({ model: e.target.value })} autoCapitalize="off" />
        </label>
        <label className="field">
          {t('apiKey')}
          <input
            type="password"
            value={settings.apiKey}
            onChange={(e) => saveSettings({ apiKey: e.target.value })}
            placeholder="sk-..."
            autoComplete="off"
          />
        </label>
        <label className="field">
          {t('transcriptionModel')}
          <input
            value={settings.transcriptionModel}
            onChange={(e) => saveSettings({ transcriptionModel: e.target.value })}
            autoCapitalize="off"
          />
        </label>
        <p className="muted small">🔒 {t('keyStaysLocal')}</p>
        <button className="btn" disabled={!settings.apiKey} onClick={testConnection}>
          {t('testConnection')}
        </button>
        {testMessage && <p className="small">{testMessage}</p>}
      </div>

      <div className="card">
        <h2>💾 {t('data')}</h2>
        <p className="muted small">{t('dataExplained')}</p>
        <button className="btn" onClick={exportData}>
          ⬇️ {t('exportData')}
        </button>
        <label className="btn">
          ⬆️ {t('importData')}
          <input type="file" accept="application/json,.json" hidden onChange={(e) => importData(e.target.files?.[0])} />
        </label>
        <button className="btn danger-text" onClick={deleteAllData}>
          {t('deleteAllData')}
        </button>
      </div>
    </div>
  )
}
