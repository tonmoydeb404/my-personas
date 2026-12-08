# 39 · Mood-matched emoji (no favourite on repeat)

> Status: done (browser check pending) · Depends on: 08, 14, 15, 20, 32, 33 · Last updated: 2026-12-09

## Goal

Personas reply with the same odd emoji regardless of mood or message. The owner reports the persona "always replies in a very odd emoji; it doesn't change according to the mood or the text". Nothing in the prompt layer ever talks about emoji, and two layers actively push *fixed* emoji habits — the same shape as spec 37's shortness problem, and spec 33's A6 applies too: small models fixate on one emoji once it appears in their examples.

## Audit findings (live data + code, 2026-12-09)

| # | Gap | Where | Effect |
|---|---|---|---|
| A1 | `TEXTING_RULES` says nothing about emoji. Models fall back to training habits; small models latch onto one emoji and repeat it every turn. | `TEXTING_RULES` (`context.ts`) | The reported symptom: one odd emoji, mood-independent |
| A2 | The drafter asks for "concrete texting habits … emoji …" with no constraint, so cards prescribe frequency with no mood-sensitivity. Live example: "You **often use emojis** … to emphasize your points" (Subhashree Sahu card, twice) | `DRAFT_SYSTEM` (`generate-card.ts`) | A quota, not a voice: emoji every message regardless of what is being said |
| A3 | Drafted samples carry emoji freely; a specific emoji in a sample is a few-shot anchor the model mirrors back. Live example: Laura's sample ends in 😏 | `DRAFT_SYSTEM` samples bullet | The anchored emoji recurs long after the moment has passed |
| A4 | The measured style line mirrors the user's emoji rate ("often emoji", ≥ 0.3) unconditionally. | `renderStyleLine` (`style.ts`) | Amplifies A1–A3; intended mirroring (spec 15) but with no mood qualifier |
| A5 | No eval can see the regression: nothing flags the same emoji across consecutive replies. | `voice.ts`, `chat.evals.test.ts` | The spec 33 A5 blind-spot shape, again |

## Scope

**In:** one emoji rule in the shared `TEXTING_RULES` block; drafter constraints (emoji as tendency in cards, at most one emoji across drafted samples); an `emoji-fixation` detector in `conversationIssues` with fixtures.

**Out (deliberately):** relaxing the style line (the mirror is spec 15's intent; the new rule's "mood fit + vary" qualifier governs how the mirror is expressed); a per-reply emoji-count detector (conservatism — one emoji per message is the rule's own text, and piling is rarer than fixation); emoji stripping or post-processing (prompting only, per spec 31/33 norms); live migration of existing cards (the rule text governs every turn; the persona editor is where a card like Subhashree's gets a human edit).

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| One shared rule bullet, all styles | Emoji habits are mechanics (spec 33: mechanics live only in `TEXTING_RULES`); texting, descriptive and roleplay all need the mood-fit clause | Per-style emoji blocks (nothing style-specific to say; roleplay's narration naturally displaces emoji) |
| "At most one, mood-fit, varied — never a favourite on repeat" as the rule's shape | Names the exact failure (habit repetition), states the correct behaviour (mood fit), and caps the pile-up in one line | "Use emoji sparingly" (too vague to change a fixation); banning emoji (loses the texting feel the product is) |
| Drafter: emoji as *tendency*, never a fixed emoji or quota; at most one drafted sample carries an emoji | A2 and A3 are drafter-authored; the drafter fills the fields and the user reviews (spec 20), so fixing the source stops new bad cards and anchors from appearing | Post-editing existing cards (their owner can see and edit them; the rule already governs the replies) |
| Detector: the same emoji in 3+ consecutive replies flags `emoji-fixation` | Mirrors `question-streak`'s shape (spec 33): conversation-level, conservative threshold, exact reported symptom | Per-reply emoji counting (not the reported issue); mood-mismatch detection (not offline-detectable) |

## Design

Shared rule bullet (after the no-markdown bullet, one line):

```
- Emoji only when one genuinely fits the mood of what you are saying: at most one, varied —
  never the same favourite on repeat.
```

Drafter changes (`DRAFT_SYSTEM`): the habits bullet gains "Emoji, if it fits the persona, is a tendency (\"rarely\", \"when joking\"), never a fixed emoji and never a frequency."; the samples bullet gains "At most one sample contains an emoji, and no emoji appears in two samples."

Detector (`conversationIssues` gains a third check): per reply, the set of emoji it contains; an emoji's consecutive-reply run reaching `EMOJI_FIXATION_STREAK` (3) pushes `emoji-fixation`.

## How it was built

- **`src/lib/chat/context.ts`**: the emoji rule bullet in the shared block.
- **`src/lib/personas/generate-card.ts`**: `DRAFT_SYSTEM` habits and samples bullets amended.
- **`src/lib/chat/voice.ts`**: `EMOJI_FIXATION_STREAK`, `emoji-fixation` in `conversationIssues`.
- Tests: rule text (emoji bullet present, prior substrings intact); detector fixtures (same emoji ×3 flags, varied/none passes, two-emoji replies pass); drafter wording (tendency clause, samples cap).

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- Owner, live: a persona that previously repeated one emoji now uses emoji rarely, mood-matched and varied; drafted personas arrive with cards that describe emoji as a tendency and samples with at most one emoji.

## Open questions / follow-ups

- If the user's own style is emoji-heavy and the persona now under-mirrors it, revisit the style line's "often emoji" clause with a mood qualifier (spec 15 follow-up).
- "Auto" mode from spec 38 remains the next feature follow-up.
