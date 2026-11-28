# 08 · Streaming chat with real model replies

> Status: done except a live-provider check · Depends on: 00 (sections 8, 9, 10), 05, 06, 07 · Last updated: 2026-11-28

## Goal
Replace the canned replies with real answers from the user's own provider key, delivered the way a person texts: several short bubbles, with a typing indicator, each stored as its own message. The AI is called straight from the browser (no server).

## Scope
**In:**
- A model per persona (`personas.chatModel` = `{connectionId, modelId}`), chosen in the persona form with model-id suggestions fetched from the provider.
- The send pipeline: store the user's message, decrypt the key, build the context, stream the reply, split it into bubbles, show each after a typing delay, store each.
- Context: persona card + texting rules + current time as the system prompt; the latest 30 messages as history.
- Clear failure states (no model, locked vault, bad key, rate limit, unknown model, unreachable) with a retry.
- Each stored assistant message records the model that wrote it.
- `http://localhost` endpoints allowed for custom OpenAI-compatible connections (for local models such as Ollama).

**Out (deliberately):** switching the model per chat, token budgets and summaries (spec 00 section 9 steps beyond the simple window), memory, token and cost display, stop/regenerate buttons, markdown rendering, Azure verification.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Call `streamText` from the AI SDK (`ai` 7, `@ai-sdk/openai-compatible`) directly in the browser | Architecture principle 1: no AI server. OpenRouter, xAI and custom endpoints are all OpenAI-compatible | `useChat` against an API route |
| Azure is built as OpenAI-compatible against `<endpoint>/openai/v1` with the `api-key` header, and the model id is the deployment name | Uses the same code path. **Unverified** against a real Azure resource | A separate Azure SDK package |
| Bubble protocol: the model separates messages with a blank line; the client splits the stream on `\n\n` | Architecture section 10; far simpler than streaming structured JSON | JSON output |
| Each bubble waits `typingDelayMs(text)` (0.6 to 3.5 s by length) before appearing | Human texting rhythm | Showing text as it streams token by token |
| Only completed bubbles are shown and stored (never partial text) | Keeps stored messages final and the thread stable | Persisting partial streams |
| History is the latest 30 messages, oldest first, as plain role/text | Simple, provider-agnostic (architecture section 9); token budgets come later | Sending the whole chat |
| The user's message is stored **before** the model call, and a failed reply keeps it with a Retry button | The user never loses what they typed; retry reuses the stored history | Rolling back the message |
| A persona with no usable model blocks sending and points to the fix | Guessing a default model would silently spend the user's money | Auto-picking a model |
| Model picker: a Select fed by the provider's model list (addendum, 2026-11-29) | The owner wants to pick a model, not type one. The saved id is unioned into the list so a renamed or removed model still shows truthfully; "No model" stays selectable | Free text only (Azure deployment names and unlisted ids must stay typable, so manual entry hides behind a "Custom model…" item that swaps the Select for the old Input) |
| Pure logic lives in `src/lib/chat` and is unit-tested; the UI only orchestrates | Testable without a network or a browser | Logic inside components |

## Design
```
send(text)
  store user message
  resolve model  (persona.chatModel + connections)  -> else show the reason
  decrypt key    (vault key, connection.secret)
  build context  (system prompt, last 30 messages)
  streamText     -> textStream -> BubbleSplitter -> completed bubbles
  for each bubble: show typing, wait typingDelayMs, store as assistant message (with model)
on error: map to a friendly message, keep the thread, offer Retry
```
**System prompt** = persona card + a fixed block of texting rules + `Current time: <local date and time>`.

## How it was built
- **`src/lib/chat/`** (pure, no React or Appwrite): `bubbles.ts` (`createBubbleSplitter`), `typing-delay.ts`, `context.ts` (`TEXTING_RULES`, `buildSystemPrompt`, `buildHistory`, `MAX_CONTEXT_MESSAGES = 30`), `errors.ts` (`describeChatError`), `stream-reply.ts` (`streamBubbles`, an async generator over `streamText`). Tests in `chat.test.ts`.
- **`src/lib/providers/`:** `model-factory.ts` (`createChatModel`, OpenAI-compatible for every provider; Azure via `<endpoint>/openai/v1` with the `api-key` header) and `list-models.ts` (`listModels`, best effort).
- **`src/data/`:**
  - Personas gain `chatModel: ModelRef | null` (stored as JSON in the existing `chatModel` column) with `parseModelRef`.
  - `appendMessage` can record the writing `model` on assistant messages.
  - `resolveChatModel` (pure, tested) decides whether a persona can reply.
  - `useApiKeyReader` and `useConnectionModels` decrypt a key with the vault key and fetch model suggestions.
- **UI:** `PersonaForm` gets a Model section (connection select plus model picker). The picker (addendum, 2026-11-29) is a shadcn Select populated by `useConnectionModels` (`listModels` against the provider API, 5-minute cache); "Custom model…" falls back to the free-text Input with a datalist, which is also the only mode for Azure and empty lists. `Conversation` runs the pipeline. New `SetupNotice` (no key, no model, removed connection) and `ReplyNotice` (failure message, Retry, and a link to the fix). The old "Add your own API key" banner and the canned replies are gone.
- **Connections:** custom endpoints may use `http://localhost` (for local models).
- Errors name the connection the way the user labelled it in Settings.
- A reply is cancelled when the user leaves the chat.

## Acceptance
Verified 2026-11-28:
- **Unit tests (28 total in the repo; 14 new here):** bubble splitting (chunk boundaries, CRLF, single characters, empty input), typing delay limits, system prompt and history trimming, error mapping, model resolution.
- **Real Chrome, owner's account, against a local mock OpenAI-compatible server:**
  - A reply streamed and split into three bubbles that appeared with a typing delay, were stored, and updated the chat preview.
  - The request the model received had the persona card, then the texting rules, then the current time as the system prompt; the user message; the decrypted key as the bearer token; and the model id. On a second turn the full history was sent.
  - Each stored assistant message records `{connectionId, modelId}`.
  - Key rejected (401): the user's message stayed, with a clear message plus Retry and Open Settings; Retry after fixing the mock produced a reply and did not duplicate the user message.
  - Unknown model (404): "doesn't know this model" with a link to change the model.
  - No model chosen: the composer was disabled with a link to choose one.
  - Model suggestions were fetched from the provider.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` and `npx vite build` pass.
- All test data, the test connection, the vault and the mock server were removed, and the owner's profile was reset to the pre-onboarding state.

**Not verified:** a live reply from OpenRouter or xAI (the owner has not saved a real key), Azure, and rate-limit and 5xx behavior beyond unit tests. **Verified live 2026-11-29 (spec 12):** a real Groq reply streamed into three bubbles, and the captured request matched the pipeline (persona card → rules → clock, then stored history, oldest first, `"stream": true`).

## Follow-ups
Per-chat model switch; token budget, summaries and memory; usage and cost display; stop and regenerate; Azure verification; abort-on-leave policy (currently aborts when the chat unmounts).
