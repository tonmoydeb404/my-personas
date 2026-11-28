# 12 · Groq provider

> Status: done · Depends on: 00 (section 7), 06, 08 · Last updated: 2026-11-29

## Goal
Groq is the cheapest way to run open models (Llama, Kimi, gpt-oss) at very high speed, which suits short texting-style replies. Users can now save a Groq connection in Settings and pick any Groq model for a persona.

## Scope
**In:**
- `groq` as a provider in the registry: connection form, key check, model suggestions, chat model factory.
- The official `@ai-sdk/groq` package for the chat call.
- Registry and factory unit tests.

**Out (deliberately):** Groq transcription and browser-search tools (no use yet), provider options like `serviceTier` and `reasoningFormat` (defaults are fine for now), a Groq entry in spec 11's future context-window map (added when spec 11 lands).

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Official `@ai-sdk/groq` package instead of the shared OpenAI-compatible path | Groq reasoning models (qwen, gpt-oss) emit reasoning parts; the official provider maps them to reasoning output so they cannot leak into the text the bubble protocol turns into chat bubbles. Owner's explicit choice (2026-11-29) | OpenAI-compatible path (spec 08's choice for Azure; Groq would work, but reasoning handling would be untested) |
| This does not change the Azure decision | Azure stays on the compatible path because its deployment model needs no reasoning mapping and a second package buys nothing there | A "one official package per provider" rule |
| Fixed `baseUrl` `https://api.groq.com/openai/v1`, bearer auth | Groq's standard endpoint; the user supplies only a key | User-editable base URL |
| Key check and model listing stay on the generic `/models` GET | Groq's endpoint supports both with bearer auth, so `checkConnection` and `listModels` work unchanged | Groq-specific code |
| Browser access verified before adding | A provider that blocks browsers cannot work in the client-only design (principle 1) | Adding it unchecked |

**CORS check (2026-11-29):** preflight `OPTIONS https://api.groq.com/openai/v1/models` answers `access-control-allow-origin: *`. Live streaming with a real key is still unverified (same gap as spec 08).

## Design
- `provider.ts`: `'groq'` added to `ProviderId`.
- `registry.ts`: `PROVIDERS.groq` — name, key help (console.groq.com/keys), fixed base URL, `authHeader: 'authorization'`, `canCheckKey: true`. The settings form and persona form render it automatically from `PROVIDER_LIST`.
- `model-factory.ts`: `createChatModel` branches on `provider === 'groq'` and returns `createGroq({ apiKey }).languageModel(modelId)`; every other provider keeps the OpenAI-compatible path.
- No Groq embeddings: Groq has no embeddings endpoint, so it can never serve spec 11's embedding slot — only chat (and later background work).

## How it was built
- `pnpm add @ai-sdk/groq` (4.0.88, no peer conflicts; the eslint warning is pre-existing).
- The three files above, plus `src/lib/providers/model-factory.test.ts`: the Groq branch returns `provider: 'groq.chat'` with the given model id, the OpenAI-compatible path is unchanged, and the registry entry is complete.

## Acceptance
Verified 2026-11-29:
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (31 tests, 3 new), `npx vite build` pass.
- Unit tests cover the factory branch and the registry entry.
- **Not verified:** OpenRouter and xAI live replies (no keys saved), Azure, and Groq rate-limit errors. **Verified live 2026-11-29:** a real Groq reply (qwen/qwen3.8-27b) streamed through the official package into three clean bubbles — the reasoning model's reasoning did not leak into chat text, which is what the package was chosen for. Groq answered a bad situation gracefully: `access-control-allow-origin: *` held on the live request too.

## Follow-ups
- Live check with a real Groq key (folds into spec 11's live-provider acceptance item).
- When spec 11 adds the context-window map, include Groq model windows (Groq's `/models` endpoint exposes `context_window` per model — a possible runtime source).
- Groq's fast, cheap models make it a good default candidate for spec 13's `memoryModel` slot.
