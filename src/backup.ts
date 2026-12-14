import { exportDB, importInto } from 'dexie-export-import'
import { db } from './db'

// Backups are the JSON files of dexie-export-import. Settings (and so the AI key) are never in them.

/** The whole database as a JSON backup file. */
export const exportBackup = () => exportDB(db, { prettyJson: true })

/** Replaces all data with a backup: a file picked from Files, or the backup's JSON text pasted in. */
export const importBackup = (backup: Blob | string) =>
  // importInto only reads Blobs (a picked File is one), so pasted text is wrapped in a Blob.
  importInto(db, typeof backup === 'string' ? new Blob([backup]) : backup, { clearTablesBeforeImport: true })
