# 21 · Hardening

> Status: done · Depends on: 00 (sections 14, 16 #10), 02, 19 · Last updated: 2026-11-29

## Goal
Close out the roadmap: security headers, real legal copy (including the owner's explicit no-guardrails policy), offline prompt/output evals, and an error sink — so the app can be shown to real users.

## Scope
**In:**
- **No-guardrails policy, audited and documented** (owner decision, 2026-11-29): the app adds **no content moderation, filtering, or guardrails** on top of the model. What a persona will or won't say is decided by the model and provider the user chooses; users are responsible for what they generate and must follow the law. Stated plainly in the privacy policy and terms, and recorded here as an audit result.
- **Legal content update**: the no-guardrails section in both pages; sub-processors corrected (Appwrite Cloud, Google sign-in, Hugging Face CDN for the embedding model, the user's chosen AI provider); provider list matches the actual registry; `LEGAL_UPDATED` refreshed.
- **Reply-to quote redesign**: the quoted block inside a bubble looked like an AI citation (brand-colored left bar on a tinted card). Redesigned as a messaging-style quote — neutral surface, author line, one-line muted text, no accent border.
- **Security headers** (architecture section 14): CSP and companions via nitro route rules; `connect-src` is intentionally broad (`https:` plus localhost) because bring-your-your-own-key means users can point at any provider endpoint, including local ones.
- **Evals** (architecture section 16): offline fixtures that run with the normal test suite — extraction ops parsed from canned model outputs against expected results, prompt invariants (persona card first, texting rules present, **no guardrail language injected**), and an assistant-voice detector ("As an AI", bullet lists, question-every-turn) over canned replies.
- **Error sink** (architecture section 14 "error monitoring"): window `error`/`unhandledrejection` listeners into a tagged console line plus a small in-memory ring buffer, wired once in the root route. A Sentry DSN can plug in later (the nitro config already marks `@sentry/*` external).

**Out (deliberately):** Sentry/account-based monitoring (needs an owner DSN), encrypting chats at rest ("private mode", open question 2), CSP report-only staging, pen testing.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Guardrails policy: none added, by design; providers keep their own; no age gate | Owner's call: the app is a space people use to explore themselves, and what they generate is their right and responsibility. We can honestly promise only what we control — and we control nothing about model output | Adding our own moderation layer; claiming the app is "unfiltered" (false — providers still enforce their policies) |
| Evals run offline against canned outputs and prompt invariants | The architecture's evals guard prompts and parsers; model-in-the-loop runs cost money and need keys, so they stay a manual script for later (follow-up) | Calling providers from `pnpm test` |
| CSP with `connect-src https: http://localhost:*` | BYOK: the browser talks straight to whatever endpoint the user configures, so the allow-list can't name providers exhaustively; localhost stays allowed for local models (spec 08) | A tight provider allow-list (breaks BYOK); no CSP at all |
| Headers via nitro `routeRules` | The app already builds through `nitro/vite`; route rules set headers without new middleware plumbing | TanStack server middleware (more moving parts for static-ish headers) |
| Quote = neutral surface + author label + one muted line | The brand-colored left bar read as an AI citation, not a text-message quote (owner feedback) | Keeping the accent bar; moving the quote outside the bubble |
| Error sink in-memory + console for now | Zero dependencies, zero accounts; the ring buffer gives any future sink something to drain | Adding Sentry with no DSN; writing errors to Appwrite (schema push) |

## Design
- **CSP** (summary): `default-src 'self'`; `script-src 'self' https://cdn.jsdelivr.net 'wasm-unsafe-eval'` (transformers.js loads its WASM runtime from jsdelivr and compiles it); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: https:`; `connect-src 'self' https: http://localhost:* http://127.0.0.1:*`; `font-src 'self'`; `worker-src 'self' blob:`; `frame-ancestors 'none'`. Companions: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Evals** live beside the modules they guard (`*.evals.test.ts`), so `pnpm test` is the eval run.
- **`lib/monitor.ts`**: `startErrorMonitoring()` idempotent, ring buffer of 50 entries, `recentErrors()` for any future sink.

## How it was built
- **`vite.config.ts`**: `SECURITY_HEADERS` (CSP + X-Frame-Options DENY, nosniff, referrer-policy, permissions-policy) applied through nitro `routeRules` on `/**`. Live fixes while verifying: TanStack Start's inline SSR bootstrap scripts need `script-src 'unsafe-inline'` (no nonce plumbing yet), and Appwrite realtime needs `wss:` in `connect-src`.
- **Legal**: privacy policy gained "No content filtering from us" and the corrected provider list (OpenRouter, xAI, Groq, Azure, OpenAI-compatible) plus the Hugging Face CDN sub-processor and the provider-embedding note; terms gained "No guardrails from us"; the app is for everyone, so neither page carries an age restriction or a Children section; `LEGAL_UPDATED` refreshed; the draft comments now point at spec 21.
- **Quote redesign** (`conversation.tsx`): neutral surface (black/10 on own bubbles, muted on incoming), "You"/persona-name author line, one-line muted text — no brand accent bar.
- **Evals**: `src/lib/chat/voice.ts` (`assistantVoiceIssues`: bullet/numbered lists, headings, bold, AI self-reference, refusal templates) and `chat.evals.test.ts` — extraction fixtures (add/update/scope steering), prompt-shape invariants asserting **no guardrail markers** in the assembled system prompt, and voice fixtures. They run with `pnpm test`.
- **`src/lib/monitor.ts`**: idempotent `startErrorMonitoring()` (window error + unhandledrejection → tagged console line + 50-entry ring buffer, `recentErrors()` exported); wired at module scope in `__root.tsx`.
- Tests: 12 new (6 pricing + 6 eval assertions groups); 110 total.

## Acceptance
Verified 2026-11-29:
- **Unit tests (110 total, 21 new)**; `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- **Headers**: `curl -I` on the production preview shows the full CSP and companions; the app boots and hydrates under the CSP on both the preview build and the dev server; realtime needed the `wss:` fix (caught live).
- **Legal**: both pages render the no-guardrails sections (confirmed in the served HTML and in the browser).
- **Quote redesign**: screenshot-verified in the real chat — compact author + muted text, no accent bar.
- **Error sink**: the monitor caught and tagged a real uncaught error during verification (`[monitor] error Uncaught TypeError…`).
- **No-guardrails audit**: a repo-wide search found no moderation, filtering, or content-block code, and an eval now guards that the assembled prompt never gains guardrail language.

## Open questions / follow-ups
- Real contact email (`hello@example.com` placeholder) and a legal review pass before launch.
- Sentry or another remote sink when the owner has a DSN (`recentErrors()` is the drain point).
- Nonce-based `script-src` to drop `unsafe-inline` if TanStack Start gains nonce plumbing.
