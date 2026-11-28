# 11 · Context management

> Status: done · Depends on: 00 (sections 8, 9, 15), 05, 08 · Last updated: 2026-11-29

## Goal
Chats currently send a fixed "last 30 messages" as history, which eventually overflows small context windows (and any custom or local model), and everything older than 30 messages is silently forgotten. This feature budgets the context per request against the selected model's window and keeps a rolling summary so long chats stay coherent without growing cost per turn.

## Scope
**In:**
- Token estimation for budgeting (pure, tested).
- Per-model context window in the provider registry, with a conservative default for unknown models.
- `assemble()` (architecture section 9): one pure function that builds `{ system, messages }` from the persona card, the current summary and the recent turns, trimming to the token budget. Replaces the ad-hoc `buildSystemPrompt` + `buildHistory` call in the send pipeline.
- Rolling summaries: `summaries` table wired up (repository + queries); summarize-on-eviction after a reply; summary injected into the system prompt; idempotent via `upToMessageId`.
- Record token `usage` on assistant messages (the column exists) so budgets can be tuned with real numbers.
- Live-provider check (carried over from spec 08): one real reply from a saved OpenRouter or xAI key.

**Out (deliberately):**
- Memory layers (user profile, persona/chat memories) — spec 12. `assemble` leaves a documented seam for them.
- The persona `memoryModel` slot and its UI — spec 12; summarization uses the chat model until then.
- Per-chat model switcher (spec 08 follow-up), cost display (roadmap #9), stop/regenerate, voice samples, prompt-caching instrumentation.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Heuristic token estimate (`estimateTokens`), roughly chars/4 with per-message overhead | Estimates only drive trimming and thresholds; the provider's `usage` is the real number and gets stored from this spec on. No dependency, works for any language well enough | Shipping a BPE tokenizer (bundle weight, still approximate for non-English, overkill for budgeting) |
| Context window from a static map in `lib/providers`, default **8192** when unknown | Unknown or local models are the dangerous case; a small default never overflows. Tunable per model id as we learn | Fetching `context_length` from provider `/models` at runtime (extra requests, still needs a fallback, and custom endpoints vary) |
| Budget = `contextWindow - outputReserve (2048)`, and input capped at **~6000 tokens** (architecture section 9) to start | Conservative until real `usage` data says otherwise; constants exported for tuning | Trusting the full window for input |
| Drop order when over budget: oldest recent turns first; persona card, texting rules and summary never dropped | The summary already covers the old turns (architecture section 9); the card must not drift | Dropping the summary; trimming the persona card |
| **Summarize-on-eviction:** after a stored reply, if unsummarized messages exceed `WINDOW + 20` (50), summarize the oldest chunk down to 30 unsummarized and merge into the rolling summary | Ties the summary exactly to what the window drops, so nothing is lost and the trigger has hysteresis (no summarizing every turn) | Periodic timers; summarizing on every message (cost, principle 5) |
| Summarizer model = the persona's chat model, until spec 12 adds the cheap `memoryModel` slot | One request per trigger, only when messages would be evicted; the slot UI is spec 12's scope. Stated deviation from principle 5, temporary | Building the memory-model picker now |
| Summary pass runs in the background after the reply is stored; failure is silent and retried on the next trigger; `upToMessageId` advances only after a successful store | Client-only, best-effort (architecture section 11); idempotent, never blocks sending | Blocking the send on a summary; marking messages failed when summarization fails |
| `assemble` stays pure in `lib/chat` and takes the summary text as a parameter; the UI reads the summary via TanStack Query and passes it in | `lib` never imports `data` (conventions); testable without Appwrite | `assemble` fetching its own data |
| One summary row per chat, updated in place (latest `version` wins), text stored with the merged summary | Architecture section 5 "the latest row per chat is the current rolling summary"; one row keeps queries trivial | Appending a row per chunk and picking the latest |

## Design
```
send(text)                                        (conversation.tsx)
  store user message
  resolve model -> contextWindow(modelRef)
  summary = useChatSummary(chatId)                (TanStack Query, src/data/summaries)
  { system, messages } = assembleContext({
      personaCard, now, summary, history, inputBudget })
  streamText -> bubbles -> store (record usage from response)
  maybeSummarize(chatId, ...)                     (background, best-effort)
```

**Layers in the system prompt** (stable first, for future prompt caching; architecture section 9):
1. Persona card (stable)  2. Texting rules (stable)  3. Rolling summary (slow)  4. Clock (last, changes every turn).
Voice samples / user profile / memories slots are named but not implemented here (spec 12+).

**Budget math:** `inputBudget = min(contextWindow - 2048, 6000)`. Fixed parts (card + rules + summary) are measured first; the remainder is filled with the newest turns, oldest dropped first. `assembleContext` returns what it dropped for debugging.

**Summary trigger** (`maybeSummarize`): count messages after `upToMessageId`; if > 50, take the oldest so that ≤ 30 remain, send one request ("merge these into the summary"), store, advance `upToMessageId`. Empty chat or locked vault → skip silently.

## How it was built
- **`src/lib/chat/tokens.ts`** — `estimateTokens` (≈ chars/4, floor 1) and `MESSAGE_TOKEN_OVERHEAD`.
- **`src/lib/chat/assemble.ts`** — `inputBudget` (`min(window − 2048, 6000)`, floor 1024) and `assembleContext`, which layers the system prompt stable-first (card → texting rules → rolling summary → clock), then fills recent turns newest-first until the budget runs out; the newest turn always goes out; returns `droppedTurns` for debugging. `context.ts` lost `buildSystemPrompt`/`buildHistory` (replaced); it keeps `TEXTING_RULES`, `HistoryMessage`, `MAX_CONTEXT_MESSAGES` and gained `clockLine` and `toModelMessages`.
- **`src/lib/chat/summarize.ts`** — `summarizeChat` (one `generateText` call, no retries) over `mergeSummaryPrompt`, which merges the previous summary with the chunk. Uses the persona's chat model for now (spec 12 moves it to `memoryModel`).
- **`src/lib/chat/stream-reply.ts`** — `streamBubbles` now yields `{text, usage}`; usage rides on the final bubble (known only at stream end). Known edge: if every bubble completed mid-stream, no bubble remains to carry usage and it is unreported.
- **`src/lib/providers/context-windows.ts`** — `contextWindowFor(provider, modelId)` over a small verified map (`xai:grok-4`, two Groq llama ids, one bare-model entry) and `DEFAULT_CONTEXT_WINDOW = 8192`. Irrelevant for big windows today because the 6000 cap binds first; it protects small/local models.
- **`src/data/summaries/`** — `Summary` type; `planSummary` (pure, generic over message type: >50 unsummarised → summarize the oldest down to 30; skips when the cursor aged out of the loaded page so it can never double-summarize); `getSummary`/`saveSummary` (create-then-update-in-place, `version` bumped, `tokens` estimated); `useChatSummary`/`useSaveSummary` queries with direct cache writes.
- **Usage recording** — `messages.usage` (JSON `{inputTokens, outputTokens}`, `null` per side when the provider omits them) written by `appendMessage` on the final bubble, parsed back by `parseUsage` on read.
- **`conversation.tsx`** — `generateReply` assembles with `contextWindowFor(...)` and the summary, stores usage from the last bubble, then runs `runSummaryPass` over the full thread: plan → one summary request → save. Failures are swallowed (`catch`), retried on the next trigger because the cursor never advanced.
- Tests: `assemble.test.ts` (tokens, budget, layering, drop order, newest-turn guarantee, system counted, empty-message skipping, summary prompt), `summary-plan.test.ts` (trigger, window cut, cursor scoping, aged-out cursor, empty chat), `context-windows.test.ts`.

## Acceptance
Verified 2026-11-29:
- **Unit tests (46 total, 15 new)** cover every pure behaviour listed above.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` and `npx vite build` pass.
- **Live provider (real Groq key, owner's Chrome):** a real reply streamed into three stored bubbles after a reload; the captured outgoing request matched `assembleContext` exactly — persona card, texting rules, clock, and the stored history oldest first, with no summary layer yet (9 messages, under the trigger). Spec 08's live-provider gap is closed for Groq.
- **Mock-provider browser run (60 exchanges, owner's account):** the context window bound exactly as designed — verbatim history grew to a **75-message ceiling** (~the 6,000-token input cap) and stayed there; at 52 messages past the cursor exactly **one** summary pass fired, saved, and every later request carried `Earlier in this chat (summary):` in the system prompt; after a reload the page sent **zero** requests to the mock — no re-summarize, idempotent via `upToMessageId`. The model selector listed the mock's models, and the persona's model id reached every request.

**Incidental finding (follow-up):** while the mock's summarizer responses were malformed, the pass retried **once per exchange** (never bursting) with the full 72-message chunk each time — correct per the idempotent-by-cursor design, but on a real provider that is a fat paid request every turn until a save succeeds. Consider a back-off (skip until N more messages after a failed attempt) in spec 12.

## Open questions / follow-ups
- Tune the 6000-token input cap and thresholds once real `usage` lands (roadmap #9 adds the cost display that surfaces this). Groq's free-tier per-model TPM limit observed live is 8000 tokens, which makes the 6000 input cap a sensible default for it.
- Prompt caching: verify prefix stability helps on OpenRouter/xAI once usage+cache tokens are visible.
- ~~Spec 12: add the `memoryModel` slot and move summarization onto it.~~ Done in spec 14.
