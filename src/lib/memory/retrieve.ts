/**
 * Memory retrieval (spec 14): keyword overlap with what the user just said, importance, recency
 * of use and pinned status; spec 18 adds a semantic boost when both sides carry embeddings from
 * the same embedder. Pure and testable; tier caps keep the context within the memory budget.
 */
import { cosineSimilarity } from './embed'

export type MemoryCandidate = {
  id: string
  text: string
  kind: string
  importance: number
  pinned: boolean
  lastUsedAt: string | null
  useCount: number
  /** The vector and its maker, when this memory has been embedded (spec 18). */
  embedding?: Array<number> | null
  embeddingModel?: string | null
}

export const MEMORY_TOP_K = { user: 6, persona: 6, chat: 4 } as const

/** How much a matching embedding can add: it dominates keywords but not importance + pin + recency. */
const SIMILARITY_BOOST_WEIGHT = 4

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

/** The full retrieval score; higher wins. Embeddings add a boost only on an id match (spec 18). */
export function scoreMemory(
  candidate: MemoryCandidate,
  query: string,
  now: Date,
  queryEmbedding?: ReadonlyArray<number> | null,
  embedderId?: string,
): number {
  const base =
    3 * keywordOverlap(query, candidate.text) +
    0.6 * Math.min(5, Math.max(0, candidate.importance)) +
    2 * recencyScore(candidate.lastUsedAt, now) +
    (candidate.pinned ? 2 : 0) +
    0.1 * Math.min(5, candidate.useCount)
  if (
    !queryEmbedding ||
    !candidate.embedding ||
    !candidate.embeddingModel ||
    candidate.embeddingModel !== embedderId
  ) {
    return base
  }
  const similarity = cosineSimilarity(queryEmbedding, candidate.embedding)
  return base + ((similarity + 1) / 2) * SIMILARITY_BOOST_WEIGHT
}

/**
 * Ranks candidates for one tier and returns the top `limit`. Pass the query's embedding and the
 * active embedder id to enable the semantic boost; without them scoring is keyword-only (spec 18).
 */
export function retrieveMemories(
  candidates: ReadonlyArray<MemoryCandidate>,
  query: string,
  limit: number = MEMORY_TOP_K.persona,
  now: Date = new Date(),
  queryEmbedding?: ReadonlyArray<number> | null,
  embedderId?: string,
): Array<MemoryCandidate> {
  return candidates
    .slice()
    .map((c) => ({ candidate: c, score: scoreMemory(c, query, now, queryEmbedding, embedderId) }))
    .sort((a, b) => b.score - a.score || a.candidate.id.localeCompare(b.candidate.id))
    .slice(0, limit)
    .map((e) => e.candidate)
}

/**
 * The memories that need an embedding from the active embedder (spec 18): no vector at all, or
 * one from a different embedder. This is the whole "re-embed on model change" story — the loop
 * simply retargets, and scoring ignores mismatches until each row is redone.
 */
export function pickStaleForEmbedding(
  candidates: ReadonlyArray<MemoryCandidate>,
  embedderId: string,
  cap: number,
): Array<MemoryCandidate> {
  return candidates.filter((c) => !c.embedding || c.embeddingModel !== embedderId).slice(0, cap)
}

/** Renders ranked memories as the prompt lines injected into the system prompt (spec 14). */
export function renderMemoryLines(candidates: ReadonlyArray<MemoryCandidate>): Array<string> {
  return candidates.map((c) => `- (${c.kind}) ${c.text}`)
}
