# 05 · Personas and chats on real data

> Status: done · Depends on: 01, 03, 04 · Last updated: 2026-11-28

## Goal
Replace the mock data with Appwrite. A signed-in user can create and edit personas, start chats with them, send messages, and see everything persist and stay in sync across tabs and devices. Replies are still canned placeholders (the AI call is a later spec), but they are stored as real messages.

## Scope
**In:**
- Persona create and edit (name, tagline, persona card/system prompt).
- Chats per persona: create, list, auto-title from the first message, last-message preview.
- Messages: list, append (user and canned assistant), persisted as rows.
- Live sync through Appwrite Realtime.
- Loading, empty and not-found states; removal of `src/lib/mock.ts`.

**Out (deliberately):** persona delete/archive/pin UI, avatar upload, model/voice settings, unread tracking, loading older messages, real AI replies, vault and provider keys.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| New `src/data/` layer: types, repositories (Appwrite calls) and TanStack Query hooks, per domain (`personas`, `chats`, `session`, `sync`) | Features need the same data (the persona list previews the latest chat; chats need persona info). A lower layer avoids features importing each other in a cycle | Repositories inside each feature |
| Layering: `routes -> features -> data -> lib`; `components` is shared and imports nothing above it | Keeps dependencies one-directional | Free-for-all imports |
| TanStack Query for server state, one `QueryClient` per router, provided through the router's `Wrap` | Caching, loading/error states and invalidation for free; matches architecture section 2 | Hand-rolled state |
| Realtime events only **invalidate** queries; they never patch the cache | Simple and correct. Our own writes also trigger an event and a harmless refetch | Patching the cache from event payloads |
| Avatar color is derived from a seed (the persona id) inside `Avatar`, not stored | No schema change; stable per persona | A `tint` column |
| Message text is stored as `parts` JSON (`[{"type":"text","text":"..."}]`) | Matches architecture section 5 so attachments/tool parts can be added later without a migration | Plain text column |
| Latest 200 messages per chat (query ordered desc, then reversed) | Appwrite list queries default to 25 rows; most-recent-first is the correct truncation | Oldest-first with a limit |
| A chat is auto-titled from its first user message | Better than every chat being "New chat" | Asking the user to name chats |
| `CurrentUserProvider` in `src/data/session` | Repositories need the user id for `userId` and owner permissions | Passing the user through every call |
| `/app/personas/new` and `/app/$personaId/edit` are static routes beside the dynamic ones | TanStack ranks static segments above `$personaId`/`$chatId` | Query params |

## Design
- Rows are always created with `ownerPermissions(userId)` (spec 04).
- Query keys: `['personas', 'list']`, `['chats', 'list']`, `['messages', chatId]`.
- Sending: write user message row -> update chat preview/time (and title if still "New chat") -> after a short delay write canned assistant rows with a typing indicator. The AI pipeline (architecture section 8) replaces the canned step later.
- Realtime: one `Realtime` subscription to the `personas`, `chats` and `messages` row channels, opened in the app shell and closed on unmount (cancel-safe under React StrictMode).
- Time display uses `Intl.DateTimeFormat`; list rows show time today, weekday this week, date otherwise.

## How it was built
- **`src/lib/`:** `query-client.ts` (QueryClient factory), `format-time.ts` (`formatMessageTime`, `formatListTime`, `formatDayLabel` via `Intl`), `appwrite/realtime.ts` (`subscribeToTables`). `mock.ts` was deleted.
- **`src/data/`** (new layer): `session` (`CurrentUserProvider`, `useCurrentUser`), `personas` (type, repository, hooks), `chats` (chat and message types, two repositories, hooks), `sync` (`useRealtimeSync`). Import everything from `#/data`.
- **`src/router.tsx`:** wraps the app in `QueryClientProvider` through the router's `Wrap`.
- **UI:** `PersonaSidebar`/`PersonaList` list real personas (the mobile list previews each persona's latest chat); `SessionList` lists and creates chats; `Conversation` loads messages, sends, and stores canned replies; `Bubble` moved to `message-bubble.tsx`; new `PersonaForm`; new shared `StatusPane`. `Avatar` now derives its tint from a seed.
- **Routes:** `app.personas.new.tsx`, `app.personas.$personaId.edit.tsx`; the persona and chat routes load through hooks and show loading and not-found states. The edit route is under `/app/personas/...` (not `/app/$personaId/edit`) so the sessions column is not rendered beside the form on mobile.
- **Focus ring:** the global `:focus-visible` rule now sits in `@layer base`, so inputs can opt out with `outline-none` and let their container show the ring (`focus-within`).
- Removed the fake "Archived 0" row and the static unread badges until those features exist.

## Acceptance
Verified on 2026-11-28 against the live Appwrite project:
- **Permissions and schema (script, two temporary users):** every row shape the repositories write is accepted; user B cannot read (404), update (401) or delete (401) user A's persona, chat or message rows, and B's list queries return nothing for A's chat. One assumption was wrong and corrected: a row created without permissions is still readable by its creator.
- **UI (real Chrome via browsermcp, owner's account):** create persona, redirect to its chats, create a chat, send a message with Enter, canned replies stored, chat auto-titled and previewed, edit persona (form prefilled, saved), reload keeps everything and the session. Live sync: a message inserted from outside the app appeared in the open tab without a reload. Phone width: persona list previews the latest chat.
- All test data and temporary users were deleted afterwards.
- `npx tsc --noEmit`, `pnpm lint` and `npx vite build` pass.

## Follow-ups
Delete/archive/pin personas (needs cascade delete of chats and messages), load earlier messages, unread counts, pagination beyond 100 personas / 200 chats, edit and delete messages.
- Production: the Appwrite SDK warns that it uses localStorage for the session because the API is on a third-party domain. Serving Appwrite from a custom domain would use cookies and be more robust on Safari (decide before launch).
- In development, the TanStack devtools button overlaps the Send button in the bottom-right corner (dev only).
- The console hydration warning in your browser comes from extensions (Grammarly, ColorZilla) editing `<body>`, not from the app.
