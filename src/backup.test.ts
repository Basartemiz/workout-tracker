// @vitest-environment happy-dom
// (a browser-like environment, because the backup library reads files with the browser's FileReader)
import 'fake-indexeddb/auto' // an in-memory IndexedDB; must load before the database code
import { beforeEach, describe, expect, it } from 'vitest'
import { exportBackup, importBackup } from './backup'
import { db } from './db'

const program = { name: 'Test', weeks: 4, days: [], status: 'active' as const, createdAt: '2026-01-01T00:00:00.000Z' }

describe('backup', () => {
  beforeEach(() => Promise.all(db.tables.map((table) => table.clear())))

  it('restores a backup from pasted JSON text, replacing the current data', async () => {
    await db.programs.add(program)
    await db.weights.add({ date: '2026-01-01', kg: 80 })
    const text = await (await exportBackup()).text()

    await db.weights.add({ date: '2026-01-02', kg: 81 }) // added after the backup, so the import removes it
    await importBackup(text)

    expect(await db.programs.toArray()).toEqual([{ ...program, id: 1 }])
    expect(await db.weights.toArray()).toEqual([{ date: '2026-01-01', kg: 80 }])
  })

  it('restores a backup from a file', async () => {
    await db.programs.add(program)
    const file = await exportBackup()
    await db.programs.clear()

    await importBackup(file)

    expect(await db.programs.count()).toBe(1)
  })

  it('rejects text that is not a backup', async () => {
    await expect(importBackup('hello')).rejects.toThrow()
  })
})
