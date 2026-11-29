# My Personas

Text anyone you can describe. Write a persona once, then message them like anyone in your phone. It is a bring-your-own-key (BYOK) chat app: you connect your own AI provider, and your personas, chats and memories sync across your devices.

Live at **https://mypersonas.tonmoydeb.com**.

## What it does

- **Personas**: describe someone (or have the app draft the card from a prompt), give them an avatar, and chat with them.
- **Bring your own key**: connect OpenRouter, xAI (Grok), Groq, Azure AI Foundry, or any OpenAI-compatible endpoint. Keys are encrypted in the browser with a passphrase only you know; the server stores only the ciphertext.
- **Memory and adaptation**: personas remember what matters, retrieve it with an in-browser embedder, and adapt their style to you.
- **No guardrails added by us**: the app adds no moderation or filtering of its own. What a persona says is decided by the model and provider you choose.
- **Installable PWA**: works on desktop and phone, with a mobile app bar and install prompt.

## Stack

TanStack Start (React 19, file-based routing) with Nitro, Tailwind CSS 4 and shadcn/ui (restyled to the "Cirrune" look), TanStack Query, [Appwrite](https://appwrite.io) for auth, database and file storage, and the [Vercel AI SDK](https://ai-sdk.dev) called straight from the browser. There is no app server in the request path for model calls.

## Getting started

Requires Node 20.19+ (or 22+) and [pnpm](https://pnpm.io).

```bash
pnpm install
cp .env.example .env   # then fill in the two values below
pnpm dev               # http://localhost:3000
```

| Variable                   | Where to find it                                                           |
| -------------------------- | -------------------------------------------------------------------------- |
| `VITE_APPWRITE_ENDPOINT`   | Appwrite console → Settings (e.g. `https://<region>.cloud.appwrite.io/v1`) |
| `VITE_APPWRITE_PROJECT_ID` | Appwrite console → Settings                                                |

Both are public client configuration, not secrets. User API keys are never in env: they are entered in the app and stored encrypted.

### Appwrite setup

The schema is code. With the [Appwrite CLI](https://appwrite.io/docs/tooling/command-line) logged in to your project:

```bash
appwrite push tables --all   # tables defined in appwrite.config.json
appwrite push bucket --all   # the avatars storage bucket
```

Then in the Appwrite console:

1. **Auth → Google**: enable the Google OAuth2 provider with your client ID and secret.
2. **Overview → Platforms**: add a **Web** platform for every hostname that serves the app (`localhost` for development, `mypersonas.tonmoydeb.com` for production). OAuth redirects are rejected on unregistered hostnames.

## Scripts

| Command                                      | What it does                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm dev`                                   | Dev server on port 3000                                                                |
| `pnpm build`                                 | Production build to `.output/`                                                         |
| `pnpm preview`                               | Preview the production build                                                           |
| `pnpm test`                                  | Unit tests and offline prompt evals (Vitest)                                           |
| `pnpm lint`                                  | ESLint                                                                                 |
| `pnpm check`                                 | Prettier check                                                                         |
| `pnpm format`                                | Prettier and ESLint fixes                                                              |
| `bash .agents/scripts/build-brand-assets.sh` | Regenerate the PNG icons and share image from `public/icon.svg` (needs `rsvg-convert`) |

## Deploying

The app builds with Nitro, which auto-detects the target. On **Vercel**, import the repo, set the two `VITE_APPWRITE_*` variables, and deploy; no other configuration is needed. Elsewhere, `pnpm build` produces a self-contained Node server:

```bash
pnpm build
node .output/server/index.mjs
```

Security headers (CSP and friends) are set in `vite.config.ts`; the CSP allows `https:` connections because the browser talks directly to whichever provider endpoint you configure.

## Project layout

```
src/
  routes/       thin route files: path, head/meta, component
  features/     one folder per feature (chat, personas, settings, ...)
  data/         domain types, Appwrite repositories, TanStack Query hooks
  components/   shared UI primitives (shadcn/ui, restyled)
  lib/          constants, clients and helpers (brand, vault, providers, ...)
public/         manifest, service worker, icons, robots.txt, sitemap.xml
.agents/        specs, conventions and scripts
```

Branding (name, tagline, site URL, contact) lives in `src/lib/brand.ts`.

## Specs and contributing

This project is spec-driven. Each feature has a spec in [`.agents/specs/`](.agents/specs/README.md) recording what was built, why, the decisions taken and what was rejected. Start with [`00-architecture.md`](.agents/specs/00-architecture.md), follow [`.agents/conventions.md`](.agents/conventions.md) for code style, write or update the spec before coding, and use Conventional Commits.

## Privacy

Your chats are sent to the AI provider you choose, under that provider's terms. See the in-app [Privacy Policy](https://mypersonas.tonmoydeb.com/privacy) and [Terms](https://mypersonas.tonmoydeb.com/terms).

## Contact

tonmoydeb404@gmail.com
