# 14 · Memory

> Status: in-progress · Depends on: 00 (sections 9, 11, 13), 05, 08, 11 · Last updated: 2026-11-29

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
To be filled when done.

## Acceptance
- Unit tests: ops parsing (fences, malformed, caps, source mapping), pass planning (trigger, back-off, lock), retrieval scoring and caps, `assembleContext` memory layers incl. `isolated`.
- Mock-provider browser run: extraction produces a memory from a stated fact; memory appears in "What I remember"; a second chat with the same persona references it; user edit survives the next pass.
- Live check with the owner's Groq key (cheap model as the memory model).
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.

## Open questions / follow-ups
- Tune trigger/back-off once real usage lands.
- Spec 15: embeddings (in-browser default), retrieval upgrade, re-embed on model change.
- Memory confirmation queue for low-confidence or sensitive items.
