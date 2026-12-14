import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { hasAiKey } from '../ai'
import { programProgress } from '../analysis'
import { aiNextProgram, copyProgram } from '../coach'
import { VoiceInput } from '../components/VoiceInput'
import { db, type Program } from '../db'
import { formatSet } from '../progression'
import { useT } from '../settings'

/** End of a program: see the progress, say what to change, and let the AI build the next program. */
export default function ReviewPage() {
  const { id } = useParams()
  const t = useT()
  const navigate = useNavigate()
  const program = useLiveQuery(() => db.programs.get(Number(id)), [id])
  const progress = useLiveQuery(async () => program && programProgress(program), [program])
  const [feedback, setFeedback] = useState('')
  const [next, setNext] = useState<{ program: Program; summary: string }>()
  const [message, setMessage] = useState('')

  if (!program || !progress) return null

  const generate = async () => {
    setNext(undefined)
    if (!hasAiKey()) return setNext({ program: copyProgram(program), summary: t('noAiCopied') })
    setMessage(t('aiThinking'))
    try {
      const progressText = progress.map((p) => ({
        exercise: p.name,
        firstBestSet: p.first && formatSet(p.first),
        lastBestSet: p.last && formatSet(p.last),
      }))
      setNext(await aiNextProgram(program, progressText, feedback))
      setMessage('')
    } catch (error) {
      setMessage(`${t('aiFailed')} ${error}`)
    }
  }

  const finish = async (nextProgram?: Program) => {
    await db.programs.update(program.id!, { status: 'done', review: feedback })
    if (!nextProgram) return navigate('/')
    navigate(`/program/${await db.programs.add(nextProgram)}`) // open the editor for a final check, then start
  }

  return (
    <div className="page">
      <h1>🏁 {t('reviewTitle')}</h1>
      <div className="card">
        <h2>{program.name}</h2>
        {progress.map((p) => (
          <div className="row small" key={p.name}>
            <span className="grow">{p.name}</span>
            <span className="muted">{p.first ? `${formatSet(p.first)} → ${formatSet(p.last!)}` : '–'}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>{t('whatToChange')}</h2>
        <p className="muted small">{t('whatToChangeHint')}</p>
        <VoiceInput onText={(text) => setFeedback((current) => `${current} ${text}`.trim())} />
        <textarea rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder={t('feedbackPlaceholder')} />
        <button className="btn primary big" onClick={generate}>
          ✨ {t('generateNext')}
        </button>
        {!hasAiKey() && <p className="muted small">{t('noAiCopiedHint')}</p>}
        {message && <p className="muted small">{message}</p>}
      </div>

      {next && (
        <div className="card">
          <h2>{next.program.name}</h2>
          <p>{next.summary}</p>
          <p className="muted small">{t('weeksCount', { n: next.program.weeks })}</p>
          {next.program.days.map((day, d) => (
            <div key={d}>
              <strong>{day.name}</strong>
              {day.exercises.map((e, i) => (
                <div className="small muted" key={i}>
                  {e.name} · {e.startSets}→{e.maxSets} {t('sets')} · {e.repMin}–{e.repMax} {t('reps')}
                </div>
              ))}
            </div>
          ))}
          <div className="row">
            <button className="btn grow" onClick={generate}>
              ↻ {t('tryAgain')}
            </button>
            <button className="btn primary grow" onClick={() => finish(next.program)}>
              ✓ {t('acceptProgram')}
            </button>
          </div>
        </div>
      )}

      <button className="btn" onClick={() => finish()}>
        {t('justFinish')}
      </button>
    </div>
  )
}
