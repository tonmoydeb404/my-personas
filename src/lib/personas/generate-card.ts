import { generateText } from 'ai'
import type { JSONValue, LanguageModel } from 'ai'
import type { ProviderId } from '../providers'

/**
 * One-shot persona drafting (spec 20): the user describes a persona in a sentence and the
 * model writes the three fields a persona needs — `name`, `tagline` and the persona card.
 * Runs on the user's own connection exactly like a chat reply does; nothing is saved here.
 */

/** A persona the model drafted. Plain strings; the UI clamps them before applying. */
export type PersonaDraft = {
  name: string
  tagline: string
  systemPrompt: string
}

/** Thrown when the model's reply holds no readable persona JSON. */
export class DraftParseError extends Error {
  constructor() {
    super('The model did not return a usable draft.')
  }
}

const DRAFT_SYSTEM = `You draft personas for a texting app where each persona is a character who messages the user like a real person texting.

Reply with ONLY a JSON object — no markdown fences, no commentary — shaped exactly like this:
{"name": "...", "tagline": "...", "systemPrompt": "..."}

- "name": the persona's name, at most 40 characters.
- "tagline": one short line, under 80 characters, saying what the persona is.
- "systemPrompt": the persona card, 120 to 250 words, written as instructions in second person ("You are…", "You talk…").

The persona card must cover:
- Who the persona is: background, expertise, personality, and how they relate to the user.
- How they text: tone, typical message length, emoji and punctuation habits, in the language of the idea.
- These rules in plain words: send short natural messages, never lists or headings, hold opinions and disagree when it makes sense, and never say "As an AI" or mention being an AI unless directly asked.`

const WEB_SEARCH_RULE = `
Web results may be attached to this request. Ground the persona in verifiable, current facts about the person or character — their public voice, recent work, how they actually talk — instead of guessing from memory. Never invent events.`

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
 * types one). Returns `null` when nothing usable is there.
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
  return { name, tagline, systemPrompt }
}

/**
 * Drafts a persona from `idea` on the given model (spec 20). With `webSearch`, the provider's
 * web search runs server-side and its results reach the model as attachments, so real people
 * come out current. Throws `DraftParseError` when the reply cannot be read; other errors come
 * from the request itself (describe them with `describeChatError`).
 */
export async function generatePersonaCard(params: {
  model: LanguageModel
  idea: string
  provider: ProviderId
  webSearch: boolean
  signal?: AbortSignal
}): Promise<PersonaDraft> {
  const { text } = await generateText({
    model: params.model,
    system: params.webSearch
      ? `${DRAFT_SYSTEM}${WEB_SEARCH_RULE}`
      : DRAFT_SYSTEM,
    prompt: `The user's idea:\n${params.idea}\n\nDraft the persona. Reply with the JSON object only.`,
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
