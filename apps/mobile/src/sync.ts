import { syncDrafts } from './api/client'
import { consumeNativeDrafts } from './native/bankNotifications'
import {
  enqueueDrafts,
  queuedDrafts,
  removeQueuedDrafts,
} from './storage/queue'

export async function pullNativeDrafts(): Promise<number> {
  const nativeDrafts = consumeNativeDrafts()
  if (nativeDrafts.length > 0) await enqueueDrafts(nativeDrafts)
  return nativeDrafts.length
}

export async function syncQueuedDrafts(): Promise<number> {
  const pending = await queuedDrafts()
  if (pending.length === 0) return 0
  await syncDrafts(pending)
  await removeQueuedDrafts(pending.map((item) => item.client_draft_id))
  return pending.length
}

export async function pullAndSyncDrafts(): Promise<number> {
  await pullNativeDrafts()
  return syncQueuedDrafts()
}
