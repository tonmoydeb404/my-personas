# 09 · Settings as multiple pages

> Status: done · Depends on: 06, 07 · Last updated: 2026-11-29

## Goal
Settings was one long page holding the key vault and the connections. It was cramped, hard to read when zoomed in or on small screens, and it had no room to grow. Split it into separate pages, one topic each, using the same drill-down pattern as the rest of the app.

## Scope
**In:**
- A settings area with its own navigation: **Profile**, **Key vault**, **Connections**.
- Desktop: a navigation column beside the selected page. Mobile: the navigation is its own screen, and each page opens with a back button.
- Profile page: change the display name; show the signed-in email (read-only).
- Key vault page and Connections page: the existing content, regrouped (Connections gets separate "Your connections" and "Add a connection" sections).
- Links that pointed at "Settings" now go to the right page.
- No horizontal overflow at 320px wide or when text is enlarged.

**Out (deliberately):** appearance/theme, notifications, account deletion, per-persona settings, "change passphrase".

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Nested routes under `/app/settings`: `index`, `profile`, `vault`, `connections` | Each page is linkable and survives a reload | Tabs inside one route |
| Same drill-down as personas and sessions: list first on mobile, list beside page on desktop | One navigation model across the app | A separate settings layout style |
| `/app/settings` redirects to `profile` on desktop and shows the list on mobile | Desktop should never land on an empty pane; mobile needs the list screen | An empty placeholder pane on desktop |
| Fluid layout: no fixed widths, `min-w-0` and wrapping on every flex child | Fixes the zoom and small-screen problems | Fixed-width cards |
| The page header, not a card title, names the page; cards group sections inside it | Avoids a title repeated twice | Keeping the card titles as page titles |
| Error and setup links go straight to the page that fixes the problem (for example Connections for a rejected key) | Fewer clicks | Linking to a generic Settings root |
| Display name edits reuse `useUpdateProfile` | Already exists from onboarding | A new mutation |

## Design
```
/app/settings              list (mobile) or redirect to profile (desktop)
/app/settings/profile      display name, email
/app/settings/vault        key vault: create / unlock / lock / reset
/app/settings/connections  list, add, remove provider connections
```
Layout route `app.settings.tsx` renders `SettingsNav` and an `Outlet`. On mobile the navigation hides while a page is open and the page hides on the list screen.

## How it was built
- **`src/features/settings/`:**
  - `settings-sections.ts` is the list of pages (id, path, title, description); add a page by adding an entry and a route file.
  - `settings-layout.tsx` renders `SettingsNav` plus an `Outlet`; `settings-nav.tsx` is the page list (a column on desktop, its own screen on mobile).
  - `settings-page-shell.tsx` is the shared page frame (header with a back button on mobile, a scrolling single fluid column).
  - Pages: `profile-page.tsx`, `vault-page.tsx`, `connections-page.tsx`.
  - `settings-ui.tsx` keeps `SettingsCard` (title now optional).
- **Routes:** `app.settings.tsx` (layout), `app.settings.index.tsx` (redirects to Profile on desktop via `matchMedia`, renders nothing on mobile), `app.settings.profile.tsx`, `.vault.tsx`, `.connections.tsx`.
- **Links:** chat errors ("Update the key"), the setup notice ("Add a connection") and the persona form now go to `/app/settings/connections`; the Connections page links to Key vault when the vault is not unlocked.
- Removed `settings-page.tsx` and `vault-card.tsx` (their content moved into the pages).
- Accessibility: the navigation title is an `h2` except on the mobile list screen, so each screen has one `h1`.

## Acceptance
Verified 2026-11-29 in the owner's real Chrome:
- Desktop: `/app/settings` redirected to `/app/settings/profile` with the navigation beside it; Key vault and Connections opened their pages with the right heading and URL, and the active entry highlighted.
- Narrow screens (the app loaded in frames of 390, 320 and 240px; 240px is about 600% zoom on a laptop): no horizontal overflow on any page. At 390px the list screen showed "Settings" with the navigation; each page showed its own title with a back button and the navigation hidden.
- Profile: changing the name saved ("Saved."), the sidebar initial updated, and the name was restored afterwards. The owner's vault and onboarding record were not touched.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` and `npx vite build` pass.

**Not verified:** a real phone; the links from chat errors were type-checked and the target pages were opened directly, but the error links were not clicked in a live error state this round.

## Follow-ups
Appearance, change passphrase, account deletion.
