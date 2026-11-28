# 13 · Chat thread actions and dark theme

> Status: done (signed-in screens not browser-checked: they need a Google sign-in) · Depends on: 01, 05, 10 · Last updated: 2026-11-29

## Goal
The chat header's info and three-dot buttons did nothing, persona editing was a separate page, and the app had no dark mode. Make the thread header functional and give the whole app a proper dark theme (toggle, `d` shortcut, system preference), modelled on the owner's `timer` project.

## Scope
**In:** session-details inline side panel; persona edit as a modal; thread three-dot menu (details, edit persona, rename chat, delete chat, theme); dark theme with system support, `d` shortcut and toggles.
**Out (deliberately):** clear-messages action, per-chat pinning, new-persona-as-modal (it stays a page), any backend/context-management change (spec 11 is another contributor's in-flight work).

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Session details is an inline panel beside the thread on `md+`, full-screen overlay on phones | The owner asked for an inline side panel; a phone has no room for a column | Overlay sheet on desktop |
| Persona edit is a `ResponsiveDialog` (dialog on desktop, drawer on phones); the `/app/personas/$personaId/edit` route is removed | Owner asked for a modal instead of a page; one way to edit avoids two code paths | Keeping both the route and the modal |
| `PersonaForm` is split into a reusable fields form (`PersonaEditor`) plus the page/dialog shells | Same fields in the new-persona page and the edit modal | Duplicating the form |
| `next-themes` with `attribute="class"`, `defaultTheme="system"`, `enableSystem`, storage key `personas-theme` | Same mechanism as `timer`, plus system support the owner asked for; no flash because next-themes injects a pre-hydration script | Hand-written provider |
| Dark palette is Cirrune-tinted (deep teal-ink surfaces), not stock shadcn grayscale | Design must stay Cirrune (memory: design-cirrune) | The generated neutral `.dark` block |
| Custom palette tokens (`ink`, `rail`, `wallpaper`, `bubble-out`, ...) are overridden in `.dark` | They are CSS variables, so utilities follow with no per-component `dark:` classes | `dark:` variants at every call site |
| Delete chat removes its messages and summary rows too | Orphan rows would stay in the user's database forever | Deleting only the chat row |

## How it was built
- **Theme:** `features/theme/` (`AppThemeProvider` with the `d` shortcut, `ThemeToggle`, `ThemeMenuItems`), mounted in `routes/__root.tsx`; `.dark` palette in `styles.css`; dark tints in `persona-avatar.tsx`. Toggles live in the desktop rail, the mobile persona list and the thread menu.
- **Details panel:** `features/chat/session-details.tsx`, toggled by the info icon in `conversation.tsx`.
- **Thread menu:** `features/chat/chat-menu.tsx` (details, edit persona, rename, delete, theme). Data: `renameChat`/`deleteChat` in `data/chats/chat-repository.ts`, hooks in `chat-queries.ts`.
- **Edit modal:** `features/personas/edit-persona-dialog.tsx` (`EditPersonaProvider` in `routes/app.$personaId.tsx`, `useEditPersona()`); `PersonaFields` is the shared form. The edit route was removed.
- **Confirmations:** shadcn `alert-dialog` was added (answering "no" to the `button.tsx` overwrite prompt, then running the restyle script). It confirms deleting a chat and signing out (`features/auth/sign-out-confirm.tsx`, used by the rail and the mobile list).
- **Auth pages:** the sign-in and callback pages have no site header, only the centered card; `SiteHeader` lost its `showAuthLinks` prop.

## Acceptance
- Info icon toggles the details panel; it shows persona, model, message count, dates, token usage.
- Three-dot menu works: details, edit persona (modal), rename, delete (with confirmation), theme.
- `d` toggles dark/light outside text fields; "System" follows the OS; choice persists and does not flash on load.
- Every screen is legible in dark mode.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.

## Open questions / follow-ups
- Token usage in the panel depends on spec 11's `usage` field being stored.
