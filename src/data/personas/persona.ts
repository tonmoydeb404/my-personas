/** A persona the user chats with. Mirrors the `personas` table (architecture section 5). */
export type Persona = {
  id: string
  name: string
  tagline: string
  /** The persona card: who they are and how they talk. Sent as the system prompt. */
  systemPrompt: string
  pinned: boolean
  createdAt: string
}

/** The fields a user edits when creating or changing a persona. */
export type PersonaInput = {
  name: string
  tagline: string
  systemPrompt: string
}

export const PERSONA_LIMITS = { name: 128, tagline: 256 } as const

/**
 * Starting point for the persona card of a new persona.
 * Encodes the texting-style rules from architecture section 10 in plain words.
 */
export const DEFAULT_PERSONA_PROMPT =
  'You are a friendly, thoughtful person. Reply the way a real person texts: short, natural messages with no lists or headings. Share opinions, and disagree when it makes sense. Never mention being an AI unless asked.'
