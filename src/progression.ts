import type { Exercise, SetLog } from './db'

// Deterministic progressive overload. Used when no AI key is set, and as the AI's starting point.

/** Sets per session in a given week: a straight line from startSets (week 1) to maxSets (last week). */
export function setsForWeek(exercise: Exercise, week: number, weeks: number): number {
  if (weeks <= 1) return exercise.startSets
  const progress = (week - 1) / (weeks - 1) // 0 in week 1, 1 in the last week
  return Math.round(exercise.startSets + (exercise.maxSets - exercise.startSets) * progress)
}

/** Week-by-week sets of an exercise, e.g. "2 → 3 → 3 → 4". */
export const setsPlan = (exercise: Exercise, weeks: number) =>
  Array.from({ length: weeks }, (_, i) => setsForWeek(exercise, i + 1, weeks)).join(' → ')

/** Target reps in reserve: 3 in week 1, going down to 0 (close to failure) in the last week. */
export function targetRir(week: number, weeks: number): number {
  if (weeks <= 1) return 2
  return Math.round(3 - (3 * (week - 1)) / (weeks - 1))
}

export type Suggestion = {
  weight: number | null
  reps: number
  reason: 'first' | 'increase' | 'addRep' | 'repeat' // explains the suggestion (an i18n key suffix)
}

/**
 * "Double progression": first add reps until every set reaches the top of the rep range,
 * then add weight and go back to the bottom of the range.
 */
export function suggestNext(previous: SetLog[], repMin: number, repMax: number): Suggestion {
  const done = previous.filter((set) => set.done && set.weight != null && set.reps != null)
  if (done.length === 0) return { weight: null, reps: repMin, reason: 'first' }

  const weight = Math.max(...done.map((set) => set.weight!))
  const fewestReps = Math.min(...done.filter((set) => set.weight === weight).map((set) => set.reps!))

  const jump = weight < 20 ? 1 : 2.5 // small jumps for light dumbbells and cables
  if (fewestReps >= repMax) return { weight: weight + jump, reps: repMin, reason: 'increase' }
  if (fewestReps >= repMin) return { weight, reps: fewestReps + 1, reason: 'addRep' }
  return { weight, reps: repMin, reason: 'repeat' }
}

/** Estimated one-rep max (Epley formula), used to compare strength over time. */
export function estimated1RM(set: SetLog): number {
  return (set.weight ?? 0) * (1 + (set.reps ?? 0) / 30)
}

/** The set with the highest estimated 1RM, or undefined if no set was done. */
export function bestSet(sets: SetLog[]): SetLog | undefined {
  return sets.filter((set) => set.done).sort((a, b) => estimated1RM(b) - estimated1RM(a))[0]
}

export const formatSet = (set: SetLog) => `${set.weight ?? 0}×${set.reps ?? 0}`
