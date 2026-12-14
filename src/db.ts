import Dexie, { type EntityTable } from 'dexie'

// All app data lives in the browser's IndexedDB (via Dexie). Nothing is sent to a server.

export type Exercise = {
  name: string
  startSets: number // sets per session in week 1
  maxSets: number // sets per session in the last week (volume grows week by week)
  repMin: number
  repMax: number
}

export type TrainingDay = { name: string; exercises: Exercise[] }

export type Program = {
  id?: number
  name: string
  weeks: number
  days: TrainingDay[]
  status: 'draft' | 'active' | 'done'
  createdAt: string // kept for the record (shown in backups)
  review?: string // what the user asked to change for the next program, kept for the record
}

export type SetLog = { weight: number | null; reps: number | null; rir: number | null; done: boolean }

export type ExerciseLog = {
  name: string
  repMin: number
  repMax: number
  targetWeight: number | null
  targetReps: number
  note: string // why this target was suggested; stored already translated, so it stays in the language of that day
  previous: SetLog[] // the sets from the last time this exercise was done
  sets: SetLog[]
}

export type Session = {
  id?: number
  programId: number
  week: number // 1-based
  dayIndex: number // index into program.days
  date: string // ISO timestamp of when the workout was first opened; used as the workout's date
  finished: boolean
  exercises: ExerciseLog[]
}

export type WeightEntry = { date: string; kg: number } // date is YYYY-MM-DD, one entry per day

export type Goal = 'cut' | 'maintain' | 'bulk'

export type CalorieCheck = { date: string; weeklyKg: number; from: number; to: number }

export type Nutrition = {
  id: 1 // there is only one row
  goal: Goal
  calories: number
  lastCheck: string // YYYY-MM-DD of the last weekly calorie check
  checks: CalorieCheck[]
}

class AppDB extends Dexie {
  programs!: EntityTable<Program, 'id'>
  sessions!: EntityTable<Session, 'id'>
  weights!: EntityTable<WeightEntry, 'date'>
  nutrition!: EntityTable<Nutrition, 'id'>

  constructor() {
    super('workout-tracker')
    this.version(1).stores({
      programs: '++id, status',
      sessions: '++id, programId, date',
      weights: 'date',
      nutrition: 'id',
    })
  }
}

export const db = new AppDB()

/** A timestamp's local calendar date as YYYY-MM-DD (the "sv" locale happens to use exactly that format). */
export const localDate = (timestamp: string | number = Date.now()) => new Date(timestamp).toLocaleDateString('sv')

export const today = () => localDate()

export function daysBetween(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000)
}
