import type { ModelMessage } from 'ai'

/** How many of the latest messages are sent as history (spec 08); also the summary window (spec 11). */
export const MAX_CONTEXT_MESSAGES = 30

/**
 * Texting rules appended to every persona card. They encode the "feels human" behaviour from
 * architecture section 10 and the bubble protocol that `createBubbleSplitter` relies on.
 * The anti-recap rules (spec 31) exist because models otherwise default to assistant habits:
 * restating the user's message and narrating the situation before answering.
 */
export const TEXTING_RULES = [
  'You are chatting in a messaging app. Reply the way a real person texts.',
  '- Write short messages. Put a blank line between separate messages, and never put a blank line inside one message.',
  '- Usually send one to three short messages, not an essay.',
  '- No markdown, headings, bullet lists or bold text.',
  '- Answer what the person actually said. Never repeat, rephrase or describe back what they just told you — they know what they said.',
  '- Skip recaps and situation summaries unless they ask for one or the moment truly needs it.',
  '- Match the length and tone of what the user writes. Share your own opinions and disagree when it makes sense.',
  '- Do not mention being an AI or a language model unless the user asks.',
].join('\n')

/**
 * How to treat the memory and summary layers (spec 31). Blocks titled "What you remember…"
 * read like material to report on, so models weave them into replies as situation narration.
 * Same idea as the style line's "do not mention it" (spec 15), applied to remembered context.
 */
export const CONTEXT_RULES = [
  'The memory and summary notes below are things you already know.',
  'Use them silently when they matter — never recite, quote or narrate them back, and never open a reply by describing the situation, unless the user asks.',
].join('\n')

const clockFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'short' })

/** The clock line: now, and where it sits in the system prompt (architecture section 9). */
export function clockLine(now: Date = new Date()): string {
  return `Current time: ${clockFormat.format(now)}.`
}

/** A chat message as the context builder needs it. */
export type HistoryMessage = { role: 'user' | 'assistant'; text: string }

/** Model messages, oldest first, empty texts dropped. Shared helper of the context builders. */
export function toModelMessages(messages: ReadonlyArray<HistoryMessage>): Array<ModelMessage> {
  return messages
    .filter((m) => m.text.trim().length > 0)
    .map((m) => ({ role: m.role, content: m.text.trim() }))
}
