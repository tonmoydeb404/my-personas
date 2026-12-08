import { generateText } from 'ai'
import type { JSONValue, LanguageModel } from 'ai'
import type { ProviderId } from '../providers'

/**
 * One-shot persona drafting (spec 20): the user describes a persona in a sentence and the
 * model writes the fields a persona needs — `name`, `tagline`, the persona card and the
 * voice samples (spec 32). With an existing draft the idea is a change request against it
 * (spec 25), so revisions need no full re-description. Runs on the user's own connection
 * exactly like a chat reply does; nothing is saved here.
 */

/** One drafted example exchange, matching `data`'s `VoiceSample` structurally. */
export type DraftSample = { user: string; reply: string }

/** A persona the model drafted. Plain strings; the UI clamps them before applying. */
export type PersonaDraft = {
  name: string
  tagline: string
  systemPrompt: string
  /** Example exchanges in the persona's voice; empty when the model sent none. */
  samples: Array<DraftSample>
}

/** Thrown when the model's reply holds no readable persona JSON. */
export class DraftParseError extends Error {
  constructor() {
    super('The model did not return a usable draft.')
  }
}

/** Local caps for drafted samples; the stored-form parser (`parseVoiceSamples`) clamps again. */
const SAMPLE_LIMIT = 5
const SAMPLE_CHARS = 240

const DRAFT_SYSTEM = `You draft personas for a texting app where each persona is a character who messages the user like a real person texting.

Reply with ONLY a JSON object — no markdown fences, no commentary — shaped exactly like this:
{"name": "...", "tagline": "...", "systemPrompt": "...", "samples": [{"user": "...", "reply": "..."}]}

- "name": the persona's name, at most 40 characters.
- "tagline": one short line, under 80 characters, saying what the persona is.
- "systemPrompt": the persona card, 120 to 250 words, written as instructions in second person ("You are…", "You talk…").
- "samples": exactly 3 example exchanges showing how the persona texts — one short user line and one short persona reply each ("user" asks or says something everyday, "reply" answers in the persona's own voice). Vary them: one practical, one emotional, one playful or offhand. Real-feeling, in the idea's language, never generic filler. At most one sample contains an emoji, and no emoji appears in two samples.

The persona card is about character, not mechanics. The app already tells every persona how to text (short by default, descriptive when asked, no lists, no recaps, no "As an AI"), so do not restate those rules. The card must cover:
- Who the persona is: background, expertise, personality, and how they relate to the user.
- What they care about, what bores or annoys them, and the opinions they actually hold.
- How they talk, concretely, in the language of the idea: casing, punctuation, pet phrases, how blunt or gentle they are, when they go quiet and when they get long. Emoji, if it fits the persona, is a tendency ("rarely", "when joking"), never a fixed emoji and never a frequency.
- How they react when they are wrong, when the user is upset, and when the user just says "ok" — and a couple of things they would never say.`

const WEB_SEARCH_RULE = `
Web results may be attached to this request. Ground the persona in verifiable, current facts about the person or character — their public voice, recent work, how they actually talk — instead of guessing from memory. Never invent events.`

const REVISION_RULE = `
An existing draft is provided. Treat the idea as a change request against that draft: apply exactly what the idea asks, keep everything else — facts, voice, relationships, structure, samples — unchanged, and still reply with the full JSON object for the revised persona.`

/**
 * Builds the system prompt and user prompt for one draft (spec 20/25). Extracted as a pure
 * function so the revision wording is testable without mocking the AI SDK. With `current`, the
 * idea is framed as a change request against the existing draft (spec 25) — "make him older"
 * keeps the rest of the card instead of drafting from scratch.
 */
export function buildDraftPrompt(params: {
  idea: string
  current?: PersonaDraft | null
  webSearch: boolean
}): { system: string; prompt: string } {
  const revision = params.current ? REVISION_RULE : ''
  const system = `${DRAFT_SYSTEM}${revision}${params.webSearch ? WEB_SEARCH_RULE : ''}`
  const prompt = params.current
    ? `The persona's current draft:\n${JSON.stringify(params.current)}\n\nThe user's change request:\n${params.idea}\n\nApply the change to the draft. Reply with the JSON object only.`
    : `The user's idea:\n${params.idea}\n\nDraft the persona. Reply with the JSON object only.`
  return { system, prompt }
}

/**
 * Extra request-body fields that turn on a provider's web search for one call (spec 20).
 * Keys must match the provider `name` the AI SDK client was created with, which is the
 * provider id. **Verify**: unchecked against the live xAI and OpenRouter APIs (spec 06 norms);
 * a provider that ignores unknown body fields just searches nothing.
 */
export function webSearchProviderOptions(
  provider: ProviderId,
): Record<string, Record<string, JSONValue>> {
  if (provider === 'xai')
    return { xai: { search_parameters: { mode: 'auto' } } }
  if (provider === 'openrouter')
    return { openrouter: { plugins: [{ id: 'web', max_results: 3 }] } }
  return {}
}

/**
 * Extracts the persona JSON from a model reply. Models wrap JSON in fences or prose despite
 * instructions, so it takes the first `{` to the last `}` and validates loosely: `name` and
 * `systemPrompt` must be non-empty strings; an empty or missing `tagline` is fine (the user
 * types one); `samples` are optional and clamped (missing or malformed entries degrade to an
 * empty list). Returns `null` when nothing usable is there.
 */
export function parsePersonaDraft(raw: string): PersonaDraft | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  let value: unknown
  try {
    value = JSON.parse(raw.slice(start, end + 1))
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  const name = typeof record.name === 'string' ? record.name.trim() : ''
  const tagline =
    typeof record.tagline === 'string' ? record.tagline.trim() : ''
  const systemPrompt =
    typeof record.systemPrompt === 'string' ? record.systemPrompt.trim() : ''
  if (!name || !systemPrompt) return null
  const samples: Array<DraftSample> = []
  if (Array.isArray(record.samples)) {
    for (const entry of record.samples) {
      if (typeof entry !== 'object' || entry === null) continue
      const item = entry as Record<string, unknown>
      const user = typeof item.user === 'string' ? item.user.trim().slice(0, SAMPLE_CHARS) : ''
      const reply = typeof item.reply === 'string' ? item.reply.trim().slice(0, SAMPLE_CHARS) : ''
      if (user && reply) samples.push({ user, reply })
      if (samples.length === SAMPLE_LIMIT) break
    }
  }
  return { name, tagline, systemPrompt, samples }
}

/**
 * Drafts a persona from `idea` on the given model (spec 20). With `current` (spec 25), the idea
 * is treated as a change request against that existing draft, so one-line revisions like
 * "make him older" work without retyping the persona. With `webSearch`, the provider's
 * web search runs server-side and its results reach the model as attachments, so real people
 * come out current. Throws `DraftParseError` when the reply cannot be read; other errors come
 * from the request itself (describe them with `describeChatError`).
 */
export async function generatePersonaCard(params: {
  model: LanguageModel
  idea: string
  /** The existing draft to revise, when the fields already hold one (spec 25). */
  current?: PersonaDraft | null
  provider: ProviderId
  webSearch: boolean
  signal?: AbortSignal
}): Promise<PersonaDraft> {
  const { system, prompt } = buildDraftPrompt({
    idea: params.idea,
    current: params.current,
    webSearch: params.webSearch,
  })
  const { text } = await generateText({
    model: params.model,
    system,
    prompt,
    ...(params.webSearch
      ? { providerOptions: webSearchProviderOptions(params.provider) }
      : {}),
    maxOutputTokens: 1200,
    // Like the chat pipeline: surface the first failure instead of retrying on the user's key.
    maxRetries: 0,
    abortSignal: params.signal,
  })
  const draft = parsePersonaDraft(text)
  if (!draft) throw new DraftParseError()
  return draft
}
