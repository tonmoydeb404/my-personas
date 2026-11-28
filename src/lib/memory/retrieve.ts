/**
 * Memory retrieval without embeddings (spec 14; embeddings are spec 15). Scores candidates by
 * keyword overlap with what the user just said, importance, recency of use and pinned status,
 * and returns the top ones per tier. Pure and testable; the tier caps live here so the context
 * stays within the memory budget from architecture section 9.
 */

export type MemoryCandidate = {
  id: string
  text: string
  kind: string
  importance: number
  pinned: boolean
  lastUsedAt: string | null
  useCount: number
}

export const MEMORY_TOP_K = { user: 6, persona: 6, chat: 4 } as const

const STOP_WORDS = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'to', 'of', 'in', 'on', 'for', 'with', 'my', 'i', 'me', 'you', 'your', 'it', 'that', 'this'])

const tokens = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length > 2 && !STOP_WORDS.has(t)),
  )

/** How many significant tokens the memory shares with the query (0..1 of the memory's tokens). */
export function keywordOverlap(query: string, text: string): number {
  const queryTokens = tokens(query)
  if (queryTokens.size === 0) return 0
  const textTokens = tokens(text)
  let shared = 0
  for (const t of textTokens) if (queryTokens.has(t)) shared += 1
  return textTokens.size === 0 ? 0 : shared / textTokens.size
}

/** Fades from 1 (used now) to 0 after two weeks of disuse. Never-used memories count as fresh-ish. */
export function recencyScore(lastUsedAt: string | null, now: Date): number {
  if (!lastUsedAt) return 0.5
  const days = (now.getTime() - new Date(lastUsedAt).getTime()) / 86_400_000
  return Math.max(0, 1 - days / 14)
}

/** The full retrieval score; higher wins. Formula is intentionally simple and explainable. */
export function scoreMemory(candidate: MemoryCandidate, query: string, now: Date): number {
  return (
    3 * keywordOverlap(query, candidate.text) +
    0.6 * Math.min(5, Math.max(0, candidate.importance)) +
    2 * recencyScore(candidate.lastUsedAt, now) +
    (candidate.pinned ? 2 : 0) +
    0.1 * Math.min(5, candidate.useCount)
  )
}

/** Ranks candidates for one tier and returns the top `limit`. */
export function retrieveMemories(
  candidates: ReadonlyArray<MemoryCandidate>,
  query: string,
  limit: number = MEMORY_TOP_K.persona,
  now: Date = new Date(),
): Array<MemoryCandidate> {
  return candidates
    .slice()
    .map((c) => ({ candidate: c, score: scoreMemory(c, query, now) }))
    .sort((a, b) => b.score - a.score || a.candidate.id.localeCompare(b.candidate.id))
    .slice(0, limit)
    .map((e) => e.candidate)
}

/** Renders ranked memories as the prompt lines injected into the system prompt (spec 14). */
export function renderMemoryLines(candidates: ReadonlyArray<MemoryCandidate>): Array<string> {
  return candidates.map((c) => `- (${c.kind}) ${c.text}`)
}
