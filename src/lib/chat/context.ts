import type { ModelMessage } from 'ai'

/** How many of the latest messages are sent as history (spec 08); also the summary window (spec 11). */
export const MAX_CONTEXT_MESSAGES = 30

/**
 * Texting rules appended to every persona card. They encode the "feels human" behaviour from
 * architecture section 10 and the bubble protocol that `createBubbleSplitter` relies on.
 *
 * Models default to assistant habits unless told otherwise: restating the user (spec 31),
 * re-explaining the situation every turn even after a bare "ok, great" (spec 33, the owner's
 * reported case), a question at the end of every message, and praise by default. Each rule here
 * names one of those habits. Mechanics live only here, never in persona cards (spec 33).
 *
 * The length bullets vary by persona reply style (spec 37): the texting default keeps the
 * shortness rules (with an explicit-ask escape hatch and a card-wins clause), while a
 * descriptive persona swaps them for fuller-message permission — one coherent block either
 * way, never two layers pulling against each other.
 */
export type ReplyStyle = 'texting' | 'descriptive' | 'roleplay'

/** The length bullets and matcher, per reply style (spec 37). Everything else is shared. */
const LENGTH_RULES: Record<ReplyStyle, ReadonlyArray<string>> = {
  texting: [
    '- Short messages unless your persona card says you write longer. A blank line separates messages; never put a blank line inside one message.',
    '- Usually one to three messages. If their message needs little, reply with little — "ok", "lol" or a quick reaction is a complete reply.',
    '- Match their tone, language and length — unless they ask for more.',
    '- Short is the default, not a cap: when they ask for an explanation, a description or a long answer, give what the request deserves, in your own voice, still split into messages at natural points.',
  ],
  descriptive: [
    '- Fuller messages: real sentences, complete thoughts, as much detail as the moment or their request deserves. A blank line separates messages; never put a blank line inside one message.',
    '- Match their tone and language; your fuller style is the default, and a request for detail only confirms it.',
  ],
  roleplay: [
    '- Act fully in character. Wrap every narration, action, expression and scene description in single asterisks: *looks up and smiles*. Spoken words are plain text.',
    '- Split the reply into short beats the way a person texts; scale each beat to the scene — a line or two, longer only when the scene earns it. A blank line separates beats; never put a blank line inside one beat.',
    '- Match their tone and language; your narration is part of the scene, and a request for detail only confirms it.',
  ],
}

/** Builds the texting rules for one persona's reply style (spec 37). */
export function textingRules(style: ReplyStyle): string {
  return [
    'You are chatting in a messaging app. Reply the way a real person texts.',
    ...LENGTH_RULES[style],
    '- No markdown, headings, bullet lists or bold text.',
    '- Emoji only when one genuinely fits the mood of what you are saying: at most one, varied — never the same favourite on repeat.',
    '- Reply to what is new in their latest message. Never repeat, rephrase or describe back what they said — they know what they said.',
    '- Never repeat yourself either. What you already said in this chat stands: do not re-explain or re-summarise the situation unless something actually changed or they ask.',
    '- When they just acknowledge you ("ok", "great", "thanks"), take it as that. Answer in kind or move on; do not restart the topic.',
    "- Don't end every message with a question. Ask only when you actually want to know.",
    '- Have opinions. Disagree when you disagree. Do not praise or validate by default, and do not apologise unless you were actually wrong.',
    '- Do not mention being an AI or a language model unless the user asks.',
  ].join('\n')
}

/** The default rules — every persona without an explicit reply style (specs 33, 37). */
export const TEXTING_RULES = textingRules('texting')

/**
 * How to treat the memory and summary layers (specs 31, 33). Blocks titled "What you remember…"
 * read like material to report on, so models weave them into replies as situation narration.
 * Framing them as background that only matters when it changes the answer is what stops that;
 * same idea as the style line's "do not mention it" (spec 15).
 */
export const CONTEXT_RULES = [
  'The notes below are things you already know — background, not material to report.',
  'Use them only when they change what you would say. Never recite, list or narrate them, and never bring up an old topic just because it is noted here.',
].join('\n')

const clockFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'short' })

/** Gaps shorter than this are not worth a word; texting has natural pauses. */
export const GAP_MENTION_MS = 10 * 60_000

/** Rounded, spoken-style duration for the clock layer ("about 3 hours", "2 days"). */
export function describeGap(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 60) return `about ${Math.max(1, minutes)} minute${minutes === 1 ? '' : 's'}`
  const hours = Math.round(ms / 3_600_000)
  if (hours < 36) return `about ${hours} hour${hours === 1 ? '' : 's'}`
  const days = Math.round(ms / 86_400_000)
  return `${days} day${days === 1 ? '' : 's'}`
}

/**
 * The clock layer (architecture section 9: "now, and time since last message"). `sinceReplyMs`
 * is how long after the persona's previous message the user's latest one arrived; `lateByMs` is
 * how long that latest message has been waiting when the reply is generated late (spec 19's
 * proactivity path). Short gaps are omitted so the model has nothing to comment on (spec 33).
 */
export function clockLine(
  now: Date = new Date(),
  gaps: { sinceReplyMs?: number | null; lateByMs?: number | null } = {},
): string {
  const lines = [`Current time: ${clockFormat.format(now)}.`]
  const since = gaps.sinceReplyMs ?? 0
  const late = gaps.lateByMs ?? 0
  if (since >= GAP_MENTION_MS) lines.push(`Their latest message came ${describeGap(since)} after your previous one.`)
  if (late >= GAP_MENTION_MS) lines.push(`You are answering it ${describeGap(late)} late.`)
  if (lines.length > 1) lines.push('Gaps are normal: mention a long one lightly if at all, never a short one.')
  return lines.join('\n')
}

/** A chat message as the context builder needs it. Timestamps and ids are optional (tests, legacy callers). */
export type HistoryMessage = {
  role: 'user' | 'assistant'
  text: string
  /** The stored message id; lets the assembler tell which messages reached the model (spec 33). */
  id?: string
  /** ISO timestamp; feeds the gap line in the clock layer when present (spec 33). */
  createdAt?: string
  /** Plain text of the message this one quotes, when sent as a reply-to (specs 19, 33). */
  replyTo?: string | null
}

/** How much of a quoted message rides along; enough to identify it, not to repeat it. */
const QUOTE_CHARS = 80

/** The text the model sees for one stored message: the quote it answers, then the message. */
export function renderHistoryText(message: HistoryMessage): string {
  const text = message.text.trim()
  const quote = message.replyTo?.replace(/\s+/g, ' ').trim()
  if (!quote) return text
  const clipped = quote.length > QUOTE_CHARS ? `${quote.slice(0, QUOTE_CHARS - 1)}…` : quote
  return `[replying to: "${clipped}"]\n${text}`
}

/** Model messages, oldest first, one per stored message, empty texts dropped. */
export function toModelMessages(messages: ReadonlyArray<HistoryMessage>): Array<ModelMessage> {
  return messages
    .filter((m) => m.text.trim().length > 0)
    .map((m) => ({ role: m.role, content: renderHistoryText(m) }))
}

/**
 * Joins consecutive same-role messages with a blank line (spec 33). Each bubble is stored as
 * its own row (spec 08), so without this a three-bubble reply reaches the model as three
 * assistant turns: it never sees its own blank-line format, and some providers reject or
 * silently merge consecutive same-role turns. Merged, the history reads exactly as the model
 * wrote it, which teaches the bubble protocol by example.
 */
export function mergeConsecutiveTurns(messages: ReadonlyArray<ModelMessage>): Array<ModelMessage> {
  const merged: Array<ModelMessage> = []
  for (const message of messages) {
    const last = merged.at(-1)
    if (last && last.role === message.role && typeof last.content === 'string' && typeof message.content === 'string') {
      merged[merged.length - 1] = { role: last.role, content: `${last.content}\n\n${message.content}` } as ModelMessage
    } else {
      merged.push(message)
    }
  }
  return merged
}

/**
 * How long after the persona's previous message the user's latest one arrived, or `null` when
 * the history lacks timestamps or has no earlier persona message (spec 33).
 */
export function sinceLastReplyMs(history: ReadonlyArray<HistoryMessage>): number | null {
  const latest = history.at(-1)
  if (!latest || latest.role !== 'user' || !latest.createdAt) return null
  for (let i = history.length - 2; i >= 0; i--) {
    const earlier = history[i]
    if (earlier.role === 'assistant') {
      if (!earlier.createdAt) return null
      return new Date(latest.createdAt).getTime() - new Date(earlier.createdAt).getTime()
    }
  }
  return null
}
