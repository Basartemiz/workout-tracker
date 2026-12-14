import { db, localDate, type Program, type Session, type SetLog } from './db'
import { setsForWeek, suggestNext } from './progression'
import type { T } from './settings'

/** Exercise names match regardless of upper/lower case and extra spaces. */
export const sameExercise = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The most recent performances of an exercise (newest first), from any program. */
export async function exerciseHistory(exerciseName: string, limit: number, excludeSessionId?: number) {
  const sessions = await db.sessions.orderBy('date').reverse().toArray()
  const result: { date: string; sets: SetLog[] }[] = []
  for (const session of sessions) {
    if (session.id === excludeSessionId) continue
    const exercise = session.exercises.find((e) => sameExercise(e.name, exerciseName))
    const doneSets = exercise?.sets.filter((set) => set.done) ?? []
    if (doneSets.length > 0) result.push({ date: localDate(session.date), sets: doneSets })
    if (result.length === limit) break
  }
  return result
}

/** Returns the id of the session for (week, day), creating it with progressive-overload targets if it does not exist yet. */
export async function findOrCreateSession(program: Program, week: number, dayIndex: number, t: T): Promise<number> {
  const existing = await db.sessions
    .where({ programId: program.id })
    .filter((s) => s.week === week && s.dayIndex === dayIndex)
    .first()
  if (existing) return existing.id!

  const exercises = await Promise.all(
    program.days[dayIndex].exercises.map(async (exercise) => {
      const previous = (await exerciseHistory(exercise.name, 1))[0]?.sets ?? []
      const target = suggestNext(previous, exercise.repMin, exercise.repMax)
      const setCount = setsForWeek(exercise, week, program.weeks)
      return {
        name: exercise.name,
        repMin: exercise.repMin,
        repMax: exercise.repMax,
        targetWeight: target.weight,
        targetReps: target.reps,
        note: t(`reason_${target.reason}`, { reps: target.reps, weight: target.weight ?? '' }),
        previous,
        sets: Array.from({ length: setCount }, () => ({ weight: target.weight, reps: null, rir: null, done: false })),
      }
    }),
  )
  return (await db.sessions.add({ programId: program.id!, week, dayIndex, date: new Date().toISOString(), finished: false, exercises }))!
}

/**
 * The next workout: the one after the furthest finished workout in program order (week by week, day by day),
 * or null when the program's last workout is finished. Days skipped before it stay skipped, so after a missed
 * day the app moves on instead of sending you back. (Weeks count from 1, dayIndex from 0.)
 */
export function nextWorkout(program: Program, sessions: Session[]) {
  // Every workout of the program in order: week 1 day 1, week 1 day 2, ..., week 2 day 1, ...
  const workouts = Array.from({ length: program.weeks * program.days.length }, (_, i) => ({
    week: Math.floor(i / program.days.length) + 1,
    dayIndex: i % program.days.length,
  }))
  const lastFinished = workouts.findLastIndex(({ week, dayIndex }) =>
    sessions.some((s) => s.week === week && s.dayIndex === dayIndex && s.finished),
  )
  return workouts[lastFinished + 1] ?? null // findLastIndex gives -1 when nothing is finished yet: then the first workout
}

/** Makes this program the active one (only one program is active at a time). */
export async function startProgram(id: number) {
  await db.programs.where({ status: 'active' }).modify({ status: 'done' })
  await db.programs.update(id, { status: 'active' })
}

/** A ready-made push/pull/legs program so you can start right away. */
export function exampleProgram(): Program {
  // exercise(name, sets in week 1, sets in the last week, lowest reps, highest reps)
  const exercise = (name: string, startSets: number, maxSets: number, repMin: number, repMax: number) => ({
    name,
    startSets,
    maxSets,
    repMin,
    repMax,
  })
  return {
    name: 'Push / Pull / Legs',
    weeks: 5,
    status: 'draft',
    createdAt: new Date().toISOString(),
    days: [
      {
        name: 'Push',
        exercises: [
          exercise('Bench Press', 3, 5, 6, 10),
          exercise('Overhead Press', 2, 4, 8, 12),
          exercise('Incline Dumbbell Press', 2, 4, 8, 12),
          exercise('Lateral Raise', 2, 5, 12, 20),
          exercise('Triceps Pushdown', 2, 4, 10, 15),
        ],
      },
      {
        name: 'Pull',
        exercises: [
          exercise('Lat Pulldown', 3, 5, 8, 12),
          exercise('Barbell Row', 3, 5, 6, 10),
          exercise('Seated Cable Row', 2, 4, 10, 15),
          exercise('Face Pull', 2, 4, 12, 20),
          exercise('Biceps Curl', 2, 4, 8, 12),
        ],
      },
      {
        name: 'Legs',
        exercises: [
          exercise('Squat', 3, 5, 5, 8),
          exercise('Romanian Deadlift', 2, 4, 8, 12),
          exercise('Leg Press', 2, 4, 10, 15),
          exercise('Leg Curl', 2, 4, 10, 15),
          exercise('Calf Raise', 2, 5, 10, 20),
        ],
      },
    ],
  }
}
