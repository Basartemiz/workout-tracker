import { importBackup } from './backup'
import { db, type Program, type Session } from './db'
import { startProgram } from './training'

// "Program source": a backup file on the web (e.g. a secret GitHub gist) that this device follows, so programs
// written on another computer reach the phone without any steps on the phone.
// It is set by opening the app with ?sync=<address of the file>. The file is a normal backup (see backup.ts)
// plus an "updatedAt" time, and it is applied only when that time is newer than the last one applied.
// The ?sync= stays in the address bar on purpose: "Add to Home Screen" then keeps it (see vite.config.ts).

/** A backup file in dexie-export-import's format ({ formatName, data: { tables, data: [{ tableName, rows }] } }). */
type BackupFile = { updatedAt?: string; data: { data: { tableName: string; rows: unknown[] }[] } }

const SOURCE_KEY = 'syncSource' // localStorage keys
const REMOVED_SOURCE_KEY = 'syncRemovedSource'
const APPLIED_AT_KEY = 'syncAppliedAt' // the updatedAt of the last file applied

export const getSource = () => localStorage.getItem(SOURCE_KEY)

/** Saves the source from a ?sync= link, unless this device already follows it or it was removed in Settings. */
export function saveSourceFromLink(link = location.href) {
  const source = new URL(link).searchParams.get('sync')
  // The home-screen app opens with the link every time, so an unchanged source must be left as it is.
  if (!source || source === getSource() || source === localStorage.getItem(REMOVED_SOURCE_KEY)) return
  localStorage.setItem(SOURCE_KEY, source)
  localStorage.removeItem(APPLIED_AT_KEY) // a new source: apply its file even if it is older than the last one applied
}

export function removeSource() {
  // The home-screen app still opens with the ?sync= link, so remember not to take this source again from it.
  localStorage.setItem(REMOVED_SOURCE_KEY, getSource() ?? '')
  localStorage.removeItem(SOURCE_KEY)
  localStorage.removeItem(APPLIED_AT_KEY)
}

/** Downloads the source file and applies it if it is newer than the last one applied. Returns whether it applied it. */
export async function syncFromSource(): Promise<boolean> {
  const source = getSource()
  if (!source) return false
  const url = new URL(source)
  // A new address every time, so the browser's cache never answers with an old copy.
  // (GitHub itself serves a gist's newest version up to about 5 minutes late.)
  url.searchParams.set('t', String(Date.now()))
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Program source: ${response.status} ${response.statusText}`)
  const text = await response.text()
  // The backup library adds "$types" notes to rows. They are dropped here, or the merge below would save them
  // into the programs and workouts. (Our data is plain JSON and needs no notes; importBackup reads them itself.)
  const file: BackupFile = JSON.parse(text, (key, value) => (key === '$types' ? undefined : value))
  if (!file.updatedAt) throw new Error('Program source: the file has no "updatedAt"')
  // Times like "2026-12-14T14:42:42Z" (UTC, always written the same way) sort as text in time order.
  if (file.updatedAt <= (localStorage.getItem(APPLIED_AT_KEY) ?? '')) return false

  const counts = await Promise.all(db.tables.map((table) => table.count()))
  if (counts.every((count) => count === 0)) await importBackup(text) // no data on this device yet: take everything
  else await mergeIntoDevice(file)
  localStorage.setItem(APPLIED_AT_KEY, file.updatedAt)
  return true
}

/**
 * Programs from the file replace this device's program of the same name (its days, weeks, ...) or are added.
 * Workouts from the file are added only where this device has no workout for that program day (same week and
 * day of the program), so workouts logged on this device are never changed or deleted.
 * The file's other tables (body weights, calorie goal) are left out: they belong to this device.
 */
async function mergeIntoDevice(file: BackupFile) {
  await db.transaction('rw', db.programs, db.sessions, async () => {
    const deviceProgramId = new Map<number, number>() // program id in the file → id of that program on this device
    const devicePrograms = await db.programs.toArray()
    // Ids differ between devices, and an existing program keeps this device's status (active, done, ...).
    for (const { id, status, ...program } of rowsOf<Program>(file, 'programs')) {
      const existing = devicePrograms.find((p) => p.name === program.name)
      let idHere: number
      if (existing) {
        idHere = existing.id!
        await db.programs.update(idHere, program)
      } else {
        idHere = (await db.programs.add({ ...program, status }))!
        // A new active program becomes the active one here too; the program active until now is marked done.
        if (status === 'active') await startProgram(idHere)
      }
      deviceProgramId.set(id!, idHere)
    }

    // A workout is added without its id from the file: this device gives it its own.
    for (const { id, ...session } of rowsOf<Session>(file, 'sessions')) {
      const programId = deviceProgramId.get(session.programId)! // a backup always has the programs of its workouts
      const sameProgramDay = (s: Session) => s.week === session.week && s.dayIndex === session.dayIndex
      const workoutsForThatProgramDay = await db.sessions.where({ programId }).filter(sameProgramDay).count()
      if (workoutsForThatProgramDay === 0) await db.sessions.add({ ...session, programId })
    }
  })
}

/** The rows of one table in a backup file. */
const rowsOf = <Row>(file: BackupFile, tableName: string) =>
  (file.data.data.find((table) => table.tableName === tableName)?.rows ?? []) as Row[]
