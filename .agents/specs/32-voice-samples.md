# 32 · Voice samples (3–5 example exchanges anchor the voice)

> Status: done (browser check pending) · Depends on: 08, 11, 20, 26, 31 · Last updated: 2026-11-29

## Goal

Persona cards describe a voice in adjectives, but adjectives do not anchor it — architecture section 10 says "voice samples beat adjectives". With only a card, models still fall back to generic assistant habits (the recap problem spec 31 fought is one symptom). Every persona should carry 3–5 short example exchanges that show how they actually talk, sent with every message, so replies sound like *that* person.

## Scope

**In:** the Appwrite column already exists (`personas.voiceSamples`, longtext — created with the original schema push, spec 04, never wired up; no migration needed). This spec wires it end to end: domain type + defensive parser, repository mapping, a stable system-prompt layer after the persona card (architecture section 9, layer 2), the persona editor UI, and AI drafting of samples (specs 20/25 flow).

**Out (deliberately):** no per-layer token budget enforcement — the system prompt is measured as a whole against the input budget already (spec 11); 5 capped samples cost well under the 800 tokens architecture budgets for card+samples. No samples for memory/summary prompts. No editing of samples from the chat screen.

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Shape: `Array<{user, reply}>` | An exchange is exactly one user line and one persona line; simpler than full message arrays and renders deterministically | Full `HistoryMessage` arrays (heavier, invites multi-turn samples that bloat the budget) |
| Inject as a system-prompt layer right after the persona card, before `TEXTING_RULES` | Architecture section 9 numbers it layer 2; card and samples are both stable, so prompt caching is unaffected (spec 31's framing note keeps its slot) | Few-shot messages inside `messages` (unstable prefix, interacts with the trimming loop) |
| Rendered as "Examples of how you text … do not copy them literally" with `User:` / `You:` lines | Second person matches the cards; the no-copy clause stops the model parroting a sample back as a real memory | Persona-name labels (cards are second person; a name would need threading through `assembleContext`) |
| Samples are never dropped by the budget | They are the voice anchor; dropping them mid-chat would shift the persona (same reason the card is never dropped) | Treating them as droppable like old turns |
| Hand-editing UI: pairs of short inputs, add/remove, capped at 5 | Matches the data shape; texting samples are one-liners | One big free-text box (format ambiguity, worse validation) |
| The AI drafter also drafts 3 samples and revisions keep them unless asked | Most users will not hand-write samples; drafted ones make the feature default-on (spec 20 principle: the drafter fills the fields, the user reviews) | Samples only via manual entry (feature would go unused) |
| Parser clamps: max 5 samples, each side trimmed to `PERSONA_LIMITS.voiceSampleChars` (240), malformed rows dropped | Stored JSON is user- and model-written; defensive parsing is the house style (`parseModelRef`, `parseMemoryOps`) | Trusting the stored shape |
| Empty samples serialize as `null` | Keeps rows clean and matches the other optional columns | Storing `[]` |

## Design

System-prompt layer order (supersedes the diagram in spec 31):

```
persona card → voice samples → TEXTING_RULES → [CONTEXT_RULES] → user memories
→ persona memories → chat memories → style line → relationship line → summary → clock
```

```
Examples of how you text (match this voice, do not copy them literally):
User: feeling kinda off today
You: rough day? want to talk about it or want a distraction
```

`PersonaDraft` gains `samples` (optional in the parsed JSON for backwards compatibility with existing drafts); `DRAFT_SYSTEM` asks for exactly 3 short exchanges in the persona's own texting style and language; `REVISION_RULE` keeps them unchanged unless the change request says otherwise.

## How it was built

- `src/data/personas/persona.ts`: `VoiceSample`, `parseVoiceSamples`, limits (`VOICE_SAMPLE_LIMIT`, `voiceSampleChars`), fields on `Persona`/`PersonaInput`.
- `src/data/personas/persona-repository.ts`: row mapping and column serialization.
- `src/lib/chat/assemble.ts`: `voiceSamples` param and the stable layer.
- `src/features/chat/conversation.tsx`: passes `persona.voiceSamples`.
- `src/lib/personas/generate-card.ts`: draft shape, `DRAFT_SYSTEM`, revision wording, clamping parser.
- `src/features/personas/persona-form.tsx`: samples editor (add/remove rows, limits), draft application, save.
- `src/features/personas/persona-generator.tsx`: applies drafted samples.
- Tests: `persona.test.ts` (parser), `assemble.test.ts` (layer position), `generate-card.test.ts` (draft parsing/prompt).

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- Persona editor: add, edit and remove samples; saved and reloaded intact; drafted personas arrive with samples.
- Chat request: the examples layer appears between the card and the texting rules; absent when the persona has none.
- Manual: a persona with samples visibly talks closer to them; samples do not get quoted back as real events.

## Open questions / follow-ups

- Should the drafter offer "rewrite just the samples" as a targeted action (spec 25 flow)?
- Architecture `temperature` and `bubbleStyle` columns remain unwired (same state as before this spec).
