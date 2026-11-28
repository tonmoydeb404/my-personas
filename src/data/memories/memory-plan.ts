import { MEMORY_BACKOFF, MEMORY_TRIGGER } from './constants'

export type MemoryPlan<T = { id: string; role: 'user' | 'assistant'; text: string }> = {
  /** The messages to extract from, oldest first (capped at 40). */
  chunk: Array<T>
  /** The message id the cursor advances to after a successful pass. */
  upToMessageId: string
}

/**
 * Decides whether a memory pass is due (spec 14): enough unprocessed messages, no lock held by
 * another device, and past any back-off from a recent failure (spec 11's finding: a failing
 * save must not re-fire every turn).
 */
export function planMemoryPass<T extends { id: string }>(params: {
  cursor: string | null | undefined
  messages: ReadonlyArray<T>
  /** messages.length at the last failed attempt, if one failed this session. */
  failedAtCount?: number | null
  /** ISO time the current lock expires, from `chats.memoryLockUntil`. */
  lockUntil?: string | null
  now?: Date
}): MemoryPlan<T> | null {
  const now = params.now ?? new Date()
  if (params.lockUntil && new Date(params.lockUntil).getTime() > now.getTime()) return null
  const start = params.cursor ? params.messages.findIndex((m) => m.id === params.cursor) + 1 : 0
  if (params.cursor && start === 0) return null // cursor aged out of the loaded page: skip, never re-extract
  if (params.failedAtCount != null && params.messages.length < params.failedAtCount + MEMORY_BACKOFF) return null
  const unprocessed = params.messages.slice(start)
  if (unprocessed.length < MEMORY_TRIGGER) return null
  const chunk = unprocessed.slice(-40)
  return { chunk, upToMessageId: unprocessed[unprocessed.length - 1].id }
}

export { MEMORY_BACKOFF, MEMORY_TRIGGER }
