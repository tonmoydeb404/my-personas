# 18 · Mobile app bar

> Status: done (not viewed in a browser: the signed-in screens need a Google sign-in) · Depends on: 09, 16 · Last updated: 2026-11-29

## Goal
On phones the app had no persistent navigation: getting from a persona's chats to Settings or a new persona meant backing out screen by screen. Add a bottom app bar (tab bar) so the top-level places are always one tap away.

## Scope
**In:** a bottom bar on phones with Chats, New persona and Settings; active state; unread badge on Chats; safe-area aware; hidden where it would be in the way.
**Out (deliberately):** a desktop equivalent (the persona rail already is one), a top app bar, per-tab history stacks.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Bottom bar, 3 destinations: Chats, New persona, Settings | Thumb reach; these are the app's top-level places (spec 05, 09). Personas and their chats already live under Chats | Top bar (hard to reach, header rows are already full); a hamburger menu |
| Shown only on top-level screens: `/app`, a persona's chat list, the settings menu | Inside a thread the composer needs the height and the keyboard; forms and settings pages are pushed screens with their own back button | Showing it everywhere |
| Visibility is decided by the pathname in one hook (`useShowMobileAppBar`) | The frame needs it too, to move the home-indicator padding onto the bar | Each screen opting in |
| The frame's bottom safe-area padding moves onto the bar when it is shown | Otherwise an empty strip appears under the bar | Padding both |
| Hidden at `md` and up | The persona rail is the desktop navigation | Same bar everywhere |

## How it was built
- `features/shell/mobile-app-bar.tsx`: `MobileAppBar`, `showsMobileAppBar(pathname)` (pure, tested in `mobile-app-bar.test.ts`) and the `useShowMobileAppBar` hook.
- `routes/app.tsx`: the frame is now a column (content row, then the bar); the bottom safe-area padding applies to the frame only when the bar is hidden.
- Unread count is the sum of `chat.unread` from `useChats()`.

## Acceptance
- At phone width the bar is visible on `/app`, `/app/<persona>` and `/app/settings`, and absent in a thread, on `/app/personas/new` and on a settings page.
- The active destination is highlighted (`aria-current="page"`); unread chats show a count.
- Targets are at least 44px and the bar clears the home indicator.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
