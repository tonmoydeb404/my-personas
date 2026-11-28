import { PROVIDERS } from './registry'
import type { ProviderId } from './provider'

const TIMEOUT_MS = 12_000

/**
 * Lists model ids a connection can use, for suggestions in the persona form. Best effort:
 * any failure returns an empty list and the user can still type a model name. Azure has no
 * deployment list on its data plane, so it returns nothing.
 */
export async function listModels(params: {
  provider: ProviderId
  baseUrl: string
  apiKey: string
}): Promise<Array<string>> {
  const { provider, baseUrl, apiKey } = params
  const definition = PROVIDERS[provider]
  if (provider === 'azure') return []

  const headers: Record<string, string> =
    definition.authHeader === 'api-key' ? { 'api-key': apiKey } : { authorization: `Bearer ${apiKey}` }

  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/models`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return []
    const body: unknown = await response.json()
    if (typeof body !== 'object' || body === null || !('data' in body) || !Array.isArray(body.data)) return []
    const ids = body.data
      .map((entry: unknown) =>
        typeof entry === 'object' && entry !== null && 'id' in entry && typeof entry.id === 'string' ? entry.id : null,
      )
      .filter((id): id is string => id !== null)
    return ids.sort((a, b) => a.localeCompare(b))
  } catch {
    return []
  }
}
