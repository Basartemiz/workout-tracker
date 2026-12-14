import { describe, expect, it } from 'vitest'
import type { Program, Session } from './db'
import { nextWorkout } from './training'

const day = { name: 'Day', exercises: [] }
const program: Program = { name: 'Test', weeks: 2, days: [day, day, day], status: 'active', createdAt: '' }
const finished = (week: number, dayIndex: number): Session => ({ programId: 1, week, dayIndex, date: '', finished: true, exercises: [] })

// Weeks count from 1 and dayIndex from 0: finished(1, 0) is week 1, day 1.
describe('nextWorkout', () => {
  it('starts with week 1, day 1', () => {
    expect(nextWorkout(program, [])).toEqual({ week: 1, dayIndex: 0 })
  })

  it('continues after the last finished workout and leaves skipped days behind', () => {
    expect(nextWorkout(program, [finished(1, 0), finished(1, 1)])).toEqual({ week: 1, dayIndex: 2 })
    expect(nextWorkout(program, [finished(1, 0), finished(2, 0)])).toEqual({ week: 2, dayIndex: 1 })
  })

  it('ignores workouts that were opened but not finished', () => {
    expect(nextWorkout(program, [finished(1, 0), { ...finished(1, 1), finished: false }])).toEqual({ week: 1, dayIndex: 1 })
  })

  it('returns null after the last workout of the program', () => {
    expect(nextWorkout(program, [finished(2, 2)])).toBeNull()
  })
})
