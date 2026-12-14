import { useLiveQuery } from 'dexie-react-hooks'
import { produce } from 'immer'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { hasAiKey } from '../ai'
import { NumberInput } from '../components/NumberInput'
import { aiSessionTargets } from '../coach'
import { db, type ExerciseLog, type Session } from '../db'
import { formatSet, targetRir } from '../progression'
import { useT } from '../settings'
import { sameExercise } from '../training'

type ChangeExercise = (recipe: (draft: ExerciseLog) => void) => void

/** Logging one workout. Every change is saved to the database immediately. */
export default function SessionPage() {
  const { id } = useParams()
  const t = useT()
  const navigate = useNavigate()
  const [session, setSession] = useState<Session>() // local copy so typing is instant; each change is also saved
  const [aiMessage, setAiMessage] = useState('')
  const program = useLiveQuery(async () => session && db.programs.get(session.programId), [session?.programId])

  useEffect(() => {
    db.sessions.get(Number(id)).then(setSession)
  }, [id])

  if (!session || !program) return null

  /** Applies a change to the session (by default the one on screen), shows it and saves it. */
  const change = (recipe: (draft: Session) => void, base: Session = session) => {
    const next = produce(base, recipe)
    setSession(next)
    db.sessions.put(next)
  }

  const adjustWithAi = async () => {
    setAiMessage(t('aiThinking'))
    try {
      const suggestions = await aiSessionTargets(session, program)
      // Sets may have been logged while the AI was thinking, so apply the suggestions to the latest saved version.
      const latest = (await db.sessions.get(session.id!))!
      change((s) => {
        for (const suggestion of suggestions) {
          const exercise = s.exercises.find((e) => sameExercise(e.name, suggestion.name))
          if (!exercise) continue
          exercise.targetWeight = suggestion.weight
          exercise.targetReps = suggestion.reps
          exercise.note = `🤖 ${suggestion.note}`
          // Add sets up to the AI's count, or drop unfinished sets from the end (sets already done are kept).
          while (exercise.sets.length < suggestion.sets) exercise.sets.push({ weight: null, reps: null, rir: null, done: false })
          while (exercise.sets.length > suggestion.sets && !exercise.sets.at(-1)!.done) exercise.sets.pop()
          for (const set of exercise.sets) if (!set.done) set.weight = suggestion.weight
        }
      }, latest)
      setAiMessage('')
    } catch (error) {
      setAiMessage(`${t('aiFailed')} ${error}`)
    }
  }

  const deleteWorkout = async () => {
    if (!confirm(t('confirmDelete'))) return
    await db.sessions.delete(session.id!)
    navigate('/')
  }

  return (
    <div className="page">
      <h1>{program.days[session.dayIndex]?.name}</h1>
      <p className="muted">
        {t('weekOf', { week: session.week, weeks: program.weeks })} · {t('targetRir', { rir: targetRir(session.week, program.weeks) })}
      </p>

      {hasAiKey() && !session.finished && (
        <button className="btn" onClick={adjustWithAi}>
          🤖 {t('aiAdjust')}
        </button>
      )}
      {aiMessage && <p className="muted small">{aiMessage}</p>}

      {session.exercises.map((exercise, index) => (
        <ExerciseCard key={index} exercise={exercise} change={(recipe) => change((s) => recipe(s.exercises[index]))} />
      ))}

      <button
        className="btn primary big"
        onClick={() => {
          change((s) => {
            s.finished = true
          })
          navigate('/')
        }}
      >
        ✓ {t('finishWorkout')}
      </button>
      <button className="btn danger-text" onClick={deleteWorkout}>
        {t('deleteWorkout')}
      </button>
    </div>
  )
}

function ExerciseCard({ exercise, change }: { exercise: ExerciseLog; change: ChangeExercise }) {
  const t = useT()

  // Ticking a set fills any empty field with the target, so hitting the target is a single tap.
  function toggleDone(index: number) {
    change((e) => {
      const set = e.sets[index]
      set.done = !set.done
      if (set.done) {
        set.weight ??= e.targetWeight
        set.reps ??= e.targetReps
      }
    })
  }

  return (
    <div className="card">
      <div className="row">
        <h2 className="grow">{exercise.name}</h2>
        <button
          className="btn small"
          disabled={exercise.sets.length <= 1}
          onClick={() =>
            change((e) => {
              e.sets.pop()
            })
          }
        >
          −
        </button>
        <span className="small">{t('setsCount', { n: exercise.sets.length })}</span>
        <button
          className="btn small"
          onClick={() =>
            change((e) => {
              e.sets.push({ weight: e.targetWeight, reps: null, rir: null, done: false })
            })
          }
        >
          +
        </button>
      </div>
      <div className="muted small">
        {t('target')}: {exercise.repMin}–{exercise.repMax} {t('reps')} · {exercise.note}
      </div>
      {exercise.previous.length > 0 && (
        <div className="muted small">
          {t('previous')}: {exercise.previous.map(formatSet).join(' · ')}
        </div>
      )}

      <div className="set-row header">
        <span>#</span>
        <span>kg</span>
        <span>{t('reps')}</span>
        <span>RIR</span>
        <span />
      </div>
      {exercise.sets.map((set, i) => (
        <div className={set.done ? 'set-row done' : 'set-row'} key={i}>
          <span>{i + 1}</span>
          <NumberInput
            value={set.weight}
            placeholder={String(exercise.targetWeight ?? 'kg')}
            onChange={(value) =>
              change((e) => {
                e.sets[i].weight = value
              })
            }
          />
          <NumberInput
            inputMode="numeric"
            value={set.reps}
            placeholder={String(exercise.targetReps)}
            onChange={(value) =>
              change((e) => {
                e.sets[i].reps = value
              })
            }
          />
          <NumberInput
            inputMode="numeric"
            value={set.rir}
            placeholder="–"
            onChange={(value) =>
              change((e) => {
                e.sets[i].rir = value
              })
            }
          />
          <button className="check" aria-label={t('setDone')} onClick={() => toggleDone(i)}>
            ✓
          </button>
        </div>
      ))}
    </div>
  )
}
