# 38 · Roleplay reply style (narration in asterisks)

> Status: done (browser check pending) · Depends on: 08, 33, 37 · Last updated: 2026-12-09

## Goal

Spec 37 gave personas a reply-style knob (`texting` / `descriptive`) but deliberately left roleplay out. The owner's earlier app kynic ships a roleplay mode whose rules the owner is happy with: the persona acts fully in character, wraps narration, actions, expressions and scene description in single asterisks (`*looks up and smiles*`), keeps spoken words plain, splits the reply into short beats, and scales length to the scene. This spec ships that as the third value of the same knob, adapted to this app's bubble protocol.

## Scope

**In:** a `roleplay` value on `replyStyle` (rules block, editor option, defensive parse, `personas.replyStyle` enum elements); eval fixtures for the roleplay rule text and assembled prompt.

**Out (deliberately):** kynic's "auto" mode (model decides when to narrate — a middle-ground prompt with real ambiguity about when narration earns its place; follow-up once roleplay sees real use); styled narration rendering (bubbles show asterisks literally, the roleplay convention everywhere else); per-chat style switching; character-sheet fields (traits/interests/background as structured columns — kynic's shape; here the persona card carries them as prose, spec 33's "cards are character" decision).

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Third value of the existing `replyStyle` knob, not a separate mode system | Spec 37's knob is the established place for reply shape; the editor Select, parse path and prompt layer all exist — this is a rules block and an option row | A separate `modes` column (kynic's per-conversation shape); a `bubbleStyle` revival (pacing, wrong meaning — spec 15) |
| Narration stays in the bubble text with literal asterisks | Storage, splitter and UI are plain text (spec 08); asterisk-in-text is the roleplay convention users expect; merged history shows the model its own format, teaching the convention by example (spec 33's A3 fix) | A `narration` segment type with styled rendering (new storage shape, new UI, no observed need) |
| The roleplay block explicitly teaches the asterisk convention and scene scaling | Mechanics live only in `TEXTING_RULES`, never in cards (spec 33); adapted from kynic's `modeRules("roleplay")`, which the owner vouches for | Leaving the convention to the card |
| The shared "No markdown, headings, bullet lists or bold text." bullet stays for roleplay | Single asterisks are not markdown bold; kynic runs the same combination (asterisk narration plus a no-markdown rule) without conflict | Dropping the bullet for roleplay (reopens lists and headings) |

## Design

`LENGTH_RULES.roleplay` (replaces the texting length bullets exactly like `descriptive` does; everything else in the shared block is unchanged):

```
- Act fully in character. Wrap every narration, action, expression and scene description in
  single asterisks: *looks up and smiles*. Spoken words are plain text.
- Split the reply into short beats the way a person texts; scale each beat to the scene — a
  line or two, longer only when the scene earns it. A blank line separates beats; never put a
  blank line inside one beat.
- Match their tone and language; your narration is part of the scene, and a request for
  detail only confirms it.
```

Data flow is spec 37's, extended by one enum element:

```
personas.replyStyle ("texting" | "descriptive" | "roleplay")
  → REPLY_STYLE_OPTIONS gains "Roleplay"
  → parseReplyStyle accepts "roleplay"
  → textingRules("roleplay") renders the block above
```

The bubble splitter needs no change: beats are blank-line-separated text, asterisks ride inside them. The voice detector's `bullet-list` flag (`^[-*•]\s`) does not match `*narration*` (no space after the asterisk); a rare `* narration` misspelling flagging in offline evals is acceptable noise.

## How it was built

- **`src/lib/chat/context.ts`**: `LENGTH_RULES.roleplay`.
- **`src/data/personas/persona.ts`**: `REPLY_STYLE_OPTIONS` gains Roleplay; `parseReplyStyle` accepts `roleplay`.
- **`appwrite.config.json`**: `replyStyle.elements` gains `roleplay` (pushed together with the spec 37 column, one `appwrite push tables --all`).
- Tests: `chat.evals.test.ts` gains roleplay assertions (asterisk convention present, shortness bullets absent, mechanics survive) and an assembled-prompt case; `persona.test.ts` extends `parseReplyStyle`.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- `appwrite push tables --all` succeeded 2026-12-09 (owner CLI session; `get-column` confirms `replyStyle` available with elements `texting`, `descriptive`, `roleplay`, default `texting`).
- Owner, live: set a persona to Roleplay, chat — narration arrives in single asterisks, spoken words plain, beats split by blank lines, scene-appropriate length; Texter and Descriptive personas unchanged.

## Open questions / follow-ups

- "Auto" mode (model chooses when narration improves the moment, kynic's third mode) once real roleplay usage exists.
- Drafter suggests Roleplay for ideas that describe a roleplay persona.
