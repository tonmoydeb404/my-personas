import { useQuery } from '@tanstack/react-query'
import { decryptApiKey } from '#/lib/vault'
import { listModels } from '#/lib/providers'
import type { Connection } from '../connections'
import { useCurrentUser } from '../session'
import { MODELS_CACHE_TTL_MS, readCachedModels, writeCachedModels } from './cached-models'
import { useVault } from './vault-context'

/**
 * Returns a function that decrypts a connection's API key with the vault key.
 * Throws if the vault is locked, so callers must check `useVault().status` first.
 */
export function useApiKeyReader() {
  const user = useCurrentUser()
  const { vaultKey } = useVault()
  return (connection: Connection): Promise<string> => {
    if (!vaultKey) return Promise.reject(new Error('The key vault is locked.'))
    return decryptApiKey(vaultKey, user.$id, connection.secret)
  }
}

/**
 * Model ids offered for a connection, for suggestions in the persona form. Fetches from the
 * provider with the decrypted key; returns an empty list on any failure or while locked.
 * Fetched lists are cached in localStorage for a few hours (spec 24), so reloads and
 * remounts within the TTL don't re-call the provider's `/models` API.
 */
export function useConnectionModels(connection: Connection | undefined) {
  const readKey = useApiKeyReader()
  const { status } = useVault()
  return useQuery({
    queryKey: ['connection-models', connection?.id],
    enabled: Boolean(connection) && status === 'unlocked',
    staleTime: MODELS_CACHE_TTL_MS,
    queryFn: async () => {
      if (!connection) return []
      const cached = readCachedModels(window.localStorage, connection.id, connection)
      if (cached) return cached
      const apiKey = await readKey(connection)
      const ids = await listModels({ provider: connection.provider, baseUrl: connection.baseUrl, apiKey })
      writeCachedModels(window.localStorage, connection.id, connection, ids)
      return ids
    },
  })
}
