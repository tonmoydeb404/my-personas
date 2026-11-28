import { PROVIDERS } from './registry'
import type { ConnectionCheck, ProviderId } from './provider'

const TIMEOUT_MS = 12_000

/** Where to send the check request for a provider. OpenRouter's `/models` is public, so it must use `/key`. */
function checkUrl(provider: ProviderId, baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '')
  return provider === 'openrouter' ? `${base}/key` : `${base}/models`
}

/**
 * Checks an API key without spending tokens (spec 06). Distinguishes a rejected
 * key from a network or browser-access (CORS) failure, because the fix differs.
 */
export async function checkConnection(
  provider: ProviderId,
  baseUrl: string,
  apiKey: string,
): Promise<ConnectionCheck> {
  const definition = PROVIDERS[provider]
  if (!definition.canCheckKey) {
    return { status: 'unchecked', message: 'This provider can’t be checked from the browser, so the key was saved as is.' }
  }

  const headers: Record<string, string> =
    definition.authHeader === 'api-key' ? { 'api-key': apiKey } : { authorization: `Bearer ${apiKey}` }

  try {
    const response = await fetch(checkUrl(provider, baseUrl), {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.ok) return { status: 'ok' }
    // xAI answers a bad key with 400; most providers use 401 or 403.
    if ([400, 401, 403].includes(response.status)) {
      return { status: 'invalid-key', message: `${definition.name} rejected this key. Check it and try again.` }
    }
    return { status: 'unreachable', message: `${definition.name} answered with an error (${response.status}). Try again shortly.` }
  } catch {
    return {
      status: 'unreachable',
      message: `Couldn’t reach ${definition.name} from the browser. Check your connection, the endpoint, or whether the service allows browser requests.`,
    }
  }
}
