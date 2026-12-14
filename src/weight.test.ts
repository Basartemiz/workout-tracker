import { describe, expect, it } from 'vitest'
import { calorieChange, weeklyChange, withTrend } from './weight'

describe('withTrend', () => {
  it('averages the weigh-ins of the last 7 days', () => {
    const points = withTrend([
      { date: '2026-01-01', kg: 80 },
      { date: '2026-01-02', kg: 82 },
      { date: '2026-01-09', kg: 78 },
    ])
    expect(points.map((p) => p.trend)).toEqual([80, 81, 78]) // Jan 1 is outside Jan 9's window
  })
})

describe('weeklyChange', () => {
  it('is the trend change per week', () => {
    const entries = Array.from({ length: 15 }, (_, day) => ({ date: `2026-01-${String(day + 1).padStart(2, '0')}`, kg: 80 - day * 0.1 }))
    expect(weeklyChange(withTrend(entries))).toBeCloseTo(-0.7, 1)
  })
  it('needs at least a week of data', () => {
    expect(
      weeklyChange(
        withTrend([
          { date: '2026-01-01', kg: 80 },
          { date: '2026-01-05', kg: 79 },
        ]),
      ),
    ).toBeNull()
  })
})

describe('calorieChange', () => {
  it('cut: lowers calories when not losing, raises them when losing too fast', () => {
    expect(calorieChange('cut', 0)).toBe(-150)
    expect(calorieChange('cut', -0.5)).toBe(0)
    expect(calorieChange('cut', -1.3)).toBe(150)
  })
  it('bulk: raises calories when not gaining, lowers them when gaining too fast', () => {
    expect(calorieChange('bulk', 0)).toBe(150)
    expect(calorieChange('bulk', 0.25)).toBe(0)
    expect(calorieChange('bulk', 0.8)).toBe(-150)
  })
  it('maintain: corrects drift in either direction', () => {
    expect(calorieChange('maintain', 0.4)).toBe(-150)
    expect(calorieChange('maintain', -0.4)).toBe(150)
    expect(calorieChange('maintain', 0.1)).toBe(0)
  })
})
