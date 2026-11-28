# 04 · Appwrite foundation

> Status: done (owner reported sign-in working, 2026-11-28) · Depends on: 00, 02 · Last updated: 2026-11-28

## Goal
Connect the app to the owner's Appwrite project: schema as code, Google sign-in, protected `/app`, sign-out. No personas or chats on real data yet (that is the next spec).

## Scope
**In:**
- Appwrite CLI linked to the project; schema defined in the repo and pushed from it.
- `src/lib/appwrite/`: client from env (`VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`), account helpers.
- Google OAuth2 from `/auth`, session check, redirect rules, sign-out.
- Tables created for all of section 5 of the architecture, with owner-only row permissions.

**Out:** CRUD for personas/chats, key vault, AI calls.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Schema as code in `appwrite.config.json`, pushed with `appwrite push tables --all` | Reproducible, reviewable, usable by the next contributor | Console clicking |
| One database `main`, 8 tables (architecture section 5), all `rowSecurity: true` with table permission `create("users")` only | Privacy: no row is ever readable except by its owner | Table-wide read |
| Every row carries `userId`; rows are created with explicit `ownerPermissions(userId)` (`src/lib/appwrite/permissions.ts`) | Ownership should not depend on Appwrite's default creator access, and the intent is visible in code (spec 05 verified the default exists) | Relying on table permissions or the default |
| JSON and long text stored as `longtext` strings; short strings as `varchar` with explicit sizes; enums for closed sets | Appwrite has no JSON column type in this CLI version | Many small columns |
| OAuth **token** flow: `createOAuth2Token` -> `/auth/callback?userId&secret&state` -> `createSession` | The session-cookie flow sets a cookie on Appwrite's domain, which iOS Safari can block; the owner wants it working on iPhone | `createOAuth2Session` |
| A random `state` is stored in `sessionStorage` and verified on return | Rejects forged callbacks | No state check |
| `/app`, `/auth`, `/auth/callback` use `ssr: false`; `/app` guards in `beforeLoad` | The session lives in the browser, so the server cannot know who is signed in | SSR + cookie check |
| First sign-in creates the `profiles` row (`ensureProfile`); a unique index on `userId` makes concurrent creation safe | Gives later features (vault, settings) a row to hang off | Creating lazily everywhere |
| `#/lib/appwrite` has its own barrel and is not re-exported from `#/lib` | Its client is built at import time and would otherwise ship in every page bundle | One big `lib` barrel |
| Region endpoint `https://sgp.cloud.appwrite.io/v1` (the project is in Singapore) | Appwrite Cloud projects use regional endpoints | Default endpoint |

## How it was built
- `appwrite.config.json`: project, endpoint, database `main` and 8 tables with columns and indexes. Pushed to the live project (project ID `6b0afaf7003811d6c647`).
- `.env` (git-ignored) and `.env.example`: `VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`. Typed in `src/env.d.ts`.
- `src/lib/appwrite/`: `config.ts` (env + table IDs), `client.ts` (`client`, `account`, `tablesDB`), `permissions.ts`, `auth.ts` (`getCurrentUser`, `signInWithGoogle`, `completeSignIn`, `signOut`), `profiles.ts` (`ensureProfile`).
- `src/features/auth/`: `AuthPage` (failure message, redirecting state), `AuthCallbackPage` (runs the exchange once), `useSignOut`.
- Routes: `auth.index.tsx` (redirects signed-in users to `/app`), `auth.callback.tsx`, `app.tsx` (guard, passes `user` in route context). The sign-in route is `auth.index.tsx` so `auth.callback.tsx` is a sibling, not a child, of it.
- Sign-out: icon in the desktop rail and on the mobile persona list.
- Setup already in place (verified via CLI): Google OAuth enabled with the owner's client ID; web platform `localhost` registered.

## Acceptance
- Signed out, `/app` and `/app/*` redirect to `/auth`. **Verified.**
- Clicking "Continue with Google" reaches Google with the right client, Appwrite callback and `state`. **Verified.**
- Full Google sign-in: reported working by the owner. Individual checks (session surviving a refresh, the `profiles` row, sign-out) and iPhone Safari were not separately confirmed; re-check them during the next feature.

## Before production
- Add the production domain as a web platform in the Appwrite console (the OAuth success/failure URLs must be on a registered platform).
- Tables have no data yet; spec 05 adds personas and chats on real data and replaces `src/lib/mock.ts`.

## Open questions / follow-ups
- Confirm the SDK's fallback-cookie behavior on iOS Safari during the iPhone test.
- `memories.text` and other `longtext` columns cannot be indexed for search; retrieval is client-side by design (architecture section 11).
