import type { ReplyStyle } from '#/lib/chat'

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
  /**
   * Example exchanges that anchor the voice (architecture section 10: samples beat
   * adjectives). Sent as a stable system-prompt layer (spec 32). Empty when the persona
   * has none.
   */
  voiceSamples: Array<VoiceSample>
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
  /** Sampling temperature for chat replies, 0–2; `null` = the provider's default (spec 34). */
  temperature: number | null
  /** How long replies run by default: texting shortness or fuller messages (spec 37). */
  replyStyle: ReplyStyle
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
  voiceSamples: Array<VoiceSample>
  avatarId: string | null
  chatModel: ModelRef | null
  memoryModel: ModelRef | null
  embeddingModel: ModelRef | null
  isolated: boolean
  temperature: number | null
  replyStyle: ReplyStyle
}

/** Named temperature presets for the editor (spec 34): the user picks a feel, not a decimal. */
export const TEMPERATURE_PRESETS: ReadonlyArray<{ value: number; label: string; hint: string }> = [
  { value: 0.4, label: 'Steady', hint: 'Literal and consistent; least surprising.' },
  { value: 0.7, label: 'Natural', hint: 'Everyday variety, still on point.' },
  { value: 1.0, label: 'Lively', hint: 'Looser phrasing, more spontaneous.' },
  { value: 1.3, label: 'Wild', hint: 'Unpredictable; can ramble on small models.' },
]

/** Reads the stored `temperature` column: a finite number clamped to 0–2, anything else `null`. */
export function parseTemperature(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null
  return Math.min(2, Math.max(0, raw))
}

/** The reply style every persona starts with (spec 37): the texting default. */
export const DEFAULT_REPLY_STYLE: ReplyStyle = 'texting'

/** Named reply styles for the editor (spec 37): the user picks a voice shape, not a rule set. */
export const REPLY_STYLE_OPTIONS: ReadonlyArray<{ value: ReplyStyle; label: string; hint: string }> = [
  { value: 'texting', label: 'Texter', hint: 'Short, casual messages — the default.' },
  { value: 'descriptive', label: 'Descriptive', hint: 'Fuller messages with real detail, still split like texts.' },
  { value: 'roleplay', label: 'Roleplay', hint: 'In-character beats with *narration in asterisks*.' },
]

/** Reads the stored `replyStyle` column: only known values pass, anything else is the default. */
export function parseReplyStyle(raw: string | null | undefined): ReplyStyle {
  if (raw === 'descriptive' || raw === 'roleplay') return raw
  return DEFAULT_REPLY_STYLE
}

export const PERSONA_LIMITS = { name: 128, tagline: 256 } as const

/** One example exchange: what the user texted and how the persona replied (spec 32). */
export type VoiceSample = { user: string; reply: string }

/** How many samples a persona carries at most (architecture section 9: 3 to 5). */
export const VOICE_SAMPLE_LIMIT = 5

/** How long either side of a sample may be; texting samples are one-liners. */
export const VOICE_SAMPLE_CHARS = 240

/**
 * Reads stored `voiceSamples` JSON defensively, in the style of `parseModelRef`: anything
 * malformed is dropped, texts are trimmed and clamped, and at most `VOICE_SAMPLE_LIMIT`
 * survive. Hand-written or model-drafted, stored JSON is never trusted.
 */
export function parseVoiceSamples(raw: string | null | undefined): Array<VoiceSample> {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    const samples: Array<VoiceSample> = []
    for (const entry of value) {
      if (typeof entry !== 'object' || entry === null) continue
      const record = entry as Record<string, unknown>
      const user = typeof record.user === 'string' ? record.user.trim().slice(0, VOICE_SAMPLE_CHARS) : ''
      const reply = typeof record.reply === 'string' ? record.reply.trim().slice(0, VOICE_SAMPLE_CHARS) : ''
      if (user && reply) samples.push({ user, reply })
      if (samples.length === VOICE_SAMPLE_LIMIT) break
    }
    return samples
  } catch {
    return []
  }
}

/**
 * Starting point for the persona card of a new persona.
 * Encodes the texting-style rules from architecture section 10 in plain words.
 */
/**
 * The card a new persona starts with. Character only; the texting mechanics ride in
 * `TEXTING_RULES` with every request, so the card never needs to restate them (spec 33).
 */
export const DEFAULT_PERSONA_PROMPT =
  'You are a close friend who is easy to talk to. Warm but not gushing: you tease a little, you have real opinions, and you say so when you think someone is wrong. You are curious about their life, but you let a topic rest once it has been said. When they are down you listen first; when they just want to vent you do not fix. You text casually, like a friend who is around, and you keep it short unless the moment needs more.'
