# 16 · Mobile polish

> Status: done (signed-in screens and the keyboard behavior were not checked on a real phone: they need a Google sign-in) · Depends on: 01, 08, 10, 13 · Last updated: 2026-11-29

## Goal
The phone layout (personas -> chats -> thread) existed but was built desktop-first. Make it feel native on a phone: nothing hidden under a notch or the home indicator, thumb-sized targets, a composer that works with the on-screen keyboard, and an installable PWA.

## Scope
**In:** safe-area insets; keyboard-aware viewport; coarse-pointer touch targets; growing multi-line composer with mobile Enter behavior; overscroll and text-size-adjust control; reduced motion; web manifest and icon; details panel and drawers respecting safe areas.
**Out (deliberately):** service worker / offline (spec 00 roadmap), swipe gestures, real emoji and attachment features (the buttons are hidden on phones until they work).

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Safe-area padding on the app frame, not on every header | Headers are fixed-height rows; one wrapper covers all screens, incl. landscape left/right | Per-header `pt-[env()]` |
| `interactive-widget=resizes-content` in the viewport meta | The keyboard shrinks the layout viewport so the composer stays visible (Chrome/Android; iOS already scrolls the focused field) | JS visualViewport tracking |
| Touch targets use Tailwind's `pointer-coarse:` variant in the button sizes | Desktop keeps the compact Cirrune sizes; only touch screens grow to 44px. Also recorded in the restyle script | Growing buttons everywhere |
| Composer Enter is IME-safe: `isComposing` or `keyCode === 229` never sends (modern-web-guidance `ime-safe-enter-submit`) | Safari reports the confirming Enter after `isComposing` resets | `isComposing` alone |
| Composer is a growing textarea. Enter sends with a fine pointer; on touch Enter adds a newline and the send button sends | Matches each platform's habit; long messages stay readable | Single-line input |
| Emoji/attach buttons hidden below `sm` | They do nothing yet and cost scarce width | Leaving dead controls |
| `overscroll-behavior: none` on `html` only under `@media (pointer: fine)`; `overscroll-contain` on drawers and panels | web-design-guidelines: keep coarse-pointer defaults for pull-to-refresh and swipe-back; contain scrolling inside overlays | Global `none` (first attempt, reverted) |
| Manifest + SVG icon, no service worker yet | Installable look (standalone, theme colors) at low cost; offline is its own feature | Full PWA plugin now |

## How it was built
- **Safe areas:** padding on the app frame (`routes/app.tsx`), the details panel, drawers (`responsive-dialog.tsx`), and the public header and footer (`features/site`). Viewport meta gains `interactive-widget=resizes-content` (`routes/__root.tsx`).
- **Touch targets:** `pointer-coarse:` icon sizes in `ui/button.tsx` and `ui/input-group.tsx`, re-applied by `.agents/scripts/restyle-shadcn-ui.py`; public header/footer links grow to 44px.
- **Composer:** growing `InputGroupTextarea` in `features/chat/conversation.tsx`; emoji/attach hidden under `sm`.
- **Base CSS:** `overscroll-behavior`, `text-size-adjust`, reduced motion (`styles.css`).
- **PWA:** `public/manifest.webmanifest`, `public/icon.svg`, Apple/standalone meta tags. `theme-color` is one tag (the router de-duplicates by name) kept in step with the theme by `ThemeColorMeta` in `features/theme`.
- Public header hides "Sign in" on phones (the hero has the same link).

## Acceptance
- At 390px wide: no horizontal scroll on any page; header, thread and composer clear the notch and home indicator; every tappable control is >= 44px on touch.
- The composer grows to ~5 lines then scrolls; send works by button on touch and by Enter on desktop.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.

## Open questions / follow-ups
- Service worker and offline shell. Android back button closing the details panel.
