/** A chat session between the user and one persona. Mirrors the `chats` table. */
export type Chat = {
  id: string
  personaId: string
  title: string
  lastMessagePreview: string
  /** ISO timestamp of the latest message (or of creation, for an empty chat). */
  lastMessageAt: string
  unread: number
}

/** Title every chat starts with, replaced by the first user message. */
export const DEFAULT_CHAT_TITLE = 'New chat'

export const CHAT_TITLE_MAX = 40
export const PREVIEW_MAX = 120
