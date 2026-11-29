# 17 · PWA and install prompt

> Status: done (install dialog verified in Chrome; service worker activation and offline caching not observed live, see follow-ups) · Depends on: 16 · Last updated: 2026-11-29

## Goal
Make Personas a real installable PWA: a service worker that makes repeat visits fast and gives a graceful offline fallback, and an install flow that works on every platform (Chromium, Safari on iOS/macOS, Firefox, in-app browsers) using `@khmyznikov/pwa-install`. No new images.

## Scope
**In:** `public/sw.js` (static assets cached, navigations network-first) registered in production; manifest completed (`id`, `lang`, `categories`); `<pwa-install>` dialog behind an "Install app" action in the chat menu and Settings > Profile.
**Out (deliberately):** screenshots and new icon files (the dialog runs with `disable-screenshots`; the existing `icon.svg` is used), push notifications, background sync, offline chat (messages live in Appwrite and need the network).

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Hand-written service worker in `public/` | Small, no build plugin, no interference with TanStack Start's SSR/Nitro output | `vite-plugin-pwa` (workbox) |
| Register only in production builds | A worker in `vite dev` serves stale modules | Registering always |
| Never cache cross-origin requests (Appwrite, AI providers) or non-GET | Keys, chats and replies must always be live and never stored by the worker | Caching API responses |
| `<pwa-install>` in manual mode (`manual-apple manual-chrome`), opened by our own buttons | No popup on every page; the user asks for it | The auto-showing dialog |
| Element is created in an effect (dynamic import), not rendered by React | The library touches `window` on import, so it must not run during SSR; no JSX typing needed | A JSX `<pwa-install>` |
| Install actions are hidden when already installed (standalone) or unavailable | An action that does nothing is worse than none | Always showing |

## How it was built
- `public/sw.js`: the worker. `public/manifest.webmanifest`: gained `id`, `lang`, `categories`.
- `features/pwa/pwa-install-provider.tsx`: registers the worker (production only), creates the `<pwa-install>` element in manual mode, and exposes `usePwaInstall()` (`canInstall`, `openInstall`). Mounted in `routes/__root.tsx` inside the theme provider.
- Entry points: `InstallAppCard` on Settings > Profile and an "Install app" item in the chat menu; both hide when not installable or already installed.
- `eslint.config.js` ignores `public/` (plain-JS worker).

## Acceptance
- Production build registers `sw.js`; a repeat visit loads `/assets/*` from the cache; offline navigation shows the cached shell or the offline page.
- "Install app" appears only when installable, and opens the install dialog (native prompt on Chromium, instructions on Safari/Firefox).
- `npx tsc --noEmit` (for these files), `pnpm lint`, `pnpm test`, `npx vite build` pass.

## Open questions / follow-ups
- The automation Chrome used for testing never resolved `serviceWorker.register()`, so activation, asset caching and the offline page still need a check in a normal browser (DevTools > Application).
- Maskable PNG icons (needed for a crisp iOS home-screen icon) once images are allowed.
