/**
 * Local cache for per-connection model lists (spec 24). `listModels` calls the provider's
 * `/models` API, which is slow and rate-limited; without a durable cache every reload pays
 * that cost again. The list lives in localStorage for a few hours and is only trusted when
 * it was fetched for the same provider and base URL (a re-pointed connection must not show
 * the old provider's models). Storage is injected so the helpers stay pure (node tests).
 */

/** How long a fetched model list stays fresh. "A few hours" (spec 24). */
export const MODELS_CACHE_TTL_MS = 3 * 60 * 60_000

/** One entry per connection id. */
export function connectionModelsStorageKey(connectionId: string): string {
  return `connection-models:${connectionId}`
}

/**
 * Returns the cached model ids for a connection, or null when there is nothing usable:
 * no storage, corrupt entry, wrong provider/base URL, or past the TTL.
 */
export function readCachedModels(
  storage: Pick<Storage, 'getItem'> | undefined | null,
  connectionId: string,
  connection: { provider: string; baseUrl: string },
): Array<string> | null {
  if (!storage) return null
  let raw: string | null
  try {
    raw = storage.getItem(connectionModelsStorageKey(connectionId))
  } catch {
    return null
  }
  if (!raw) return null
  let entry: unknown
  try {
    entry = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof entry !== 'object' || entry === null) return null
  const { provider, baseUrl, ids, savedAt } = entry as Record<string, unknown>
  if (provider !== connection.provider || baseUrl !== connection.baseUrl)
    return null
  if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null
  if (Date.now() - savedAt > MODELS_CACHE_TTL_MS) return null
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string'))
    return null
  return ids
}

/**
 * Stores a model list for a connection. Empty lists are skipped on purpose: `listModels`
 * returns [] both for "provider has none" and for "the call failed", and caching a failure
 * would hide real models for hours.
 */
export function writeCachedModels(
  storage: Pick<Storage, 'setItem'> | undefined | null,
  connectionId: string,
  connection: { provider: string; baseUrl: string },
  ids: Array<string>,
): void {
  if (!storage || ids.length === 0) return
  const entry = {
    provider: connection.provider,
    baseUrl: connection.baseUrl,
    ids,
    savedAt: Date.now(),
  }
  try {
    storage.setItem(
      connectionModelsStorageKey(connectionId),
      JSON.stringify(entry),
    )
  } catch {
    // Quota errors or blocked storage just mean no cache; the API call remains the source.
  }
}
