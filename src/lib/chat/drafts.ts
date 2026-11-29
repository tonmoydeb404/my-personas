/**
 * Per-chat composer drafts (spec 33): unsent text lives in `localStorage` so a refresh,
 * crash or mis-navigation never costs the user a typed message. One short string per chat,
 * written synchronously from the change handlers — an effect-based save would race when the
 * chat changes mid-render. All storage access is guarded: private modes and quota errors
 * degrade to "no persisted draft" rather than breaking the composer.
 */

const PREFIX = 'persona:chat-draft:v1:'

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** The stored draft for a chat, or `null` when there is none or storage is unavailable. */
export function readChatDraft(chatId: string): string | null {
  try {
    return storage()?.getItem(PREFIX + chatId) ?? null
  } catch {
    return null
  }
}

/**
 * Stores the draft for a chat. An empty string removes the key, so a sent message leaves
 * no residue; best-effort by design — a failed write only costs persistence.
 */
export function writeChatDraft(chatId: string, text: string): void {
  try {
    const store = storage()
    if (!store) return
    const key = PREFIX + chatId
    if (text) store.setItem(key, text)
    else store.removeItem(key)
  } catch {
    // Private mode or quota exceeded: the draft then lives in component state only.
  }
}

/** Drops the stored draft (send succeeded, or the chat was deleted). */
export function clearChatDraft(chatId: string): void {
  writeChatDraft(chatId, '')
}
