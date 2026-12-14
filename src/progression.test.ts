import { describe, expect, it } from 'vitest'
import { setsForWeek, suggestNext, targetRir } from './progression'

const exercise = { name: 'Bench Press', startSets: 2, maxSets: 5, repMin: 8, repMax: 12 }
const set = (weight: number, reps: number) => ({ weight, reps, rir: null, done: true })

describe('setsForWeek', () => {
  it('ramps volume from start sets to max sets', () => {
    expect([1, 2, 3, 4, 5].map((week) => setsForWeek(exercise, week, 5))).toEqual([2, 3, 4, 4, 5])
  })
})

describe('targetRir', () => {
  it('goes from 3 RIR to 0 RIR', () => {
    expect([1, 2, 3, 4].map((week) => targetRir(week, 4))).toEqual([3, 2, 1, 0])
  })
})

describe('suggestNext', () => {
  it('starts at the bottom of the range when there is no history', () => {
    expect(suggestNext([], 8, 12)).toEqual({ weight: null, reps: 8, reason: 'first' })
  })
  it('adds weight when every set reached the top of the range', () => {
    expect(suggestNext([set(60, 12), set(60, 12)], 8, 12)).toEqual({ weight: 62.5, reps: 8, reason: 'increase' })
  })
  it('adds a rep while inside the range', () => {
    expect(suggestNext([set(60, 10), set(60, 9)], 8, 12)).toEqual({ weight: 60, reps: 10, reason: 'addRep' })
  })
  it('repeats the weight when below the range', () => {
    expect(suggestNext([set(60, 7), set(60, 6)], 8, 12)).toEqual({ weight: 60, reps: 8, reason: 'repeat' })
  })
  it('uses small jumps for light weights', () => {
    expect(suggestNext([set(10, 15)], 10, 15).weight).toBe(11)
  })
})
