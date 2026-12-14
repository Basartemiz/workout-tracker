// @vitest-environment happy-dom
// (a browser-like environment, because the backup library reads files with the browser's FileReader)
import 'fake-indexeddb/auto' // an in-memory IndexedDB; must load before the database code
import { Storage } from 'happy-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { exportBackup } from './backup'
import { db, type Program, type Session } from './db'
import { getSource, removeSource, saveSourceFromLink, syncFromSource } from './sync'

// Newer Node versions have a built-in localStorage that hides happy-dom's (and fails without a file): use happy-dom's.
vi.stubGlobal('localStorage', new Storage())

const SOURCE_URL = 'https://example.com/program.json'
const LINK = `https://app.example/?sync=${encodeURIComponent(SOURCE_URL)}`
const day = (name: string) => ({ name, exercises: [] })
const program = (name: string, days: string[]): Program => ({
  name,
  weeks: 4,
  days: days.map(day),
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
})
/** A finished workout on day 1 of the given week; `origin` (where it was logged) is kept as its exercise's note. */
const session = (programId: number, week: number, origin: string): Session => ({
  programId,
  week,
  dayIndex: 0,
  date: '2026-01-01T00:00:00.000Z',
  finished: true,
  exercises: [{ name: 'Squat', repMin: 5, repMax: 8, targetWeight: null, targetReps: 5, note: origin, previous: [], sets: [] }],
})

/** Empties the database and restarts its id counters (clearing the tables alone would not), so ids start at 1. */
const resetDb = async () => {
  await db.delete()
  await db.open()
}

/**
 * The file the computer that writes the programs puts online: a backup of the given data, plus updatedAt.
 * It is made with the app's database, which is emptied again afterwards, so call it before adding this device's data.
 */
async function sourceFile(updatedAt: string, programs: Program[], sessions: Session[]) {
  await db.programs.bulkAdd(programs)
  await db.sessions.bulkAdd(sessions)
  const backup = JSON.parse(await (await exportBackup()).text())
  await resetDb()
  return JSON.stringify({ ...backup, updatedAt })
}

/** The source address answers with this text. */
const serve = (text: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(text)))

describe('program source', () => {
  beforeEach(async () => {
    await resetDb()
    localStorage.clear()
    saveSourceFromLink(LINK)
  })

  it('imports everything when this device has no data yet', async () => {
    serve(await sourceFile('2026-01-01T00:00:00Z', [program('Meso 1', ['Upper'])], [session(1, 1, 'from computer')]))

    expect(await syncFromSource()).toBe(true)

    expect((await db.programs.toArray()).map((p) => p.name)).toEqual(['Meso 1'])
    expect(await db.sessions.count()).toBe(1)
  })

  it('updates programs but never changes workouts logged on this device', async () => {
    // On the computer: Meso 1 got a second day, Meso 2 was added and started. The file has its own
    // week-1 workout (the phone's must win) and a week-2 workout the phone doesn't have yet.
    const programs = [program('Meso 1', ['Upper', 'Lower']), program('Meso 2', ['Upper'])]
    serve(await sourceFile('2026-01-02T00:00:00Z', programs, [session(1, 1, 'from computer'), session(1, 2, 'from computer')]))
    // On the phone:
    await db.programs.add(program('Meso 1', ['Upper']))
    await db.sessions.add(session(1, 1, 'logged on phone'))

    expect(await syncFromSource()).toBe(true)

    const [meso1, meso2] = await db.programs.toArray()
    expect(meso1.days.map((d) => d.name)).toEqual(['Upper', 'Lower'])
    expect(meso1.status).toBe('done') // Meso 2, new and active in the file, replaced it as the active program
    expect(meso2).toMatchObject({ name: 'Meso 2', status: 'active' })
    const sessions = await db.sessions.toArray()
    expect(sessions.map((s) => [s.week, s.exercises[0].note])).toEqual([
      [1, 'logged on phone'],
      [2, 'from computer'],
    ])
  })

  it('applies a file only when its updatedAt is newer than the last one applied', async () => {
    const file = await sourceFile('2026-01-02T00:00:00Z', [program('Meso 1', ['Upper'])], [])
    const newerFile = await sourceFile('2026-01-03T00:00:00Z', [program('Meso 1', ['Upper', 'Lower'])], [])
    serve(file)
    await syncFromSource()
    await db.programs.update(1, { name: 'Renamed on phone' })

    expect(await syncFromSource()).toBe(false) // the same file again
    expect(await db.programs.count()).toBe(1) // applying it again would have added "Meso 1" back

    serve(newerFile)
    expect(await syncFromSource()).toBe(true)
  })

  it('does not take a removed source back from the home-screen link', () => {
    removeSource()
    saveSourceFromLink(LINK)
    expect(getSource()).toBeNull()

    saveSourceFromLink('https://app.example/?sync=https://example.com/other.json') // a different link still works
    expect(getSource()).toBe('https://example.com/other.json')
  })
})
