import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { db, type Program } from '../db'
import { targetRir } from '../progression'
import { useT } from '../settings'
import { findOrCreateSession, nextWorkout, startProgram } from '../training'

export default function TrainingPage() {
  const t = useT()
  const programs = useLiveQuery(() => db.programs.reverse().toArray())
  const active = programs?.find((program) => program.status === 'active')
  const others = programs?.filter((program) => program !== active) ?? []

  function deleteProgram(program: Program) {
    if (confirm(t('confirmDelete'))) db.programs.delete(program.id!)
  }

  async function start(program: Program) {
    if (active && !confirm(t('confirmReplaceActive', { name: active.name }))) return
    await startProgram(program.id!)
  }

  return (
    <div className="page">
      <h1>{t('tabTraining')}</h1>
      {active ? <ActiveProgram program={active} /> : <p className="muted">{t('noActiveProgram')}</p>}

      <Link className="btn" to="/program/new">
        + {t('newProgram')}
      </Link>

      {others.length > 0 && <h2>{t('programs')}</h2>}
      {others.map((program) => (
        <div className="card row" key={program.id}>
          <div className="grow">
            <strong>{program.name}</strong>
            <div className="muted small">
              {t(`status_${program.status}`)} · {t('weeksCount', { n: program.weeks })} · {t('daysCount', { n: program.days.length })}
            </div>
          </div>
          {program.status === 'draft' && (
            <button className="btn small primary" onClick={() => start(program)}>
              {t('start')}
            </button>
          )}
          <Link className="btn small" to={`/program/${program.id}`}>
            {t('edit')}
          </Link>
          <button className="btn small" onClick={() => deleteProgram(program)}>
            🗑
          </button>
        </div>
      ))}
    </div>
  )
}

/** The running program: a week × day grid and a big button for the next workout. */
function ActiveProgram({ program }: { program: Program }) {
  const t = useT()
  const navigate = useNavigate()
  const sessions = useLiveQuery(() => db.sessions.where({ programId: program.id }).toArray(), [program.id]) ?? []
  const next = nextWorkout(program, sessions)

  async function open(week: number, dayIndex: number) {
    navigate(`/session/${await findOrCreateSession(program, week, dayIndex, t)}`)
  }

  const weeks = Array.from({ length: program.weeks }, (_, i) => i + 1)

  return (
    <div className="card">
      <div className="row">
        <h2 className="grow">{program.name}</h2>
        <Link className="btn small" to={`/program/${program.id}`}>
          {t('edit')}
        </Link>
      </div>

      {next ? (
        <button className="btn primary big" onClick={() => open(next.week, next.dayIndex)}>
          ▶ {t('weekDay', { week: next.week, weeks: program.weeks, day: program.days[next.dayIndex].name })}
          <div className="small">{t('targetRir', { rir: targetRir(next.week, program.weeks) })}</div>
        </button>
      ) : (
        <p>🎉 {t('programComplete')}</p>
      )}

      <table className="grid">
        <thead>
          <tr>
            <th />
            {program.days.map((day, dayIndex) => (
              <th key={dayIndex}>{day.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week}>
              <th>{t('weekShort', { n: week })}</th>
              {program.days.map((_, dayIndex) => {
                const session = sessions.find((s) => s.week === week && s.dayIndex === dayIndex)
                return (
                  <td key={dayIndex}>
                    <button
                      className={session?.finished ? 'cell done' : session ? 'cell started' : 'cell'}
                      onClick={() => open(week, dayIndex)}
                    >
                      {session?.finished ? '✓' : session ? '•' : ''}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <Link className="btn" to={`/review/${program.id}`}>
        🏁 {t('finishProgram')}
      </Link>
    </div>
  )
}
