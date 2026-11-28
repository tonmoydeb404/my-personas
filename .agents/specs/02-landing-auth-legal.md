# 02 · Landing, sign-in and legal pages

> Status: done (UI only; sign-in is a stub) · Depends on: 01 · Last updated: 2026-11-28

## Goal
Public pages for a live portfolio app: `/` landing, `/auth` sign in with Google, `/privacy` and `/terms`. The app itself lives at `/app`.

## Scope
**In:** a simple centered hero (headline, description, CTA), a sign-in page with one Google button, draft legal pages, shared header/footer.
**Out:** real OAuth (spec 04), analytics, extra landing sections.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Hero is text-only, centered, no demo | Owner: keep it modern and simple. An animated chat demo was built, shown, and removed | Live chat demo with notification cards |
| Headline "Text anyone you can describe." | States the product in the user's terms | Feature-list copy |
| Google is the only sign-in | Owner decision | Email/password |
| Product name is a placeholder constant (`APP_NAME` in `src/lib/brand.ts`) | Name not decided | Hard-coding |
| Legal pages are drafts with a placeholder email (`CONTACT_EMAIL`) | Needed for a public app; must be reviewed | Skipping them |

## How it was built
`src/features/site` (header, footer, `LegalPage`), `src/features/landing`, `src/features/auth`, `src/features/legal`; thin routes in `src/routes/`. `AuthPage` has a `TODO(spec 04)` where the Appwrite OAuth call goes.

## Follow-ups
- Replace `CONTACT_EMAIL` and review both legal pages (not legal advice).
- After spec 06+ ships: state that API keys are encrypted with a passkey/passphrase we cannot recover, and that chats/memories are stored in plaintext on Appwrite.
- Choose the real app name.
