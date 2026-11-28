/** A chat session between the user and one persona. Mirrors the `chats` table. */
export type Chat = {
  id: string
  personaId: string
  title: string
  lastMessagePreview: string
  /** ISO timestamp of the latest message (or of creation, for an empty chat). */
  lastMessageAt: string
  unread: number
  /** Last message id already processed by a memory pass (spec 14). */
  memoryCursor: string | null
  /** ISO expiry of the pass lock another device may hold (spec 14). */
  memoryLockUntil: string | null
}

/** Title every chat starts with, replaced by the first user message. */
export const DEFAULT_CHAT_TITLE = 'New chat'

export const CHAT_TITLE_MAX = 40
export const PREVIEW_MAX = 120
