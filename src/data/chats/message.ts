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
