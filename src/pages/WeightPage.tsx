import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { NumberInput } from '../components/NumberInput'
import { Stat } from '../components/Stat'
import { signed } from '../i18n'
import { db, today, type Goal, type Nutrition } from '../db'
import { useT } from '../settings'
import { GOAL_OFFSET, runWeeklyCalorieCheck, startingCalories, weeklyChange, withTrend, type TrendPoint } from '../weight'

export default function WeightPage() {
  const t = useT()
  const entries = useLiveQuery(() => db.weights.toArray())
  const nutrition = useLiveQuery(() => db.nutrition.get(1))
  const [kg, setKg] = useState<number | null>(null)
  const [date, setDate] = useState(today())

  // The weekly calorie check runs when this page opens and after every new weigh-in.
  useEffect(() => {
    runWeeklyCalorieCheck()
  }, [entries?.length])

  if (!entries) return null
  const points = withTrend(entries)
  const latest = points.at(-1)
  const perWeek = weeklyChange(points)

  function save() {
    if (!kg) return
    db.weights.put({ date, kg })
    setKg(null)
  }

  return (
    <div className="page">
      <h1>{t('tabWeight')}</h1>
      <div className="card">
        <div className="row">
          <NumberInput className="grow big-input" value={kg} placeholder={latest ? String(latest.kg) : 'kg'} onChange={setKg} />
          <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </div>
        <button className="btn primary big" disabled={!kg} onClick={save}>
          {t('saveWeight')}
        </button>
      </div>

      <div className="stats">
        <Stat label={t('trendWeight')} value={latest ? `${latest.trend} kg` : '–'} />
        <Stat label={t('perWeek')} value={perWeek != null ? `${signed(perWeek, 2)} kg` : '–'} />
        <Stat label={t('sinceStart')} value={latest ? `${signed(latest.trend - points[0].trend)} kg` : '–'} />
      </div>
      <p className="muted small">{t('trendExplained')}</p>

      {points.length > 1 && <WeightChart points={points.slice(-90)} />}

      <GoalCard nutrition={nutrition} trendKg={latest?.trend} />

      {points.length > 0 && <h2>{t('entries')}</h2>}
      {points
        .slice(-30)
        .reverse()
        .map((point) => (
          <div className="row list-row" key={point.date}>
            <span className="grow">{point.date}</span>
            <strong>{point.kg} kg</strong>
            <span className="muted small">
              {t('trend')} {point.trend}
            </span>
            <button className="btn small" onClick={() => db.weights.delete(point.date)}>
              🗑
            </button>
          </div>
        ))}
    </div>
  )
}

function WeightChart({ points }: { points: TrendPoint[] }) {
  const t = useT()
  return (
    <div className="card chart">
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke="#6b728033" />
          <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(5)} tick={{ fontSize: 12, fill: 'currentColor' }} />
          <YAxis
            domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
            allowDecimals={false}
            tick={{ fontSize: 12, fill: 'currentColor' }}
          />
          <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8 }} />
          <Legend formatter={(name: string) => <span style={{ color: 'var(--text)' }}>{name}</span>} />
          <Scatter name={t('daily')} dataKey="kg" fill="#6b7280" isAnimationActive={false} />
          <Line name={t('trend')} dataKey="trend" stroke="#16a34a" strokeWidth={2} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Goal (cut / maintain / bulk), daily calorie target and the history of weekly calorie checks. */
function GoalCard({ nutrition, trendKg }: { nutrition?: Nutrition; trendKg?: number }) {
  const t = useT()

  // Any manual change restarts the weekly clock, so the next automatic check is 7 days later.
  const save = (goal: Goal, calories: number) => db.nutrition.put({ id: 1, checks: [], ...nutrition, goal, calories, lastCheck: today() })

  function chooseGoal(goal: Goal) {
    if (nutrition) {
      const maintenance = nutrition.calories - GOAL_OFFSET[nutrition.goal]
      save(goal, maintenance + GOAL_OFFSET[goal])
    } else {
      save(goal, startingCalories(goal, trendKg ?? 75)) // assume 75 kg until the first weigh-in
    }
  }

  return (
    <div className="card">
      <h2>{t('goal')}</h2>
      <div className="segmented">
        {(['cut', 'maintain', 'bulk'] as const).map((goal) => (
          <button key={goal} className={nutrition?.goal === goal ? 'active' : ''} onClick={() => chooseGoal(goal)}>
            {t(`goal_${goal}`)}
          </button>
        ))}
      </div>

      {nutrition && (
        <>
          <label className="field">
            {t('dailyCalories')}
            <NumberInput
              inputMode="numeric"
              value={nutrition.calories}
              onChange={(calories) => {
                if (calories) save(nutrition.goal, calories)
              }}
            />
          </label>
          <p className="muted small">{t(`goalRule_${nutrition.goal}`)}</p>
          {nutrition.checks
            .slice(-6)
            .reverse()
            .map((check) => (
              <div className="row small list-row" key={check.date}>
                <span className="grow">{check.date}</span>
                <span>{t('perWeekValue', { kg: signed(check.weeklyKg, 2) })}</span>
                <strong>{check.from === check.to ? t('keptCalories', { kcal: check.to }) : `${check.from} → ${check.to} kcal`}</strong>
              </div>
            ))}
        </>
      )}
    </div>
  )
}
