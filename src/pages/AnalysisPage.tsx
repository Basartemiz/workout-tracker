import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { hasAiKey } from '../ai'
import { ruleBasedTips, weeklyStats } from '../analysis'
import { aiWeeklyAnalysis } from '../coach'
import { Stat } from '../components/Stat'
import { signed } from '../i18n'
import { useT } from '../settings'

const LAST_ANALYSIS_KEY = 'lastAiAnalysis' // the latest AI text is kept so it is still there next time

/** "How is it going?": this week's training and body-weight numbers, simple tips, and an optional AI check-in. */
export default function AnalysisPage() {
  const t = useT()
  const stats = useLiveQuery(() => weeklyStats())
  const [aiText, setAiText] = useState(() => localStorage.getItem(LAST_ANALYSIS_KEY) ?? '')
  const [message, setMessage] = useState('')

  if (!stats) return null

  const analyze = async () => {
    setMessage(t('aiThinking'))
    try {
      const text = await aiWeeklyAnalysis(stats)
      localStorage.setItem(LAST_ANALYSIS_KEY, text)
      setAiText(text)
      setMessage('')
    } catch (error) {
      setMessage(`${t('aiFailed')} ${error}`)
    }
  }

  return (
    <div className="page">
      <h1>{t('howIsItGoing')}</h1>
      <p className="muted small">{t('last7Days')}</p>

      <h2>{t('tabTraining')}</h2>
      <div className="stats">
        <Stat label={t('workoutsVs', { n: stats.workoutsLastWeek })} value={String(stats.workouts)} />
        <Stat label={t('setsVs', { n: stats.setsLastWeek })} value={String(stats.sets)} />
        <Stat label={t('volumeVs', { n: stats.volumeKgLastWeek })} value={`${stats.volumeKg} kg`} />
      </div>

      <h2>{t('tabWeight')}</h2>
      <div className="stats">
        <Stat label={t('trendWeight')} value={stats.trendKg != null ? `${stats.trendKg} kg` : '–'} />
        <Stat label={t('perWeek')} value={stats.weeklyKgChange != null ? `${signed(stats.weeklyKgChange, 2)} kg` : '–'} />
        <Stat label={stats.goal ? t(`goal_${stats.goal}`) : t('goal')} value={stats.calories ? `${stats.calories} kcal` : '–'} />
      </div>

      <div className="card">
        <h2>💡 {t('tips')}</h2>
        <ul>
          {ruleBasedTips(stats, t).map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h2>🤖 {t('aiAnalysis')}</h2>
        {hasAiKey() ? (
          <button className="btn primary big" onClick={analyze}>
            {t('analyzeWithAi')}
          </button>
        ) : (
          <p className="muted small">{t('noAiKeyHint')}</p>
        )}
        {message && <p className="muted small">{message}</p>}
        {aiText && <p className="ai-text">{aiText}</p>}
      </div>
    </div>
  )
}
