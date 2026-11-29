/** Which model answers for a persona: a saved connection plus a model id (spec 07, architecture section 7). */
export type ModelRef = { connectionId: string; modelId: string }

/** Reads a stored `ModelRef`. Anything malformed becomes `null` (no model chosen). */
export function parseModelRef(raw: string | null | undefined): ModelRef | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (
      typeof value === 'object' &&
      value !== null &&
      'connectionId' in value &&
      typeof value.connectionId === 'string' &&
      value.connectionId &&
      'modelId' in value &&
      typeof value.modelId === 'string' &&
      value.modelId
    ) {
      return { connectionId: value.connectionId, modelId: value.modelId }
    }
  } catch {
    // Fall through: unreadable data counts as no model.
  }
  return null
}

/** A persona the user chats with. Mirrors the `personas` table (architecture section 5). */
export type Persona = {
  id: string
  name: string
  tagline: string
  /** The persona card: who they are and how they talk. Sent as the system prompt. */
  systemPrompt: string
  /** A file id in the `avatars` bucket, or `null` when the persona has no image (spec 22). */
  avatarId: string | null
  /** The model that answers for this persona, or `null` until the user picks one. */
  chatModel: ModelRef | null
  /** The cheap model for background work (summaries, memory); `null` = same as `chatModel` (spec 14). */
  memoryModel: ModelRef | null
  /** The embedding model for memory search; `null` = the in-browser embedder (spec 18). */
  embeddingModel: ModelRef | null
  /** True when the persona must never read the user's global memories (spec 14). */
  isolated: boolean
  pinned: boolean
  /** True when the persona is archived: out of the main lists, still reachable (spec 28). */
  archived: boolean
  createdAt: string
}

/** The fields a user edits when creating or changing a persona. */
export type PersonaInput = {
  name: string
  tagline: string
  systemPrompt: string
  avatarId: string | null
  chatModel: ModelRef | null
  memoryModel: ModelRef | null
  embeddingModel: ModelRef | null
  isolated: boolean
}

export const PERSONA_LIMITS = { name: 128, tagline: 256 } as const

/**
 * Starting point for the persona card of a new persona.
 * Encodes the texting-style rules from architecture section 10 in plain words.
 */
export const DEFAULT_PERSONA_PROMPT =
  'You are a friendly, thoughtful person. Reply the way a real person texts: short, natural messages with no lists or headings. Share opinions, and disagree when it makes sense. Never mention being an AI unless asked.'
