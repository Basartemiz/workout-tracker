import { daysBetween, db, today, type Goal, type WeightEntry } from './db'

export type TrendPoint = WeightEntry & { trend: number }

const round = (value: number, digits: number) => Number(value.toFixed(digits))

/** Adds a smoothed "trend" to each weigh-in: the average of all weigh-ins in the 7 days ending that day. */
export function withTrend(entries: WeightEntry[]): TrendPoint[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  return sorted.map((entry) => {
    const lastWeek = sorted.filter((other) => other.date <= entry.date && daysBetween(other.date, entry.date) < 7)
    const average = lastWeek.reduce((sum, other) => sum + other.kg, 0) / lastWeek.length
    return { ...entry, trend: round(average, 1) }
  })
}

/** How many kg the trend moved per week, measured over the last 7+ days. null if there is not enough data. */
export function weeklyChange(points: TrendPoint[]): number | null {
  const last = points.at(-1)
  if (!last) return null
  const weekBefore = points.findLast((point) => daysBetween(point.date, last.date) >= 7)
  if (!weekBefore) return null
  return round(((last.trend - weekBefore.trend) / daysBetween(weekBefore.date, last.date)) * 7, 2)
}

export const CALORIE_STEP = 150

/** Calories added to maintenance for each goal. */
export const GOAL_OFFSET: Record<Goal, number> = { cut: -500, maintain: 0, bulk: 300 }

/** A rough first calorie target: body weight × 33 kcal (about maintenance) plus the goal's offset, rounded to 50. */
export const startingCalories = (goal: Goal, kg: number) => Math.round((kg * 33 + GOAL_OFFSET[goal]) / 50) * 50

/**
 * The weekly rule, in plain words:
 * - cut: if you lose less than 0.2 kg/week, eat 150 kcal less (more than 1 kg/week is too fast: eat 150 more)
 * - bulk: if you gain less than 0.1 kg/week, eat 150 kcal more (more than 0.5 kg/week is too fast: eat 150 less)
 * - maintain: if you move more than 0.25 kg/week in either direction, correct by 150 kcal
 * Returns the calorie change (0 = keep calories as they are).
 */
export function calorieChange(goal: Goal, weeklyKg: number): number {
  if (goal === 'cut') {
    if (weeklyKg > -0.2) return -CALORIE_STEP // losing too slowly
    if (weeklyKg < -1) return CALORIE_STEP // losing too fast
  }
  if (goal === 'bulk') {
    if (weeklyKg < 0.1) return CALORIE_STEP // gaining too slowly
    if (weeklyKg > 0.5) return -CALORIE_STEP // gaining too fast
  }
  if (goal === 'maintain') {
    if (weeklyKg > 0.25) return -CALORIE_STEP // drifting up
    if (weeklyKg < -0.25) return CALORIE_STEP // drifting down
  }
  return 0
}

/** Runs the calorie check once every 7 days, if there are recent weigh-ins to judge from. */
export async function runWeeklyCalorieCheck() {
  const nutrition = await db.nutrition.get(1)
  if (!nutrition || daysBetween(nutrition.lastCheck, today()) < 7) return

  const points = withTrend(await db.weights.toArray())
  const weeklyKg = weeklyChange(points)
  const lastWeighIn = points.at(-1)
  const weighedInRecently = lastWeighIn && daysBetween(lastWeighIn.date, today()) <= 3 // don't judge from old data
  if (weeklyKg == null || !weighedInRecently) return

  const calories = nutrition.calories + calorieChange(nutrition.goal, weeklyKg)
  const check = { date: today(), weeklyKg, from: nutrition.calories, to: calories }
  await db.nutrition.put({ ...nutrition, calories, lastCheck: today(), checks: [...nutrition.checks, check] })
}
