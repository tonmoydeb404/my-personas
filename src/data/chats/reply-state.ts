import { useSyncExternalStore } from 'react'
import type { ChatError } from '#/lib/chat'

/**
 * Reply state, per chat (spec 40). Lives outside React so a reply survives leaving the chat:
 * the store is what `Conversation` subscribes to for the typing indicator and the retry
 * notice, and the runner is what writes it. Phases:
 *  - `reading`: the persona is "reading" the user's message (spec 35 beat), nothing shown yet;
 *  - `typing`:  the typing indicator;
 *  - `failed`:  the reply failed; the state persists until the next reply for that chat, so
 *               re-entering the chat still offers the retry.
 * A finished or replaced reply clears its entry — an absent state is `idle`.
 */
export type ChatReplyState = { phase: 'reading' } | { phase: 'typing' } | { phase: 'failed'; error: ChatError }

type Listener = () => void
type Snapshot = Readonly<Record<string, ChatReplyState>>

/** Creates the plain subscribe/snapshot store (testable without React). */
export function createReplyStore() {
  let snapshot: Snapshot = {}
  const listeners = new Set<Listener>()
  const emit = () => listeners.forEach((listener) => listener())
  return {
    subscribe(listener: Listener): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: (): Snapshot => snapshot,
    set(chatId: string, state: ChatReplyState) {
      if (snapshot[chatId] === state) return
      snapshot = { ...snapshot, [chatId]: state }
      emit()
    },
    clear(chatId: string) {
      if (!(chatId in snapshot)) return
      const next = { ...snapshot }
      delete next[chatId]
      snapshot = next
      emit()
    },
  }
}

/** The app-wide reply store. Module-level on purpose: replies outlive every component (spec 40). */
export const replyStore = createReplyStore()

/** The reply state of one chat, or `undefined` when idle. */
export function useChatReplyState(chatId: string): ChatReplyState | undefined {
  return useSyncExternalStore(replyStore.subscribe, () => replyStore.getSnapshot()[chatId])
}
