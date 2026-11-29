# 28 · Persona archive and delete

> Status: done (browser check pending) · Depends on: 05, 13, 14, 15, 22 · Last updated: 2026-11-29

## Goal
A user can retire a persona without losing it (archive) or remove it and all of its data for good (delete). Chat delete already ships (spec 13); this covers the persona-level actions that spec 05 left as follow-ups.

## Scope
**In:** archive/unarchive a persona; delete a persona with a full cascade (chats → messages/summaries/chat memories via `deleteChat`, persona-scope memories, style card, avatar file, persona row); archived personas kept reachable but out of the main lists; confirm dialogs.
**Out (deliberately):** chat delete (exists, spec 13), pin/unpin UI (schema supports it, no demand yet), mobile context menus on list rows, archived-chat browsing UI.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Archive/delete controls live on the edit page (`/app/$personaId/edit`) | One place for desktop and mobile; the 72px rail has no room for per-row menus and both actions are rare | Rail hover menus, swipe actions |
| `deletePersona` reuses `deleteChat` per chat | One cascade implementation for messages/summaries/chat memories, already throttled for Appwrite's rate limit (spec 13) | A second bulk-delete implementation keyed on `personaId` |
| Persona row is deleted last | Same retry-ability as chat delete: if a step fails, the persona is still listed and delete can be retried | Parent first |
| `deletePersona(id, userId)` takes the user id | `style_cards` has no single-column index on `personaId`; the usable index is `(userId, personaId)` (see `getStyleCardRow`) | Filtering by personaId alone (400) |
| Desktop rail keeps archived personas visible, dimmed, after a divider | Otherwise an archived persona is unreachable on desktop (the rail is the only nav to `/app/$personaId`) | Hiding them entirely; a settings page listing archives |
| Mobile list gets an "Archived" filter chip; All/Unread/Pinned exclude archived | Matches the existing `ToggleGroup` filter row; archived rows stay tappable and editable | A separate archived screen |
| `Persona` gains `archived: boolean` | The UI needs it without re-reading rows | Components reading the raw row |
| Delete invalidates personas/chats/memories/style-cards caches | Deleted chat ids aren't tracked client-side, so broad invalidation replaces `removeQueries` | Per-key removal like `useDeleteChat` |

## Design
- `setPersonaArchived(id, archived)` — a one-column `updateRow`.
- `deletePersona(id, userId)`: fetch persona row → delete each chat of the persona via `deleteChat` → persona-scope memories (`scope: 'persona'`, `scopeId`) → style cards (`userId` + `personaId`) → `deleteAvatarImage(avatarId)` (idempotent, spec 22) → persona row. Throttled batch deletes (3 at a time, 600 ms pauses) mirror spec 13 to stay under Appwrite Cloud's rate limit; a persona with hundreds of messages takes a while, and the pending dialog reflects that.
- UI states: the edit header shows an `Archived` badge when archived; the manage section has Archive/Unarchive and a destructive Delete with an `AlertDialog` ("…and all of their chats and messages will be removed. This can't be undone."), mirroring the chat delete dialog. Delete navigates to `/app`.

## How it was built
- `src/data/personas/persona.ts`: `Persona.archived`.
- `src/data/personas/persona-repository.ts`: `archived` in `toPersona`; `setPersonaArchived`; `deletePersona` + throttled `deletePersonaScopeMemories` / `deleteStyleCards` helpers; imports `deleteChat` (chats) and `deleteAvatarImage` (`#/lib/appwrite`).
- `src/data/personas/persona-queries.ts`: `useArchivePersona`, `useDeletePersona` (broad invalidation on delete).
- `src/features/personas/persona-manage-section.tsx` (new): archive button + delete dialog used by the edit page.
- `src/features/personas/persona-edit-page.tsx`: `Archived` badge + manage section under the form.
- `src/features/personas/persona-sidebar.tsx`: archived group after a divider, dimmed.
- `src/features/personas/persona-list.tsx`: `archived` filter chip; non-archived views exclude archived personas.

## Acceptance
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (138 passed), `npx vite build` pass on 2026-11-29. **Verified.**
- Browser (pending): archive a persona → it leaves the main lists, appears dimmed in the rail / under the Archived chip, unarchive restores it; delete a persona → confirm dialog, persona + chats + messages + memories + style card + avatar are gone, app navigates to `/app`.

## Open questions / follow-ups
- Unarchive from the mobile Archived list in place (needs a button outside the row's `Link`).
- Pin/unpin personas (schema exists since spec 04).
- `deletePersona` caps chats at 100 per persona (list limit); personas with more chats need paging (same follow-up as `listChats`).
