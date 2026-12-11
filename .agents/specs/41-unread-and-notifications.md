# 41 · Unread counts and notifications

> Status: planned · Depends on: 40 (background replies) · Last updated: 2026-12-11

## Goal

A message can now land anywhere (spec 40): a reply finishing in a chat the user left, a catch-up reply from the sweep, a message written on another device arriving over Realtime. None of that is visible today — the `chats.unread` field is rendered in the persona list and mobile app bar but **nothing ever increments it**, and there is no signal at all when the app is minimised. This spec wires unread counters, an in-app "new message" toast for other chats, and browser/system notifications through the existing service worker while the tab is hidden.

## Scope

**In:**

- `chats.unread` becomes real: incremented when an assistant bubble lands in a chat that is not the active conversation here, reset when the chat is opened or is actively receiving on screen.
- An in-app toast ("Maya · new message" with a short preview) for messages arriving in non-active chats, deep-linking to `/app/$personaId/$chatId`.
- Browser notifications via the service worker (`registration.showNotification`) when the page is hidden, permission-gated; click focuses the app and opens the chat.
- Document-title unread badge while hidden (`(3) My Personas`).
- Settings toggle for notifications plus the permission request UX.

**Out (deliberately):**

- OS push while the app is **fully closed**. There is nothing to notify about: the reply is generated client-side (architecture principle 1), so a closed app means no reply exists yet; the catch-up sweep (spec 40) answers when the user returns. A server-sent push would also need Appwrite Functions, which architecture section 18 keeps out of scope. Revisit only if the owner accepts a server component.
- Email digests, per-persona mute levels, lock-screen privacy settings (body vs. name-only) — follow-ups once the base lands.

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Unread truth: the device storing the bubble writes `unread = chatVisibleHere ? 0 : unread + 1`; opening the chat resets to 0 | The storing device is the only one that knows a bubble just arrived; realtime then carries the count everywhere. Reset-on-open is what WhatsApp does; last-write-wins across devices is harmless here. | Deriving unread from message reads client-side — needs a per-device read cursor (new table) for something one integer field already does. |
| Reset unread on conversation mount **and** keep it 0 while bubbles stream into the visible chat | Reading the chat is the only reset trigger; a reply landing while you watch must not mark the chat unread. | Resetting on a timer or on scroll-to-bottom — fragile and surprising. |
| In-app toast fires only for non-active chats, from a realtime messages subscription (not from runner events) | The toast must also work for messages written on another device; realtime is the one source that covers both. The runner path already lands as a message event. | Listening to runner state — misses cross-device messages, duplicates the realtime path. |
| System notifications go through the service worker registration, not the page `Notification` constructor | Works while the page is hidden on desktop and as a system notification on installed Android PWAs; `sw.js` already exists and is registered (spec 17). Extends the worker without changing its cache rules. | Page-side constructor — throttled/hidden pages still can show it, but installed-PWA behaviour is inconsistent and there is no click-when-closed path. |
| Permission is requested from a Settings toggle, with a soft prompt offered after the user's first delivered reply — never on page load | Browsers downgrade sites that prompt on load; users deny blind prompts. Asking right after the app proved its value is the standard acceptance pattern. | Prompting at sign-in or first send. |
| Notify only when the bubble arrives while `document.hidden` **or** another chat is active; tag notifications per chat and update (coalesce) instead of stacking | One reply = one notification, even for a five-bubble answer; watching the chat must never beep at you. | A notification per bubble; or notifying for the active chat "so you don't miss it". |
| Click handling: `notificationclick` focuses an existing client and postMessages it to navigate via the router; opens a new client with the chat URL as fallback | Keeps the SPA state (vault session!) alive. Opening a fresh page also works — the vault re-unlocks from IndexedDB or asks — but focusing is the better path. | Always opening a new page — an extra unlock prompt for an app that was already running. |
| Toast/notification body carries the message text truncated; persona name as title | Matches chat-app expectations. If privacy concerns arise later, "name-only" becomes a setting (listed as follow-up, not built now). | Hiding bodies behind a setting from day one — unvalidated complexity. |

## Design

**Unread wiring** (small, repository-level):

- `touchChat` gains an `unread` field alongside the preview update (one row write, no second round-trip); `appendMessage`'s caller passes `chatVisibleHere`.
- `Conversation` calls `setChatUnread(chat.id, 0)` on mount; the runner calls `touchChat` with `unread + 1` for every stored bubble when the chat is not visible on this device.
- Session list and mobile app bar already render `chat.unread` — no UI change needed there.

**Notification coordinator** (`src/features/notifications/`, wired in the app shell):

- Input: realtime message events filtered to `role === 'assistant'`; resolves the persona (cache) for the title, previews the text.
- Three escalation levels, mutually exclusive per event: active chat → nothing; page visible, other chat → toast; page hidden → SW notification (+ title badge). Toasts dismiss after a few seconds; the title badge resets when the page becomes visible.
- Settings toggle persists in `profiles.settings` (field already a JSON bag); when unset and the first reply delivers, show the soft prompt card (inline, dismissible) rather than a browser dialog.

**Service worker additions** (`sw.js`, still deliberately small):

- `push`-less: only `notificationclick` (focus + navigate) and a tiny `message` listener for `show-notification` requests from the page. No push handler until server push is ever revisited.

**CSP/headers:** notifications need no policy change (`permissions-policy` stays camera/microphone/geolocation; Notification is prompt-governed).

## How it was built

Not built yet. Expected touch points: `src/data/chats/chat-repository.ts` + `chat-queries.ts` (unread writes), `src/features/chat/conversation.tsx` (reset on mount, "visible here" answer for the runner), new `src/features/notifications/` (coordinator, toast, soft prompt, settings toggle in `app.settings.index`), `public/sw.js` (click handling), `sw` registration untouched (prod-only, as today).

## Acceptance

- Reply lands in chat B while the user is in chat A: A shows the unread badge in the session list and app bar, one toast appears, tapping both deep-links correctly; unread resets on opening B.
- Five-bubble reply into a hidden-tab chat: exactly one system notification after granting permission; clicking it focuses the app and opens the chat; title shows `(1)` while hidden and clears on return.
- With permission denied: badges and toasts still work, no browser errors.
- Messages arriving in the chat currently on screen never toast, never notify, never bump unread.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass; notification behaviour checked in a real browser (and an installed PWA on a phone).

## Open questions / follow-ups

- Per-persona notification mute (a noisy persona can be silenced) — natural first follow-up.
- "Name-only" lock-screen previews if the owner wants them.
- Server-side push stays a documented non-goal (architecture §18) unless the owner re-opens the no-server principle.
