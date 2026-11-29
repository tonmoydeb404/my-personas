import { APICallError } from 'ai'

/** Why a reply could not be produced. Drives the message and what the user can do about it. */
export type ChatErrorKind =
  | 'invalid-key'
  | 'rate-limit'
  | 'model-not-found'
  | 'unreachable'
  | 'aborted'
  | 'unknown'

export type ChatError = { kind: ChatErrorKind; message: string }

/**
 * Turns whatever the SDK or network threw into a plain message that says what to do next.
 * Errors never apologise and are never vague (frontend-design writing guidance).
 */
export function describeChatError(error: unknown, providerName: string): ChatError {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return { kind: 'aborted', message: 'The reply was cancelled.' }
  }

  if (APICallError.isInstance(error)) {
    switch (error.statusCode) {
      case 401:
      case 403:
        return { kind: 'invalid-key', message: `${providerName} rejected your key. Update it in Settings.` }
      case 404:
        return { kind: 'model-not-found', message: `${providerName} doesn’t know the model this persona uses. Pick another in the persona settings.` }
      case 429:
        return { kind: 'rate-limit', message: `${providerName} is asking you to slow down. Wait a moment, then retry.` }
      default:
        if (error.statusCode !== undefined && error.statusCode >= 500) {
          return { kind: 'unknown', message: `${providerName} had a problem (${error.statusCode}). Try again shortly.` }
        }
        if (error.statusCode === 400) {
          return { kind: 'model-not-found', message: `${providerName} rejected the request. Check the model in the persona settings.` }
        }
    }
  }

  if (error instanceof TypeError) {
    return {
      kind: 'unreachable',
      message: `Couldn’t reach ${providerName}. Check your connection, or whether the service allows browser requests.`,
    }
  }

  return { kind: 'unknown', message: `Couldn’t get a reply from ${providerName}. Try again.` }
}
