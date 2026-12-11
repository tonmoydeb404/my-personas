# 40 · Background replies (the reply runner)

> Status: done (browser check pending) · Depends on: 08 (streaming chat), 11 (context), 14 (memory), 19 (lazy proactivity), 35 (presence beats) · Last updated: 2026-12-11

## Goal

Today, sending a message and then leaving the chat kills the reply: the whole pipeline (stream, pacing, storage, memory passes) lives inside the `Conversation` component, which aborts everything on unmount (`conversation.tsx`: `useEffect(() => () => abortRef.current?.abort(), [])`). The user sends "hi", taps into another chat, and that older conversation silently dies. This spec moves reply generation out of the view into a module-level **reply runner**, so a reply finishes no matter where the user navigates — and even while the tab is hidden (app minimized). It also widens lazy proactivity (spec 19) from "catch up when you reopen *that* chat" to "catch up anywhere in the app", which is what makes the notifications of spec 41 meaningful.

## Scope

**In:**

- A per-chat reply runner that owns generation, bubble pacing, storage, and the summary/memory passes (architecture sections 8–11), independent of any mounted component.
- New abort rules: only explicit actions abort (double-texting the same chat, retry, chat deleted/archived). Leaving a chat does not.
- Bubble pacing collapses to zero while `document.hidden`.
- Reply failure state survives navigation (re-entering the chat shows the retry notice).
- A catch-up sweep on app open (vault unlocked): every chat whose last message is an unanswered user message past `shouldAnswerLate` gets its reply in the background.

**Out (deliberately):**

- Generating while the app or tab is **closed**. Impossible client-side: the model call needs the plaintext key, which only exists in a running, unlocked browser (architecture section 6, stated trade-off). The catch-up sweep is the answer for closed-app gaps; real server-side generation stays out of scope.
- OS push notifications (spec 41 covers what is possible while the page is alive).
- A cross-device generation lock. Replies are started by explicit user action or by the sweep; two devices sweeping the same chat at the same instant is rare, and the worst case is the persona sending its reply twice. Accepted (see decisions).

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| The runner is a module-level singleton in `data` (`src/data/chats/reply-runner.ts`), not a hook or context | Generation is domain work, not view state. Conventions: `data` may import `lib`; it is the only layer that already owns repositories (`appendMessage`, `touchChat`, memory/summary writes). | Keeping it in `features/chat` and hoisting with context — dies with the provider tree, and pulls `lib` orchestration into UI code. |
| One in-flight reply per chat, keyed by `chatId`; independent chats run in parallel | Matches texting reality: leaving chat A to message B must not pause A. Cross-chat sending never aborts anything. | A single global queue that serialises replies — an unrelated chat's reply would wait behind a slow model. |
| Leaving a chat does not abort; explicit actions do (double-text same chat per spec 35, retry, chat deleted/archived, sign-out/vault lock) | The whole point of the spec. Sign-out aborts so a reply never runs for a logged-out session with no vault. | Also aborting on `visibilitychange` to save tokens — hidden ≠ gone; the stream itself is not throttled, only timers are (handled separately). |
| Pacing delays collapse to zero when `document.hidden` | Background tabs clamp `setTimeout` (Chrome intensive throttling: once a minute after a few minutes hidden). Bubbles would trickle in over minutes; nobody is watching, so store them as they stream. | Wall-clock catch-up pacing (schedule at `t0+delay`, write when due) — more machinery for a case no one sees. |
| Failure state lives in the runner per chat (`{ chatId: ChatError }`), surfaced by `Conversation` on mount | A failed reply while the user is elsewhere must still be retryable when they come back. Today it vanishes with the component. | Toasting errors for chats the user left — noisy; the in-app notification (spec 41) says enough. |
| Sweep answers only threads whose last message is a user message past the existing `shouldAnswerLate` threshold (spec 19's predicate), one per chat, marked by the same per-chat dedupe | Nothing is invented: the persona only completes replies it owes. Reuses the late-by prompt layer so it says "just saw this" naturally. | Sweeping all idle chats with generic proactive pings — architecture section 6 explicitly rejects server-initiated proactivity; this stays "finish what was asked". |
| No cross-device lock for the sweep; dedupe per tab only | Both devices must be freshly opened within the same seconds-long window for a double reply; the memory pass (spec 14) keeps its lock because it fires constantly, not because races are likely. | A `replyLockUntil` field like `memoryLockUntil` — schema change plus stale-lock handling (crashed tab never answers) for a rare cosmetic duplicate. |
| The runner gets the `QueryClient` at registration time (app shell), and updates the message list cache the way `useAppendMessage` does today; realtime invalidation stays as the safety net | Mounted views must not flash through a refetch for bubbles they can see being stored. The cache write already exists as hook code; it moves behind a small adapter. | Relying on realtime invalidation alone for own writes — the comment in `use-realtime-sync.ts` accepts redundancy elsewhere, but a visible stream should not visibly re-fetch per bubble. |

## Design

**Runner state** per chat, exposed through a subscribe/snapshot store (`useSyncExternalStore`):

```
idle → reading (reading beat, spec 35) → typing (per bubble) → idle
                                          ↘ failed (ChatError, retryable)
```

`Conversation` subscribes for the typing indicator, the error notice and the read ticks (it already derives ticks from `typing`); drafts, composer, scroller, reply-to and swipe stay in the component. `send()` becomes: append the user message (hook stays), then `runner.send(chat, persona, history)`.

**Runner flow per reply** (moves `runReply` + `runSummaryPass` + `runMemoryPass` out of `conversation.tsx` nearly as-is):

1. Resolve model and read the key once (vault already unlocked — callers gate on `canReply`).
2. Assemble context from repositories (fresher than the query cache a component would pass in) with the memory/embedding/style layers exactly as today (specs 14, 15, 18, 33).
3. Stream bubbles; pace each with the reading beat / typing delay unless `document.hidden`; append each finished bubble via `appendMessage` and update the chat row (`touchChat`).
4. On success run the summary and memory passes; on abort (double-text) keep spec 35's semantics: the replacing reply covers the whole thread.
5. Emit state transitions; store/clear the per-chat error.

**Catch-up sweep** (`runner.sweep()`), called once after vault unlock in the app shell:

- `listChats()` + personas; for each chat whose last message is a user message past `shouldAnswerLate`, run the spec 19 proactivity path (late-by prompt) through the same runner, sequentially (one at a time) so opening the app after a weekend does not fire ten model calls at once.
- Sweep replies are ordinary runner replies: they notify like any other (spec 41), and they do not run for chats already generating.

**Vault auto-lock mid-reply:** the key was read at reply start and stays in scope for that one request — consistent with the threat model (a locked vault blocks *new* requests). No change.

## How it was built

- **`src/data/chats/reply-runner.ts`** — the module-level runner: `reply()` (one generation per chat, replaces an in-flight one via abort + settle), `abortReplyAndWait()` (the send path cuts short before the user message lands, keeping bubble order right), `cancelReply()`/`cancelAllReplies()` (chat deleted, sign-out), `isReplyRunning()` (dedupe), `backgroundPasses()` (summary + memory passes, memory-only for the on-open catch-up), `sweepReplies()` (sequential catch-up), `registerReplyCache()` (the app shell hands over the query client; stored bubbles mirror into the message-list cache exactly like `useAppendMessage`, so a mounted thread never refetches per bubble).
- **`src/data/chats/reply-state.ts`** — the per-chat reply store (`reading`/`typing`/`failed`) with `useChatReplyState`; `failed` persists until the chat's next reply, so re-entering shows the retry notice.
- **`src/data/chats/sweep.ts`** — pure `selectSweepTargets` (last stored message is the user's, past the 5-minute threshold, persona not archived) plus `findSweepCandidates` (only idle chats are queried, one "latest user message" row per chat, in rate-limit-paced batches like `deleteChatRows`). A chat counts as answered when `lastMessageAt` no longer matches that user message's timestamp.
- **`src/data/chats/message-repository.ts`** — `listLastUserMessage(chatId)` for the sweep, one row.
- **`src/data/memories/embed-slot.ts`** — `embedWithPersonaSlot`/`convergeEmbeddings`/`embedderIdFor`, shared by the runner (reply-time query embedding, pass-time convergence) and the chat's on-open convergence.
- **`src/lib/chat/pacing.ts`** — `wait` (abortable) and `paceMs` (collapses to zero when `document.hidden` or reduced motion), with tests.
- **`src/features/chat/conversation.tsx`** — pipeline removed (−355 lines); it now owns only the view and calls `startReply` (the runner), subscribes to `useChatReplyState`, aborts via `abortReplyAndWait` in `send()`, and keeps the on-open effects (catch-up passes, convergence, style refresh). The unmount-abort effect is gone.
- **`src/routes/app.tsx`** — after vault unlock: `registerReplyCache` + one `sweepReplies`.
- **`src/data/chats/chat-queries.ts`** — `useDeleteChat` cancels the chat's reply first. **`src/features/auth/use-sign-out.ts`** — `cancelAllReplies()` before sign-out.

Decisions refined while building:

- The chat-open lazy proactivity (spec 19) **stays**, routed through the runner and skipped when a reply is already running; the sweep covers app-open, this covers a late thread opened mid-session. Both paths dedupe.
- A session-level `memoryCursors` map remembers cursors our own passes advanced, so the next pass in a session never re-reads a window because the caller's `chat` row was stale.
- The sweep resolves "did the user speak last" by comparing the latest user message's timestamp with `chats.lastMessageAt` (5 s tolerance) — no schema change.

## Acceptance

- Send in chat A, immediately open chat B: A's reply still arrives (visible in the session list preview and, on return, in the thread) — no duplicate bubbles, cursor/read state consistent.
- Send, minimise the tab, wait: bubbles are stored without waiting on throttled timers; returning shows the full reply.
- Double-text in the same chat mid-reply still cuts the previous reply short at its current bubble (spec 35 unchanged).
- Leave mid-reply while it will fail (bad key): returning to the chat shows the retry notice; other chats unaffected.
- Open the app with an unanswered "hi" from hours ago (chat never reopened): the sweep generates the reply in the background without visiting the chat.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (200), `npx vite build` — all pass.

## Open questions / follow-ups

- Should leaving a chat mid-*user-message* (append failed) keep the failed send marker? Today it vanishes too — likely covered by keeping `sendFailed` in the runner as well.
- If the sweep feels too eager, a Settings switch ("catch up on replies when I open the app") is the escape hatch; default on.
- Browser check pending: two-device sweep timing, hidden-tab pacing on real Chrome (intensive throttling), a long weekend sweep over many idle chats.
