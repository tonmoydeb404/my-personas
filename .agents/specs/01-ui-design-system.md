# 01 · UI design system and chat UI

> Status: done · Depends on: none · Last updated: 2026-11-28

## Goal
The chat UI must feel like a native messaging app (WhatsApp-like), not a ChatGPT-style document view. Most AI apps fail on this; the UI was the owner's main focus.

## Scope
**In:** theme tokens, shared primitives, and the `/app` chat UI (persona sidebar, session list, conversation, mobile single-pane flow) on mock data.
**Out:** real data, AI calls, persona create/edit, dark theme, swipe-to-reply, message menus.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Base the look on Kombai's "Cirrune" chat reference (mint wallpaper, white surfaces, teal accent `#0f7d76`, near-black ink `#12201f`) | Owner chose it as the visual reference | Generic chat kits (gifted-chat, Stream): would need heavy restyling |
| Own components, not a chat UI kit | We override most styling anyway; native feel is in the details | Kit + overrides |
| Desktop = 3 columns: persona rail (72px) -> sessions (360-400px) -> chat | Owner's structure: personas, then sessions with that persona, then the chat | One thread per persona |
| Mobile = one pane at a time: personas -> sessions -> chat, with back buttons | PWA, phone is a primary target | Shrinking the desktop layout |
| Tokens live in `src/styles.css` `@theme` (colors, radii, shadows, ease, fonts) | Tailwind v4 utilities (`bg-accent`, `text-ink-3`) stay consistent | Per-component hex values |
| Entrance animations and typing dots run only under `prefers-reduced-motion: no-preference` | Accessibility; from modern-web-guidance `motion` guide | Global `animation-duration` hack |
| System font stack in the app; Bricolage Grotesque only for landing/brand headings | Native feel in chat | One display font everywhere |

## How it was built
- `src/styles.css`: tokens, `.wallpaper` doodle pattern, keyframes, `.thin-scroll`, `.no-scrollbar`.
- `src/components/`: `Avatar` (initial + tint), `EmptyPane`, `icons`.
- `src/features/personas/`: `PersonaSidebar` (desktop rail), `PersonaList` (mobile).
- `src/features/chat/`: `SessionList`, `Conversation` + `Bubble`.
- Routes `app.tsx`, `app.index.tsx`, `app.$personaId.tsx`, `app.$personaId.index.tsx`, `app.$personaId.$chatId.tsx`. `/app/$personaId` deliberately does **not** redirect to the latest chat, so the mobile sessions screen can exist.
- `src/lib/mock.ts` holds temporary in-memory personas/sessions/messages.

## Acceptance
`/app/kai/week-plan` shows rail, sessions and chat; at 390px each is its own screen; sending a message shows a typing indicator and canned replies.

## Follow-ups
Dark theme; swipe-to-reply and message menu; real avatars; persona create/edit screen (needs backend); replace mock data (specs 04+).
