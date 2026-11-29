# 29 · Vault-gated loading, pull-to-refresh, mobile persona-list polish

> Status: done (browser check pending) · Depends on: 06, 07, 16, 17, 18 · Last updated: 2026-11-29

## Goal
Three owner requests in one pass:
1. **No chats until the vault is verified.** Until the key vault is unlocked (or created), the app should fetch no persona, chat, message or memory data at all — the unlock screen should not sit on top of a screen that is already loading the user's conversations.
2. **Pull-to-refresh in the PWA.** An installed PWA has no browser refresh, so the user needs a gesture (or control) to reload their data.
3. **Remove the duplicate "Create a persona" footer** on the mobile persona list: the phone app bar (spec 18) and the header + button already offer it.

## Scope
**In:**
- Gating the app shell (sidebar, outlet, phone app bar) behind `vault.status === 'unlocked'`, with a splash pane and the onboarding dialog (spec 07) on top.
- A touch pull-to-refresh for the signed-in area that refetches all live queries.
- Persona list footer removal and copy fix.

**Out (deliberately):** per-query `enabled` gating for every hook; encrypted "private mode" for chats; a visible refresh button; PTR on the public pages (`/`, `/auth`, legal).

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Gate at the shell: render a splash instead of the persona rail, route outlet and phone app bar until the vault is `unlocked` | One choke point covers every query (chats, messages, personas, memories, connections); components that fetch are simply not mounted | `enabled: vaultUnlocked` flags inside every hook (easy to miss one when adding new queries) |
| Profile and vault queries keep running while gated | The onboarding dialog needs them; they contain no chats | Gating those too (the vault could never be unlocked) |
| Realtime sync stays connected while gated | It only invalidates queries; TanStack Query refetches **active** queries only, so no chat data is fetched while the vault is locked, and a vault reset on another device still shows up | Pausing the subscription (would miss cross-device vault changes) |
| Locking mid-session (Settings → Lock now) unmounts every data screen back to the splash | One rule, no exceptions: unlocked or nothing | Keeping screens rendered with cached data while locked |
| Pull-to-refresh refetches queries (`queryClient.invalidateQueries()`), not a full page reload | A reload drops the in-memory vault key: users without "remember on this device" would have to re-enter the passphrase after every refresh. Invalidation keeps the session and refreshes exactly the live data | `location.reload()`; a refresh button in the app bar (clutter; the gesture is the expected mobile pattern) |
| PTR is a small custom component with non-passive touch listeners | React attaches `touchmove` passively, so `preventDefault` must be wired manually; the logic is ~100 lines and needs no dependency | A PTR library; relying on the browser's native pull-to-refresh (not available in standalone mode) |
| The pull only arms when every scrollable element under the finger is at `scrollTop === 0`, and only for a clearly downward drag | Chat threads are scrolled to the bottom, so reading a chat never triggers it; small jitters don't claim the gesture | Always-on listeners that translate content regardless of scroll position |
| The whole pull gesture, once claimed, is consumed until the finger lifts (clamped at 0, never handed back to native scrolling mid-gesture) | Handing the gesture back mid-drag causes the page to jump | Releasing the gesture when the finger moves back up past the start point |

## Design
- **Gate:** `AppFrame` (src/routes/app.tsx) renders `<VaultGate />` (a `StatusPane` splash: spinner while `loading`, "chats stay locked" message while `locked` / `no-vault`) instead of `PersonaSidebar` + `Outlet` + `MobileAppBar`. `OnboardingDialog` still overlays it and drives setup/unlock.
- **PullToRefresh** (src/features/shell): wraps the app content area. Non-passive `touchstart/touchmove/touchend` on the content wrapper; a claimed gesture translates the content by a damped distance (`travel − 24px jitter slack`, × 0.45, max ~112px) with a `RefreshCw` spinner winding up above it; past the 64px threshold it vibrates (where supported) and on release keeps the bar down while `refresh()` runs, then eases back. Refuses when the scroll chain is not at the top. Respects reduced motion via the global CSS rule.

## How it was built
- `src/features/shell/pull-to-refresh.tsx`: the component plus the pure helpers `pullDistance` (damped travel) and `scrollChainAtTop` (scroll-chain check), unit-tested in `pull-to-refresh.test.ts` (node env: pure math and synthetic element chains).
- `src/features/shell/vault-gate.tsx`: the splash pane shown while the vault is not unlocked.
- `src/routes/app.tsx`: renders the gate and wires `PullToRefresh` with `queryClient.invalidateQueries()` as the refresh action.
- `src/features/personas/persona-list.tsx`: footer button removed; the empty state now points at the header **+** and the app bar.

## Acceptance
Verified 2026-11-29:
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (138, includes the 9 new gesture tests) and `npx vite build` pass; dev server boots and public routes render.
- **Pending in a real browser (needs the owner's account):** with the vault locked, the network tab shows no `personas`, `chats`, `messages` or `memories` requests, only the profile; unlock → everything loads. Pull down at the top of the persona list → spinner appears, release past the threshold → queries refetch; pulling mid-list or in a chat thread scrolled down does nothing. Mobile viewport: no "Create a persona" footer; new-persona entry points remain (header +, app bar tab).

## Open questions / follow-ups
- A "refreshed ✓" flash after a successful pull, and PTR on settings pages if wanted.
- The architecture doc (section 13) still lists IndexedDB offline reads as planned; PTR pairs well with that once it exists.
