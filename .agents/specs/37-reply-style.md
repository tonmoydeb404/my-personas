# 37 · Reply style (asked-for detail beats the texting default)

> Status: done (browser check pending) · Depends on: 08, 11, 15, 32, 33, 34 · Last updated: 2026-12-09

## Goal

When the user explicitly asks a persona for a long, descriptive answer, the persona still replies with two short bubbles. The owner compared this app against kynic (their earlier React Native chat app) and found the difference is not the SDK, the token limits, or the plumbing — both send no `maxOutputTokens`, both use AI SDK v7, both split replies into bubbles. The difference is the prompt: kynic's rules carry explicit escape hatches ("go longer only when the moment genuinely warrants it", "scale length to the scene") and a per-conversation mode lever, while this app's `TEXTING_RULES` forbid length with no exception. Worse, three layers reinforce shortness at once: "Short messages. Usually one to three messages", "Match the length … of what they write" (the request for detail is itself a short message, so the rule fights the request), and the measured style line's "Mirror this naturally" on top of "the user writes very short messages".

The fix keeps the texting default — it is the product (architecture section 10, spec 33) — but gives explicit requests and descriptive personas a real path to length: an escape hatch in the rules, per-persona reply style (like spec 34's temperature knob), and evals that can see the regression.

## Scope

**In:** the length rules in `TEXTING_RULES` (escape hatch, softened matcher, card-wins clause); a `replyStyle` enum column on `personas` (`texting` default, `descriptive`) pushed with the schema; defensive parse, repository mapping, a "Reply style" Select in the persona editor's Advanced section; `assembleContext` rendering the rules per style; the measured style line deferring to explicit requests; a `lengthMismatch` voice detector with fixtures; drafter wording that no longer describes the app as "short messages" unconditionally.

**Out (deliberately):** a roleplay/narration mode with `*asterisk*` actions (kynic-parity, a separate behavioural change — follow-up); markdown re-legalisation (descriptive prose works in bubbles; the no-lists rule stays); `bubbleStyle` (pacing, not length — spec 35's follow-up); `maxOutputTokens` (neither app caps chat output; provider defaults already exceed any texting reply, and a cap here could only truncate); per-chat style override; context caps (`INPUT_TOKEN_CAP` bounds input, not output length).

## Audit findings (from the kynic comparison, 2026-12-09)

| # | Gap | Where | Effect |
|---|---|---|---|
| A1 | "Short messages. Usually one to three messages." has no exception; system prompts outrank user messages, so "give me a long descriptive answer" loses. | `TEXTING_RULES` (`context.ts`) | The reported case: explicit asks for detail still earn two short bubbles |
| A2 | "Match the length, tone and language of what they write." — the request is itself short, so matching it forbids the long answer it asks for. | `TEXTING_RULES` | The rule meant to stop paragraphs of unsolicited explanation blocks the solicited ones |
| A3 | No card-wins clause on the length rules: a storyteller persona whose card says "writes long, detailed paragraphs" is contradicted by the rules every turn. Same shape as spec 33's B7 (relationship line vs card). | `TEXTING_RULES` | Descriptive personas are impossible to author |
| A4 | The measured style line says "Mirror this naturally" right after "the user writes very short messages" — mirroring shortness fights an explicit ask for detail every turn. | `renderStyleLine` (`style.ts`) | Third shortness anchor stacked on A1–A2 |
| A5 | No lever: kynic has per-conversation modes (natural/roleplay/auto); this app is hardwired to texting. | product | The user cannot make a persona descriptive even when they want to |
| A6 | The evals cannot see the regression: nothing flags "asked for detail, got a one-liner". | `voice.ts`, `chat.evals.test.ts` | Same blind spot shape as spec 33's A5 |
| A7 | The drafter prompt describes the app as telling every persona "short messages" — drafted cards inherit the wrong description. | `generate-card.ts` | Cosmetic but keeps the docs untrue after this spec |

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Escape hatch + softened matcher as *rule text*, not a new prompt layer | The contradiction lives inside `TEXTING_RULES`; fixing it where it is keeps one coherent rule block and the stable layer order (spec 33's diagram) untouched | A separate "length policy" layer (two blocks pull against each other; models resolve conflicts unpredictably) |
| Card-wins clause on the shortness bullet ("unless your persona card says you write longer") | Established pattern: spec 33 B7 prefixed the relationship lines the same way; cards stay the single place a persona's voice is defined | Dropping the shortness rule entirely (loses the texting default the product is) |
| Per-persona `replyStyle` enum (`texting` \| `descriptive`), not a per-conversation mode | Personas are the product's unit of voice (specs 05, 34); a persona is "a friend who texts" or "a mentor who explains" — that identity does not flip per chat; per-chat adds UI and state for no observed need | Per-chat override (kynic's shape); three+ modes now (roleplay is a bigger behavioural change, follow-up) |
| The length bullets swap per style inside one builder (`textingRules(style)`), `TEXTING_RULES` stays as the default | Descriptive cannot be an addendum on top of "Short messages" — the prompt must not contradict itself; a builder keeps one rule block per request | Appending a "write longer" block after the shared rules (self-contradicting prompt); two independent rule arrays (drift) |
| `descriptive` swaps the shortness bullets for fuller-message permission and keeps everything else (bubble protocol, no markdown, no recaps, no AI mention) | The product is a texting app; even descriptive answers should arrive as bubbles, not one markdown wall — the bubble splitter and the WhatsApp feel depend on it (spec 08) | Relaxing the no-markdown rule for descriptive; one giant bubble |
| Column is a nullable enum with DB default `texting`; domain type is non-null with `parseReplyStyle` falling back to `texting` | Deploy changes nothing until the user touches the knob (spec 34's decision, applied to an enum); defensive parsing is the house style (`parseModelRef`, `parseVoiceSamples`) | Required column (migration backfill noise); `texting`/`descriptive`/null tri-state in the domain |
| The style line gains "unless they ask for something different this time" instead of request-detection logic | One word-level change defuses A4 with no classifier; regex detection of "asks for length" is brittle and the voice detector now covers the eval side | Suppressing the style line when the latest message looks like a request (regex maintenance, surprising toggles) |
| `lengthMismatch(request, reply)` is keyword-gated and conservative (explicit asks only, under 200 chars flags) | Evals must not flag legitimate short answers to short questions; false positives would rot trust in the suite the way over-eager detectors do | Measuring "reply much shorter than request" heuristics for every turn |
| No `maxOutputTokens` change | Chat sends none today (same as kynic); provider defaults already allow long replies — the reported truncation was behavioural, not a hard cap | Setting a generous explicit cap (a second knob to document, no observed need) |

## Design

Rule text changes (texting style; the escape hatch and matcher are shared, the length bullets swap per style):

```
- Short messages unless your persona card says you write longer. A blank line separates
  messages; never put a blank line inside one message.
- Usually one to three messages. If their message needs little, reply with little —
  "ok", "lol" or a quick reaction is a complete reply.
- Match their tone, language and length — unless they ask for more.
- Short is the default, not a cap: when they ask for an explanation, a description or a
  long answer, give what the request deserves, in your own voice, still split into
  messages at natural points.
```

`descriptive` replaces the first two bullets and the matcher with:

```
- Fuller messages: real sentences, complete thoughts, as much detail as the moment or
  their request deserves. A blank line separates messages; never put a blank line inside
  one message.
- Match their tone and language; your fuller style is the default, and a request for
  detail only confirms it.
```

Everything else in the block (no markdown, no recaps, acknowledgement rule, question rule, opinions, AI mention) is shared and unchanged — spec 33's audited substrings all survive.

Layer order is unchanged (spec 32's diagram); only the rules layer's content varies by persona:

```
persona card → voice samples → TEXTING_RULES(replyStyle) → [CONTEXT_RULES] → …
```

Data flow (spec 34's temperature precedent, applied to an enum):

```
personas.replyStyle (string enum | null, DB default "texting")
  → Persona.replyStyle / PersonaInput.replyStyle (ReplyStyle, non-null)
  → persona editor: Advanced → "Reply style" Select (Texter / Descriptive)
  → conversation → assembleContext({ replyStyle }) → textingRules(style)
```

## How it was built

- **`src/lib/chat/context.ts`**: `ReplyStyle` type; `LENGTH_RULES` per style; `textingRules(style)` builder; `TEXTING_RULES` = default; the shared bullets gain the escape hatch, the softened matcher and the card-wins clause.
- **`src/data/personas/persona.ts`**: `ReplyStyle` re-export, `DEFAULT_REPLY_STYLE`, `REPLY_STYLE_OPTIONS` (`{ value, label, hint }`), `parseReplyStyle`; `replyStyle` on `Persona`/`PersonaInput`.
- **`src/data/personas/persona-repository.ts`**: row → `parseReplyStyle`, input → column.
- **`src/lib/chat/assemble.ts`**: `replyStyle` param (default `texting`), rules layer built per style.
- **`src/features/chat/conversation.tsx`**: passes `persona.replyStyle`.
- **`src/features/personas/persona-form.tsx`**: "Reply style" Select in Advanced, saved with the persona.
- **`src/lib/memory/style.ts`**: style line defers to explicit requests.
- **`src/lib/chat/voice.ts`**: `lengthMismatch` (keyword-gated, conservative).
- **`src/lib/personas/generate-card.ts`**: drafter parenthetical updated (A7).
- **`appwrite.config.json`**: `personas.replyStyle` enum attribute (`texting`, `descriptive`, default `texting`), pushed with `appwrite push tables --all` (owner, CLI key).
- Tests: 9 new (rule text: escape hatch present, spec 33 substrings intact, descriptive drops the shortness bullets; assemble layer order with `descriptive` vs the texting default; style-line defer wording, directly and via the assembled prompt; `parseReplyStyle` pass-through and fallbacks; `lengthMismatch` flag/pass fixtures); 179 total.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- Owner: ~~`appwrite push tables --all`~~ done 2026-12-09 (column created; spec 38's `roleplay` element landed in the same push), then in the browser set a persona to "Descriptive", save, reload — the Select keeps the choice; ask that persona for a long descriptive answer and get multi-bubble descriptive prose; a Texter persona asked for detail also gives a real answer (escape hatch); neither repeats the situation (spec 33's live acceptance still holds).

## Open questions / follow-ups

- Roleplay/narration mode (`*asterisk*` actions, kynic's roleplay/auto modes) as its own spec if the owner wants it.
- Drafter sets `descriptive` automatically when the idea clearly describes a writer/storyteller persona.
- If small models ignore the escape hatch (spec 33's A6 pattern: rules raise the floor, the model tier decides the ceiling), the lever is the suggested-model-tier feature (architecture section 10), not more rules.
