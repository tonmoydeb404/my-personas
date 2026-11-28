import { MAX_CONTEXT_MESSAGES } from '#/lib/chat'

/** Summarize only once this many messages have piled up past the cursor (spec 11): hysteresis, not every turn. */
export const SUMMARY_TRIGGER = 50

export type SummaryPlan<T extends { id: string } = { id: string }> = {
  /** The messages to fold into the summary, oldest first. */
  chunk: Array<T>
  /** The message id the new summary covers (`upToMessageId` after a successful save). */
  upToMessageId: string
}

/**
 * Decides whether a summary pass is due and which messages it covers (spec 11): when more
 * than `SUMMARY_TRIGGER` messages sit past the cursor, summarize the oldest so that at most
 * `MAX_CONTEXT_MESSAGES` (the context window) stay verbatim — the summary covers exactly
 * what the window would drop. Idempotent: `upToMessageId` only advances after a save.
 */
export function planSummary<T extends { id: string }>(params: {
  upToMessageId: string | null | undefined
  messages: ReadonlyArray<T>
}): SummaryPlan<T> | null {
  const { upToMessageId, messages } = params
  // A cursor that aged out of the loaded page cannot be located safely: skip rather than double-summarize.
  const start = upToMessageId ? messages.findIndex((m) => m.id === upToMessageId) + 1 : 0
  if (upToMessageId && start === 0) return null
  const unsummarized = messages.slice(start)
  if (unsummarized.length <= SUMMARY_TRIGGER) return null
  const chunk = unsummarized.slice(0, unsummarized.length - MAX_CONTEXT_MESSAGES)
  return { chunk, upToMessageId: chunk[chunk.length - 1].id }
}
