# 33 · Composer: emoji picker, no dead buttons, per-chat drafts

> Status: done · Depends on: 01, 16, 30 · Last updated: 2026-11-29

## Goal

The composer still feels unfinished: the desktop emoji button does nothing, a dead attach (paperclip) button sits next to it although chat has no upload feature, and any text typed but not sent is lost on every refresh. Fix all three so the composer behaves like a real chat app: emoji you can actually send, no buttons that lie, and an accidental refresh never costs you a typed message.

## Scope

**In:**
- A working emoji picker on the desktop composer (the phone composer keeps its space — phones already have emoji on the keyboard).
- Remove the attach button; chat has no file upload and none is planned (architecture section 18 keeps attachments out of scope).
- Persist the composer draft per chat in `localStorage`, restored on mount/chat switch, cleared on send, and cleaned up when a chat is deleted.

**Out (deliberately):** attachments (no upload pipeline exists), voice messages (the mic affordance is left alone — a future feature, not asked for), a mobile emoji picker, IndexedDB for drafts (overkill for short strings), draft persistence for the reply-quote chip.

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Use `frimousse` (headless, native-emoji picker; the base of shadcn's emoji picker) styled with Tailwind tokens | Owner asked for a library over a hand-kept list: full Unicode set, search, categories and skin tones for free, ~few KB of code; data is fetched once from the emojibase CDN and cached by the library | A hand-curated ~260 list (first attempt, dropped); the reui.io `emoji-picker` copy-in (100 KB source, needs `tabs`, `skeleton`, an icon placeholder from another registry, and fetches the same CDN data); `emoji-mart`/`emoji-picker-react` (heavier, own styling) |
| Panel is the app's shadcn `Popover` (Radix) | House style (conventions: use shadcn primitives, never hand-build); Radix already anchors to the trigger, flips at viewport edges and handles light-dismiss — exactly what modern-web-guidance `viewport-aware-dropdowns` demands of a tethered panel, without CSS anchor positioning (Limited availability, Firefox unsupported) | Native Popover API + CSS `position-area` (guide needs polyfills/`@supports` gates for broad support); manual positioning |
| Plain `type="button"` grid, **no** `role="menu"`, no `aria-haspopup="menu"` | The guide's mandatory distinction: those values promise a full ARIA menu keyboard contract we are not implementing | Role-labelling a simple emoji grid (invalid ARIA) |
| Insert at the last caret position (`onSelect`/`onChange` tracked), append when never focused; refocus the composer after a pick | Standard composer UX — inserting mid-sentence without jumping to the end | Append-only (cursor jumps to end mid-word) |
| Drafts in `localStorage`, key `persona:chat-draft:v1:<chatId>`, written on every change | Synchronous, survives refresh/crash instantly (the ask); one short string per chat | IndexedDB (async, needless); TanStack Query cache (memory-only, dies on refresh) |
| Write from the change handlers, not a `useEffect` on `[draft, chatId]` | An effect would race on chat switch (renders with the old draft under the new chat's key) | Effect-driven saves |
| Clear via the same helper on send; delete removes the key in `deleteChat` | One path, no orphaned keys | Separate clear calls sprinkled around |

## Design

```
lib/chat/drafts.ts        readChatDraft / writeChatDraft / clearChatDraft (try/catch, '' removes)
features/chat/emoji-picker.tsx  Popover trigger (aria-label "Emoji") + frimousse search + virtualized grid
conversation.tsx          insert at caret, updateDraft() persists, effect restores on chat.id change,
                          send clears, deleteChat removes the key
```

Draft flow: lazy `useState(() => readChatDraft(chat.id))` for first mount → `useEffect([chat.id])` restores on chat switch → `updateDraft(text)` on change/insert/send-clear/failed-send-restore → `deleteChat` calls `clearChatDraft`.

## How it was built

See Design. The trigger keeps the composer's existing classes (`size="icon-sm"`, `rounded-full`) and the addon keeps `max-sm:hidden` plus the baseline alignment padding the send button uses.

Known trade-off: the first open needs network for the emoji data (then cached); offline on a cold cache shows "Loading…". Self-hosting via frimousse's `emojibaseUrl` is the fix if that matters.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- Desktop: emoji button opens the panel above the composer (flips if clipped), search filters, picking inserts at the caret and the panel stays open for more.
- No attach/paperclip button remains in the composer.
- Type without sending → refresh → text is back. Send → key cleared. Delete chat → key cleared.
- Phones: composer unchanged (no emoji button, as before).

## Open questions / follow-ups

- Frequently-used ordering (needs per-user usage storage); self-hosting the emoji data for offline cold starts.
- Whether the mic button (voice messages) should also go or gain a "coming soon" tooltip — untouched here.
