import { askAi, askAiJson } from './ai'
import type { WeeklyStats } from './analysis'
import type { Program, Session, TrainingDay } from './db'
import { formatSet, targetRir } from './progression'
import { history } from './training'

// All AI prompts live here. Each function throws if the AI call fails; the pages then fall back
// to the deterministic logic (progression.ts, analysis.ts).

/** A whole number of at least 1 (AI replies sometimes contain strings or nonsense). */
const count = (value: unknown, fallback: number) => Math.max(1, Math.round(Number(value)) || fallback)

export type SessionTarget = { name: string; sets: number; weight: number; reps: number; note: string }

/** AI progressive overload: today's sets, weight and reps per exercise, based on recent performances. */
export async function aiSessionTargets(session: Session, program: Program): Promise<SessionTarget[]> {
  const day = program.days[session.dayIndex]
  const exercises = await Promise.all(
    session.exercises.map(async (e) => {
      const planned = day.exercises.find((p) => p.name === e.name)
      return {
        name: e.name,
        repRange: `${e.repMin}-${e.repMax}`,
        setsThisWeekByPlan: e.sets.length,
        setsWeek1: planned?.startSets,
        setsLastWeek: planned?.maxSets,
        simpleSuggestion: { weight: e.targetWeight, reps: e.targetReps },
        recentSessions: (await history(e.name, 3, session.id)).map(
          (h) => `${h.date}: ${h.sets.map((s) => formatSet(s) + (s.rir != null ? ` @${s.rir}RIR` : '')).join(', ')}`,
        ),
      }
    }),
  )
  const reply = await askAiJson<{ exercises: SessionTarget[] }>(
    `You are a strength coach running a hypertrophy mesocycle with progressive overload.
For each exercise choose today's number of sets, working weight (kg) and target reps.
Volume grows gradually over the weeks: from the week-1 sets towards the last-week sets. Do not add sets if performance is dropping.
Increase weight in small steps (1-2.5 kg) only when the top of the rep range was reached at the target RIR.
"note" is one short sentence explaining the choice.
JSON shape: {"exercises":[{"name":string,"sets":number,"weight":number,"reps":number,"note":string}]}`,
    JSON.stringify({ week: session.week, totalWeeks: program.weeks, targetRir: targetRir(session.week, program.weeks), exercises }),
  )
  return (reply.exercises ?? []).map((e) => ({
    name: String(e.name),
    sets: Math.min(10, count(e.sets, 3)),
    weight: Number(e.weight) || 0,
    reps: count(e.reps, 8),
    note: String(e.note ?? ''),
  }))
}

/** AI builds the next program from the current one, the progress made and what the user said to change. */
export async function aiNextProgram(program: Program, progress: unknown, feedback: string): Promise<{ program: Program; summary: string }> {
  const reply = await askAiJson<{ name: string; weeks: number; summary: string; days: TrainingDay[] }>(
    `You are a strength coach. Design the next training program (mesocycle) based on the current program,
the progress made, and the athlete's feedback. Follow the feedback closely (swaps, more or less volume, new days).
Keep what worked. startSets = sets per session in week 1, maxSets = sets in the last week (volume ramps up).
"summary" lists the changes you made in 1-3 short sentences.
JSON shape: {"name":string,"weeks":number,"summary":string,"days":[{"name":string,"exercises":[{"name":string,"startSets":number,"maxSets":number,"repMin":number,"repMax":number}]}]}`,
    JSON.stringify({ currentProgram: { name: program.name, weeks: program.weeks, days: program.days }, progress, feedback }),
  )
  const days = (reply.days ?? []).map((day) => ({
    name: String(day.name),
    exercises: (day.exercises ?? []).map((e) => {
      const startSets = count(e.startSets, 2)
      const repMin = count(e.repMin, 8)
      return {
        name: String(e.name),
        startSets,
        maxSets: Math.max(startSets, count(e.maxSets, 4)),
        repMin,
        repMax: Math.max(repMin, count(e.repMax, 12)),
      }
    }),
  }))
  if (days.length === 0) throw new Error('The AI returned a program without days')
  return {
    summary: String(reply.summary ?? ''),
    program: {
      name: String(reply.name || program.name),
      weeks: Math.min(8, Math.max(2, count(reply.weeks, program.weeks))),
      days,
      status: 'draft',
      createdAt: new Date().toISOString(),
    },
  }
}

/** Without an AI key: the next program is a copy of the current one, to be edited by hand. */
export function copyProgram(program: Program): Program {
  return { name: program.name, weeks: program.weeks, days: program.days, status: 'draft', createdAt: new Date().toISOString() }
}

/** AI weekly check-in ("How is it going?"). */
export async function aiWeeklyAnalysis(stats: WeeklyStats): Promise<string> {
  return askAi(
    `You are a friendly, concise fitness coach writing a weekly check-in ("How is it going?").
Write 2-3 sentences on training performance and the body-weight trend relative to the goal (cut / maintain / bulk),
then exactly 3 short, specific action items as "- " bullet lines. Plain text, no headings. Weights are in kg.`,
    JSON.stringify(stats),
  )
}
