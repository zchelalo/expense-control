import * as SQLite from 'expo-sqlite'
import type { QueuedDraft } from '../types'

let databasePromise: ReturnType<typeof SQLite.openDatabaseAsync> | null = null

async function database() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('expense-control.db')
  }
  const db = await databasePromise
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS queued_drafts (
      client_draft_id TEXT PRIMARY KEY NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `)
  return db
}

export async function enqueueDrafts(drafts: QueuedDraft[]): Promise<void> {
  if (drafts.length === 0) return
  const db = await database()
  for (const draft of drafts) {
    await db.runAsync(
      'INSERT OR IGNORE INTO queued_drafts (client_draft_id, payload, created_at) VALUES (?, ?, ?)',
      draft.client_draft_id,
      JSON.stringify(draft),
      new Date().toISOString(),
    )
  }
}

export async function queuedDrafts(): Promise<QueuedDraft[]> {
  const db = await database()
  const rows = await db.getAllAsync<{ payload: string }>(
    'SELECT payload FROM queued_drafts ORDER BY created_at ASC',
  )
  return rows.map((row) => JSON.parse(row.payload) as QueuedDraft)
}

export async function removeQueuedDrafts(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const db = await database()
  for (const id of ids) {
    await db.runAsync('DELETE FROM queued_drafts WHERE client_draft_id = ?', id)
  }
}
