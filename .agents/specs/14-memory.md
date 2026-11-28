# 14 · Memory

> Status: done · Depends on: 00 (sections 9, 11, 13), 05, 08, 11 · Last updated: 2026-11-29

## Goal
The persona should remember the user across chats: facts said once ("I moved to Berlin", "call me Tonmoy") persist, stay visible and editable, and are injected into every relevant conversation — while the user pays as little as possible for the background work.

## Scope
**In:**
- The `personas.memoryModel` slot (column exists): data field, persona-form picker defaulting to "Same as chat model"; rolling summaries move onto it (spec 12 follow-up).
- Memories data layer (`src/data/memories/`): type, repository, queries, realtime invalidation.
- The extraction pass (architecture section 11): structured add/update/delete ops from messages since `chats.memoryCursor`, supersede instead of delete, `userEdited` rows untouchable, lock via `memoryLockUntil`, back-off after failures (spec 11's finding).
- Retrieval without embeddings (roadmap #8 defers them): keyword + importance + recency + pinned scoring, top-K per tier, injected as new `assembleContext` layers; `lastUsedAt`/`useCount` updated lazily.
- "What I remember" in the session-details panel: grouped by tier, edit, delete, pin.
- `personas.isolated`: skip the global-memory layer.

**Out (deliberately):** embeddings and re-embed flows (spec 15 / roadmap #8), measured style cards and relationship state (roadmap #7), sensitive-fact confirmation queue (the prompt steers scope instead), chat-tier memory screen beyond listing, private mode.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Pass runs after a reply and on chat open, when ≥ 10 unprocessed messages (`MEMORY_TRIGGER`) | Client-only: no idle timer survives a closed tab; catch-up on open is the reliable trigger. 10 keeps cost low while catching things up quickly (architecture's 30+ is a tunable constant here) | Server-side timers; summarizing on every message (principle 5) |
| Back-off: after a failed pass, skip until 4 more messages exist | Spec 11 live run showed a persistently failing save retries every turn with a fat chunk — real money each time | Same-turn retries; failing silently forever with no retry |
| Lock = `chats.memoryLockUntil` set 3 min ahead while a pass runs; cleared on success or failure | Two tabs/devices opening the same chat would double-extract | Relying on cursor alone (last-write-wins could duplicate ops) |
| Model output is JSON parsed defensively (not structured outputs) | Provider-agnostic: the parser is pure, unit-tested, tolerant of markdown fences and malformed ops | `generateObject` / provider JSON modes (locks to capable models, breaks cheap ones) |
| `userEdited` memories are **excluded from the pass input** | The model cannot overwrite what it cannot see; stronger than a prompt rule | Telling the model not to touch them |
| Delete = `supersededBy: 'removed'` marker, not a hard delete | Architecture: superseded rows are kept so the user can undo | Hard delete from the pass |
| Retrieval scoring: keyword overlap (3×) + importance (0.6×) + recency + pinned (2×), top 6 user / 6 persona / 4 chat, ≈ 650-token cap in the caller | Embeddings land in spec 15; keyword scoring is pure and testable, and the tiers keep every layer small | Cosine over vectors now; dumping all memories into the prompt |
| `lastUsedAt`/`useCount` updated only when stale > 1 h, capped 12 rows, fire-and-forget | Ranking needs the signal but 10+ writes per reply would chew Appwrite quota | Writing on every retrieval |
| `assembleContext` stays memory-agnostic; callers pass pre-ranked, capped memory lines | Keeps the pure function's shape from spec 11; the 800-token memory budget lives in the caller (architecture section 9) | Memory-aware trimming inside `assemble` |
| Extraction input: ≤ 40 newest unprocessed messages, ≤ 60 existing memories, numbered `[1]..[N]` so ops can cite `source` indexes → mapped to message ids in `sources` | Bounded cost per pass; `sources` stays truthful | Unbounded input; inventing source ids |
| Sensitive scope rule lives in the prompt ("health, finances, private disclosures → chat scope") | Prompt-steered, defensive default; a confirmation queue is a later refinement | Hard-coded keyword filters (language-dependent, brittle) |

## Design
- **Pass flow** (`conversation.tsx`): reply stored → `runMemoryPass(chat, persona, messages)`; also once on chat open. `planMemoryPass` (pure): unprocessed = messages after cursor; null if `< 10`, or `< cursorFailedAt + 4` after a failure, or lock held. Sets lock → one `generateText` on the memory model → apply ops → advance cursor → clear lock.
- **Extraction prompt**: system explains scope tiers, one-atomic-fact-third-person rule, sensitive→chat steering, and that later messages win. Input: numbered transcript + existing memories with ids. Output: `{"ops":[{"op","id"?,"text"?,"scope"?,"kind"?,"importance"?,"confidence"?,"source"?}]}`.
- **Apply ops** (`memory-repository.ts`): `add` → create (scopeId = user/persona/chat id, `sources` from cited index); `update` → update text/kind/importance/confidence if row exists and not userEdited; `delete` → `supersededBy: 'removed'`.
- **Context layers** (architecture section 9): between texting rules and the summary — "What you remember about the user" (skipped when `persona.isolated`), then "What you remember about this person". Rendered as `- (kind) text` lines.
- **UI**: persona form gains a Memory model select (`Same as chat model` default + the connection/model picker from spec 08's addendum). Session details gains "What I remember": three groups, each row text + kind badge + pin / edit / delete.

## How it was built
- **`src/lib/memory/`** (pure): `types.ts` (scope/kind vocabularies with fallbacks), `extract.ts` (`buildExtractionMessages` + `parseMemoryOps` — fence-stripping, defensive field validation, 12-op cap, source-index→message-id mapping), `retrieve.ts` (keyword-overlap + importance + recency + pinned scoring, `MEMORY_TOP_K`, `renderMemoryLines`), `pass.ts` (`extractMemories`, one `generateText`, no retries).
- **`src/data/memories/`**: `Memory` type, `planMemoryPass` (trigger/back-off/lock, cursor-aged-out skip, 40-message chunk), repository (`listMemories` per scope with `supersededBy is null`, `applyMemoryOps` with the `userEdited` double-guard, `touchMemories` at most 12 rows/hour each), queries + realtime invalidation of `memories` in `use-realtime-sync`.
- **Personas**: `memoryModel` (JSON column, `null` = chat model) and `isolated` through the data layer; persona form gained a **Background model** picker (extracted the spec 08 model picker into a reusable `ModelPicker`) and an Isolated checkbox.
- **`conversation.tsx`**: `memoryResolution` (memory model, falling back to chat), retrieval against the last user message on every reply, `touchMemories` fire-and-forget, `runMemoryPass` (lock → extract → apply → cursor, back-off ref on failure) after each reply and once on chat open; the summary pass moved onto the background model (spec 12 follow-up).
- **`assembleContext`** gained `userMemories`/`personaMemories`/`chatMemories` line layers (stable-first order preserved); isolation stays caller-side.
- **`session-details.tsx`** renders the new **What I remember** panel (`src/features/memory/remember-panel.tsx`): three tiers, edit/forget/pin, `edited` marker, isolated note.
- **Chat deletion** (spec 13's flow) now deletes chat-scope memories too, and `deleteChatRows` was throttled to batches of 3 with 600 ms pauses after live 429s.
- Tests: 22 new (ops parsing incl. fences/garbage/caps/source mapping, pass planning incl. back-off and lock, retrieval ranking, assemble memory layers); 68 total.

## Acceptance
Verified 2026-11-29 (all live in the owner's Chrome against real Groq):
- **Unit tests (68 total, 22 new)**; `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- **Extraction**: said "I just moved to Berlin last week, and I adopted a dog named Rex (beagle)" in Kaisen's chat; at 11 messages the pass fired on the background model (`openai/gpt-oss-20b`), the captured request matched `buildExtractionMessages` exactly, and the response's ops created two `user`-scope memories (source line cited correctly). Reasoning tokens stayed out of the parsed text.
- **Display**: "What I remember" shows both memories under "About you" with kind badges and importance; session details also surfaced recorded usage (635 in · 35 out).
- **Cross-chat retrieval**: a brand-new chat asked "what's my dog's name, and where do I live?"; the request's system prompt carried `What you remember about the user:` with both lines, and the reply answered "Rex." / "And you're in Berlin now."
- **User edit wins**: editing the Berlin memory in the panel persisted ("Lives in Berlin (moved November 2026)") with the `edited` marker; the row is now invisible to future passes.
- **Background model picker**: the persona form listed Groq's live models for the new slot; the extraction request used the chosen cheap model.

## Open questions / follow-ups
- Tune trigger/back-off once real usage lands.
- Spec 15: embeddings (in-browser default), retrieval upgrade, re-embed on model change.
- Memory confirmation queue for low-confidence or sensitive items.
