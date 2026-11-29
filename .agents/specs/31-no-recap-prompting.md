# 31 · No-recap prompting (replies stop describing the situation)

> Status: done · Depends on: 08, 11, 20, 21 · Last updated: 2026-11-29

## Goal

Replies kept restating what the user had just said and narrating the situation back ("so you're saying…", "okay, I get it — the situation is…") before actually answering. That reads like an AI agent, not a person texting. The chat should feel like a real person: they answer directly, and they only describe or summarise the situation when the moment genuinely calls for it.

## Scope

**In:** the prompt layers of every chat request (`TEXTING_RULES`, how the memory/summary layers are framed), the persona-drafter prompt (so AI-generated cards inherit the rule), and the offline evals so the behaviour is guarded.

**Out (deliberately):** no plumbing changes — the send pipeline, budgeting and bubble protocol stay as they are. Voice samples (architecture §9 layer 2, never built) are a separate follow-up spec; `temperature` likewise. The memory-extraction and summary prompts stay unchanged (extraction already says "Do not restate what you already know").

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Fix at the instruction level, inside the existing system prompt | The pipeline sends messages verbatim; the recap habit comes from what the prompt does not say, not from how it is sent | Rewriting history, preprocessing user messages (more moving parts, could distort the log) |
| Add explicit anti-recap rules to `TEXTING_RULES` | It rides in every request and already encodes the "feels human" rules; the model defaults to assistant-style restating unless told otherwise | Relying on persona cards to mention it (users write/draft cards; the default card must not need editing for baseline behaviour) |
| Frame memory/summary layers as known background: "use silently, never narrate" | Layers titled "What you remember…" read like material to report on; the style line already proved the fix ("Mirror this naturally — do not mention it") | Renaming the blocks only (titles still invite recitation without an explicit usage rule) |
| Include the framing layer only when memories or a summary are present | A dangling "notes below" with nothing below would be noise; when present it always sits in the same slot, so prompt caching is unaffected | Always include (noise on brand-new chats) |
| Add a `recap-opener` detector to `assistantVoiceIssues` and fixtures | The evals previously could not see this failure at all (spec 21's blind spot); conventions require evals with prompt changes | Live/model-based evals (out of scope; the suite is offline and provider-free) |
| Keep the detector conservative (no bare "sounds rough", no "you mentioned X") | Recalling earlier facts ("how did the interview go?") is desired behaviour (architecture §10); only immediate restatement lead-ins are flagged | Flagging every empathetic or memory-callback opener (would criminalise good texting) |

## Design

System-prompt layer order stays stable-first (architecture §9):

```
persona card → TEXTING_RULES → [CONTEXT_RULES] → user memories → persona memories
→ chat memories → style line → relationship line → summary → clock → recent turns
```

- `TEXTING_RULES` gains: answer directly, never repeat/rephrase what the user just said, never open by describing the situation, recap only when asked or truly needed.
- `CONTEXT_RULES` (new, in `context.ts`): the memory/summary notes are things you already know — use them silently, never recite or narrate them unless the user asks.
- `DRAFT_SYSTEM` (persona drafter, spec 20) lists the no-recap rule among the rules it must render "in plain words" into generated cards.
- `assistantVoiceIssues` gains a `recap-opener` check; evals assert the detection and the prompt shape (rules present, framing between rules and memory blocks, absent on empty chats).

## How it was built

- `src/lib/chat/context.ts`: two new rules in `TEXTING_RULES`; new exported `CONTEXT_RULES` constant.
- `src/lib/chat/assemble.ts`: includes `CONTEXT_RULES` after `TEXTING_RULES` when any memory tier or the summary is non-empty.
- `src/lib/personas/generate-card.ts`: `DRAFT_SYSTEM` requires generated cards to include the no-recap rule.
- `src/lib/chat/voice.ts`: `recap-opener` issue in `assistantVoiceIssues`.
- `src/lib/chat/chat.evals.test.ts`: recap-opener fixtures (flagged and allowed cases) and prompt-shape assertions.
- `src/lib/chat/assemble.test.ts`: framing layer presence/order/absence tests.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- Eval fixtures: recap openers flagged; genuine answers and memory callbacks pass.
- Prompt shape: `CONTEXT_RULES` sits between `TEXTING_RULES` and the memory blocks; absent when a chat has no memories and no summary.
- Manual: replies to a plain statement answer it directly without restating it.

## Open questions / follow-ups

- Voice samples (architecture §9 layer 2) — never built; separate spec. Anchoring the voice should further cut generic assistant habits.
- `temperature` from the persona schema (architecture §5) is not wired to `streamText`.
