import { Channel, Realtime } from 'appwrite'
import type { RealtimeResponseEvent } from 'appwrite'
import { client } from './client'
import { appwriteConfig } from './config'

const realtime = new Realtime(client)

/**
 * Calls `onEvent` whenever a row in any of the given tables is created,
 * updated or deleted (only rows the user may read are delivered).
 * Returns a function that stops listening.
 *
 * Safe against the subscribe promise resolving after teardown, which happens
 * under React StrictMode in development.
 */
export function subscribeToTables(
  tableIds: Array<string>,
  onEvent: (event: RealtimeResponseEvent<unknown>) => void,
): () => void {
  let cancelled = false
  let unsubscribe: (() => Promise<void>) | undefined

  const channels = tableIds.map((id) =>
    Channel.tablesdb(appwriteConfig.databaseId).table(id).row(),
  )

  void realtime
    .subscribe(channels, onEvent)
    .then((subscription) => {
      if (cancelled) void subscription.unsubscribe()
      else unsubscribe = subscription.unsubscribe
    })
    .catch(() => {
      // Realtime is an enhancement: without it the app still works, just without live updates.
    })

  return () => {
    cancelled = true
    if (unsubscribe) void unsubscribe()
  }
}
