import type { ReplyUsage } from '#/lib/chat'
import type { ModelRef } from '../personas'
import { parseModelRef } from '../personas'

/** One piece of message content. Only text exists today; the shape leaves room for attachments. */
export type MessagePart = { type: 'text'; text: string }

export type MessageRole = 'user' | 'assistant'

/** A single message in a chat. Mirrors the `messages` table. */
export type Message = {
  id: string
  chatId: string
  role: MessageRole
  text: string
  createdAt: string
  /** Token usage of the response, on the final bubble of an assistant reply (spec 11). */
  usage?: ReplyUsage | null
  /** The message this one replies to, when sent as a quote (spec 19). */
  replyToId?: string | null
  /** The model that wrote it (assistant messages), for per-response cost estimates (spec 19). */
  model?: ModelRef | null
}

/** Reads the `model` column. Anything malformed becomes `null` (spec 08). */
export function parseMessageModel(raw: string | null | undefined): ModelRef | null {
  return parseModelRef(raw)
}

/** Reads the `usage` column. Unknown or malformed content yields `null`. */
export function parseUsage(raw: string | null | undefined): ReplyUsage | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const numeric = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)
    const { inputTokens, outputTokens } = value as Record<string, unknown>
    return { inputTokens: numeric(inputTokens), outputTokens: numeric(outputTokens) }
  } catch {
    return null
  }
}

/** Serialises text into the `parts` column format. */
export function encodeParts(text: string): string {
  const parts: Array<MessagePart> = [{ type: 'text', text }]
  return JSON.stringify(parts)
}

/** Reads the text out of a `parts` column. Unknown or malformed content yields an empty string. */
export function decodeParts(raw: string): string {
  try {
    const parts: unknown = JSON.parse(raw)
    if (!Array.isArray(parts)) return ''
    return parts
      .filter((p): p is MessagePart => p?.type === 'text' && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
  } catch {
    return ''
  }
}
