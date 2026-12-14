import { useLiveQuery } from 'dexie-react-hooks'
import { produce } from 'immer'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { NumberInput } from '../components/NumberInput'
import { db, type Exercise, type Program } from '../db'
import { useT } from '../settings'
import { exampleProgram, startProgram } from '../training'

const newExercise = (): Exercise => ({ name: '', startSets: 2, maxSets: 4, repMin: 8, repMax: 12 })

/** Create a new program (/program/new) or edit an existing one (/program/12). */
export default function ProgramEditor() {
  const { id } = useParams()
  const t = useT()
  const navigate = useNavigate()
  // An editable local copy; it is only written to the database on Save.
  const [program, setProgram] = useState<Program | undefined>(() =>
    id === 'new'
      ? {
          name: '',
          weeks: 5,
          status: 'draft',
          createdAt: new Date().toISOString(),
          days: [{ name: t('dayN', { n: 1 }), exercises: [newExercise()] }],
        }
      : undefined,
  )
  const exerciseNames = useLiveQuery(async () => {
    const programs = [...(await db.programs.toArray()), exampleProgram()]
    return [...new Set(programs.flatMap((p) => p.days.flatMap((day) => day.exercises.map((e) => e.name))))]
  })

  useEffect(() => {
    if (id !== 'new') db.programs.get(Number(id)).then(setProgram)
  }, [id])

  if (!program) return null

  const edit = (recipe: (draft: Program) => void) => setProgram(produce(program, recipe))

  const save = async (andStart: boolean) => {
    const cleaned = produce(program, (draft) => {
      for (const day of draft.days) {
        day.exercises = day.exercises.filter((e) => e.name.trim() !== '')
        for (const e of day.exercises) {
          e.startSets = Math.max(1, e.startSets)
          e.maxSets = Math.max(e.startSets, e.maxSets)
          e.repMin = Math.max(1, e.repMin)
          e.repMax = Math.max(e.repMin, e.repMax)
        }
      }
      draft.days = draft.days.filter((day) => day.exercises.length > 0)
    })
    if (cleaned.name.trim() === '' || cleaned.days.length === 0) {
      alert(t('programInvalid'))
      return
    }
    const savedId = await db.programs.put(cleaned)
    if (andStart) await startProgram(savedId!)
    navigate('/')
  }

  return (
    <div className="page">
      <h1>{id === 'new' ? t('newProgram') : t('editProgram')}</h1>
      {id === 'new' && (
        <button className="btn" onClick={() => setProgram(exampleProgram())}>
          📋 {t('loadExample')}
        </button>
      )}

      <label className="field">
        {t('programName')}
        <input
          value={program.name}
          onChange={(e) =>
            edit((p) => {
              p.name = e.target.value
            })
          }
        />
      </label>

      <div className="field">
        {t('programWeeks')}
        <div className="row">
          <button
            className="btn small"
            onClick={() =>
              edit((p) => {
                p.weeks = Math.max(2, p.weeks - 1)
              })
            }
          >
            −
          </button>
          <strong className="stepper-value">{t('weeksCount', { n: program.weeks })}</strong>
          <button
            className="btn small"
            onClick={() =>
              edit((p) => {
                p.weeks = Math.min(8, p.weeks + 1)
              })
            }
          >
            +
          </button>
        </div>
      </div>
      <p className="muted small">{t('volumeExplained')}</p>

      <datalist id="exercise-names">
        {exerciseNames?.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {program.days.map((day, d) => (
        <div className="card" key={d}>
          <div className="row">
            <input
              className="grow day-name"
              value={day.name}
              placeholder={t('dayName')}
              onChange={(e) =>
                edit((p) => {
                  p.days[d].name = e.target.value
                })
              }
            />
            <button
              className="btn small"
              onClick={() =>
                edit((p) => {
                  p.days.splice(d, 1)
                })
              }
            >
              🗑
            </button>
          </div>

          {day.exercises.map((exercise, i) => {
            // Returns the onChange handler for one number field. An empty field is ignored (the old number stays).
            const setNumber = (key: 'startSets' | 'maxSets' | 'repMin' | 'repMax') => (value: number | null) => {
              if (value == null) return
              edit((p) => {
                p.days[d].exercises[i][key] = Math.round(value)
              })
            }
            return (
              <div className="exercise-edit" key={i}>
                <div className="row">
                  <input
                    className="grow"
                    list="exercise-names"
                    placeholder={t('exerciseName')}
                    value={exercise.name}
                    onChange={(e) =>
                      edit((p) => {
                        p.days[d].exercises[i].name = e.target.value
                      })
                    }
                  />
                  <button
                    className="btn small"
                    onClick={() =>
                      edit((p) => {
                        p.days[d].exercises.splice(i, 1)
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
                <div className="row small">
                  {t('sets')}
                  <NumberInput className="tiny" inputMode="numeric" value={exercise.startSets} onChange={setNumber('startSets')} />→
                  <NumberInput className="tiny" inputMode="numeric" value={exercise.maxSets} onChange={setNumber('maxSets')} />
                  <span className="grow" />
                  {t('reps')}
                  <NumberInput className="tiny" inputMode="numeric" value={exercise.repMin} onChange={setNumber('repMin')} />–
                  <NumberInput className="tiny" inputMode="numeric" value={exercise.repMax} onChange={setNumber('repMax')} />
                </div>
              </div>
            )
          })}

          <button
            className="btn small"
            onClick={() =>
              edit((p) => {
                p.days[d].exercises.push(newExercise())
              })
            }
          >
            + {t('addExercise')}
          </button>
        </div>
      ))}

      <button
        className="btn"
        onClick={() =>
          edit((p) => {
            p.days.push({ name: t('dayN', { n: p.days.length + 1 }), exercises: [newExercise()] })
          })
        }
      >
        + {t('addDay')}
      </button>

      <div className="row sticky-actions">
        <button className="btn grow" onClick={() => save(false)}>
          {t('save')}
        </button>
        {program.status !== 'active' && (
          <button className="btn primary grow" onClick={() => save(true)}>
            {t('saveAndStart')}
          </button>
        )}
      </div>
    </div>
  )
}
