import { useState } from 'react'
import { askAi } from '../ai'
import { exportBackup, importBackup } from '../backup'
import { db, today } from '../db'
import { useSettings, useT, type Provider } from '../settings'
import { getSource, removeSource } from '../sync'

// Model names change often: check your provider's docs for the current ones.
const OPENAI_PRESETS = [
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-5-mini' },
  { name: 'xAI', baseUrl: 'https://api.x.ai/v1', model: 'grok-4' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-5-mini' },
]
const CLAUDE_MODEL = 'claude-opus-5-5' // https://platform.claude.com/docs/en/about-claude/models/overview

export default function SettingsPage() {
  const t = useT()
  const { settings, saveSettings } = useSettings()
  const [testMessage, setTestMessage] = useState('')
  const [pastedBackup, setPastedBackup] = useState('')
  const [source, setSource] = useState(getSource)
  const isAnthropic = settings.provider === 'anthropic'

  const chooseOpenAiPreset = (preset: (typeof OPENAI_PRESETS)[number]) =>
    saveSettings({ provider: 'openai', baseUrl: preset.baseUrl, model: preset.model })

  /** Switching to the other provider fills in its default model (and for OpenAI-compatible, the OpenAI address). */
  function switchProvider(provider: Provider) {
    if (provider === settings.provider) return // keep a custom address or model
    if (provider === 'anthropic') saveSettings({ provider, model: CLAUDE_MODEL })
    else chooseOpenAiPreset(OPENAI_PRESETS[0])
  }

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
    link.href = URL.createObjectURL(await exportBackup())
    link.download = `workout-backup-${today()}.json`
    link.click()
  }

  /** backup: a file picked from Files, or pasted JSON text. */
  async function importData(backup: Blob | string | undefined) {
    if (!backup || !confirm(t('confirmImport'))) return
    try {
      await importBackup(backup)
      setPastedBackup('')
      alert(t('importDone'))
    } catch (error) {
      alert(String(error))
    }
  }

  function removeProgramSource() {
    if (!confirm(t('confirmRemoveSource'))) return
    removeSource()
    setSource(null)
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
        <div className="segmented">
          <button className={isAnthropic ? '' : 'active'} onClick={() => switchProvider('openai')}>
            {t('providerOpenAi')}
          </button>
          <button className={isAnthropic ? 'active' : ''} onClick={() => switchProvider('anthropic')}>
            Anthropic (Claude)
          </button>
        </div>
        {isAnthropic ? (
          <p className="muted small">{t('anthropicExplained')}</p>
        ) : (
          <>
            <div className="row wrap">
              {OPENAI_PRESETS.map((preset) => (
                <button key={preset.name} className="btn small" onClick={() => chooseOpenAiPreset(preset)}>
                  {preset.name}
                </button>
              ))}
            </div>
            <label className="field">
              {t('baseUrl')}
              <input value={settings.baseUrl} onChange={(e) => saveSettings({ baseUrl: e.target.value })} autoCapitalize="off" />
            </label>
          </>
        )}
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
            placeholder={isAnthropic ? 'sk-ant-...' : 'sk-...'}
            autoComplete="off"
          />
        </label>
        {!isAnthropic && (
          <label className="field">
            {t('transcriptionModel')}
            <input
              value={settings.transcriptionModel}
              onChange={(e) => saveSettings({ transcriptionModel: e.target.value })}
              autoCapitalize="off"
            />
          </label>
        )}
        <p className="muted small">🔒 {t('keyStaysLocal')}</p>
        <button className="btn" disabled={!settings.apiKey} onClick={testConnection}>
          {t('testConnection')}
        </button>
        {testMessage && <p className="small">{testMessage}</p>}
      </div>

      {source && (
        <div className="card">
          <h2>🔄 {t('programSource')}</h2>
          <p className="muted small">{t('programSourceExplained')}</p>
          <p className="small source">{source}</p>
          <button className="btn danger-text" onClick={removeProgramSource}>
            {t('removeSource')}
          </button>
        </div>
      )}

      <div className="card">
        <h2>💾 {t('data')}</h2>
        <p className="muted small">{t('dataExplained')}</p>
        <button className="btn" onClick={exportData}>
          ⬇️ {t('exportData')}
        </button>
        <label className="btn">
          ⬆️ {t('importData')}
          <input
            type="file"
            accept=".json,application/json,text/plain" // text/plain too, in case iPhone Files doesn't see the file as JSON
            hidden
            onChange={(e) => {
              importData(e.target.files?.[0])
              e.target.value = '' // so picking the same file again still triggers onChange
            }}
          />
        </label>
        <textarea rows={3} value={pastedBackup} onChange={(e) => setPastedBackup(e.target.value)} placeholder={t('pasteBackup')} />
        <button className="btn" disabled={!pastedBackup.trim()} onClick={() => importData(pastedBackup)}>
          📋 {t('importPasted')}
        </button>
        <button className="btn danger-text" onClick={deleteAllData}>
          {t('deleteAllData')}
        </button>
      </div>
    </div>
  )
}
