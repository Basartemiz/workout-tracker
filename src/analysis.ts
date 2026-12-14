import { daysBetween, db, localDate, today, type Program, type Session, type SetLog } from './db'
import { bestSet, estimated1RM } from './progression'
import type { T } from './settings'
import { signed } from './i18n'
import { sameExercise } from './training'
import { calorieChange, weeklyChange, withTrend } from './weight'

export type WeeklyStats = Awaited<ReturnType<typeof weeklyStats>>

const doneSets = (sessions: Session[]) => sessions.flatMap((s) => s.exercises.flatMap((e) => e.sets.filter((set) => set.done)))
const volume = (sets: SetLog[]) => Math.round(sets.reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0))

/** Best estimated 1RM of an exercise in a session (0 if it was not done). */
function best1RM(session: Session | undefined, name: string): number {
  const set = bestSet(session?.exercises.find((e) => sameExercise(e.name, name))?.sets ?? [])
  return set ? estimated1RM(set) : 0
}

/** Numbers for "How is it going?": the last 7 days compared with the 7 days before. */
export async function weeklyStats() {
  const sessions = await db.sessions
    .orderBy('date')
    .reverse()
    .filter((s) => s.finished)
    .toArray() // newest first
  const daysAgo = (s: Session) => daysBetween(localDate(s.date), today())
  const thisWeek = sessions.filter((s) => daysAgo(s) < 7)
  const lastWeek = sessions.filter((s) => daysAgo(s) >= 7 && daysAgo(s) < 14)

  // For every exercise trained this week: compare its best set with the last time before this week.
  const stronger: string[] = []
  const weaker: string[] = []
  for (const name of new Set(thisWeek.flatMap((s) => s.exercises.map((e) => e.name)))) {
    const now = Math.max(...thisWeek.map((s) => best1RM(s, name)))
    const before = best1RM(
      sessions.find((s) => daysAgo(s) >= 7 && s.exercises.some((e) => sameExercise(e.name, name))),
      name,
    )
    // A change of less than 1% counts as "the same".
    if (before > 0 && now > before * 1.01) stronger.push(name)
    if (before > 0 && now < before * 0.99) weaker.push(name)
  }

  const weights = withTrend(await db.weights.toArray())
  const nutrition = await db.nutrition.get(1)
  return {
    workouts: thisWeek.length,
    workoutsLastWeek: lastWeek.length,
    sets: doneSets(thisWeek).length,
    setsLastWeek: doneSets(lastWeek).length,
    volumeKg: volume(doneSets(thisWeek)),
    volumeKgLastWeek: volume(doneSets(lastWeek)),
    stronger,
    weaker,
    trendKg: weights.at(-1)?.trend ?? null,
    weeklyKgChange: weeklyChange(weights),
    weighInsThisWeek: weights.filter((w) => daysBetween(w.date, today()) < 7).length,
    goal: nutrition?.goal ?? null,
    calories: nutrition?.calories ?? null,
  }
}

/** Simple rule-based advice, shown without an AI key (and next to the AI's advice). */
export function ruleBasedTips(stats: WeeklyStats, t: T): string[] {
  const tips: string[] = []
  if (stats.workouts === 0) tips.push(t('tip_noWorkouts'))
  if (stats.volumeKgLastWeek > 0 && stats.volumeKg < stats.volumeKgLastWeek * 0.9) tips.push(t('tip_volumeDown'))
  if (stats.stronger.length > 0) tips.push(t('tip_stronger', { list: stats.stronger.join(', ') }))
  if (stats.weaker.length >= 2) tips.push(t('tip_weaker', { list: stats.weaker.join(', ') }))
  if (stats.weighInsThisWeek < 3) tips.push(t('tip_weighMore'))
  if (stats.goal && stats.weeklyKgChange != null) {
    const change = calorieChange(stats.goal, stats.weeklyKgChange)
    tips.push(change === 0 ? t('tip_weightOnTrack') : t('tip_weightOffTrack', { change: signed(change, 0) }))
  }
  return tips.length > 0 ? tips : [t('tip_keepGoing')]
}

/** For each exercise in a program: its best set in the first and in the last session. */
export async function programProgress(program: Program) {
  const sessions = (await db.sessions.where({ programId: program.id }).sortBy('date')).filter((s) => s.finished)
  const names = [...new Set(program.days.flatMap((day) => day.exercises.map((e) => e.name)))]
  return names.map((name) => {
    const bests = sessions.map((s) => bestSet(s.exercises.find((e) => sameExercise(e.name, name))?.sets ?? [])).filter((set) => set != null)
    return { name, first: bests[0], last: bests.at(-1) }
  })
}
