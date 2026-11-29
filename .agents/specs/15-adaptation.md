# 15 · Adaptation

> Status: done · Depends on: 00 (section 12), 11, 14 · Last updated: 2026-11-29

## Goal
The persona should mirror how the user actually writes — length, casing, emoji, punctuation, hours — and let the relationship's age shift its tone over weeks, so week one and month three don't sound the same.

## Scope
**In:**
- The **measured** style card (architecture section 12): computed in the client from the user's messages — length, emoji rate, lowercase preference, punctuation habits, active hours — rendered as one prompt line. No model calls.
- **Relationship state** (`just met`, `comfortable`, `close`) from message volume + span, rendered as a tone hint.
- The `style_cards` row wired (table exists: `data` JSON + `relationship`), recomputed when a chat opens.
- Prompt layers in `assembleContext` (style, relationship), placed after memories and before the summary.
- The inferred part = `style`/`preference` memories (spec 14), rendered at retrieval — visible and editable in "What I remember".
- Per-persona on/off toggle, stored in `profiles.settings.adaptationOff` (no schema push needed).
- A "Style" row in session details showing the measured line, the relationship, and the toggle.

**Out (deliberately):** formality and language-mix markers beyond casing (tune later), style history/versioning, inferred notes stored in `style_cards` (see decisions), proactive messages.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Measured corpus = the user's latest ≤ 300 messages across the persona's **latest 5 chats**, fetched through the indexed `chats.by_persona` → `messages.by_chat` path | Appwrite requires every filter to sit on an index; a persona+role message filter has none (live 400). Five chats is plenty for a style sample | Persona+role message query (no index, 400s); single-chat corpus |
| Recompute only when a chat opens, saved only when the card actually changed | Style shifts slowly; one query per open is free enough (principle 5) | Recomputing per reply; timers |
| Inferred profile is **not** stored in `style_cards` — it is the `style`/`preference` memories from spec 14, rendered at retrieval | Single source of truth; the safeguard ("everything inferred is shown") is already the What-I-remember screen; no second write path to keep in sync | Duplicating inferred lines into the card row |
| Relationship = pure function of user-message count and span: `just met` (< 20 or < 3 days), `close` (≥ 100 **and** ≥ 21 days), else `comfortable`; monotonic in practice | Section 12: driven by volume and span, shifts over weeks. Count approximates above 300 (the sample cap) — close needs the cap anyway | Model-judged closeness (expensive, unstable); per-chat relationship (it's per user–persona pair) |
| Toggle lives in `profiles.settings.adaptationOff` (array of persona ids) | The `personas` table has no adaptation column and pushing a schema change to the live project needs the owner's CLI key; the profile settings JSON is the established extensibility point (spec 07) | Adding a column now; reusing `bubbleStyle` (wrong meaning) |
| Style and relationship lines render as two short lines after the memory layers, before the summary | They change slowly (good for future prompt caching) and are never dropped | Inside the persona card (user-edited, would surprise); after the summary |
| Card save compares the rendered line, not the raw numbers | Two samples differing by 0.1 chars should not rewrite the row (Appwrite writes cost) | Always writing on recompute |

## Design
- **`src/lib/memory/style.ts`** (pure): `measureStyle(messages)` → `{ avgChars, emojiRate, lowercaseRatio, exclaimRate, questionRate, topHours, sample }`; `renderStyleLine(style)` → "writes short, usually lowercase messages, rarely emoji, usually evenings"; `relationshipState(count, spanDays)` + `renderRelationshipLine(state)` → "You know each other fairly well."
- **`src/data/style-cards/`**: `StyleCard` type; `getStyleCard` / `saveStyleCard` (upsert per user+persona); `refreshStyleCard(userId, personaId)` = fetch corpus (new `listUserMessagesByPersona` in the message repository) → measure → relationship (count + span) → save if the rendered line changed; `useStyleCard`.
- **Conversation**: refreshes the card once per open (fire-and-forget); injects `styleLine` + `relationshipLine` when adaptation is on for this persona; `isolated` does not disable adaptation (it only scopes memory).
- **Session details**: "Adapts to you" row with the measured line, the relationship phrase, and an On/Off switch backed by `useSetAdaptationOff`.

## How it was built
- **`src/lib/memory/style.ts`** (pure, architecture section 3's `memory/style.ts`): `measureStyle` (avg length, emoji rate via a Unicode emoji regex, lowercase share, exclamation/question rates, top local hour), `renderStyleLine` (bucketed wording, one line), `relationshipState` (volume + span thresholds), `renderRelationshipLine`.
- **`src/data/style-cards/`**: `StyleCard` type; repository with defensive `data` JSON parsing and the `relationship` enum mapping (`just_met` in the column, `just met` in the app); `getStyleCardRow` filters by **both** userId and personaId (the composite index `uniq_user_persona` — a persona-only filter finds no index and 400s); `refreshStyleCard` fetches the corpus via `listUserMessagesByPersona` (chats by `by_persona`, latest 5, then messages by `by_chat` — a persona+role message filter has no index and 400s), measures, derives the relationship, and saves only when the rendered line or state changed; `useStyleCard` / `useRefreshStyleCard` queries.
- **`profiles.settings.adaptationOff`** (array of persona ids): typed on `Profile`, toggled by `useSetAdaptationOff` (merges with existing settings keys).
- **`assembleContext`** gained `styleLine` / `relationshipLine`, layered after memories and before the summary.
- **`conversation.tsx`**: refreshes the card once per open (mutation hook, cache invalidated); injects both lines unless `profile.adaptationOff` contains the persona. Realtime sync watches `style_cards`.
- **Session details** gained the "Adapts to you" row: measured line, relationship phrase, On/Off button.
- Tests: 10 new (measurement buckets, line wording, relationship thresholds, assemble layer order); 78 total.

## Acceptance
Verified 2026-11-29 (live, owner's Chrome, real Groq):
- **Unit tests (78 total, 10 new)**; `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- **Measurement**: the card measured the real history as "writes short messages, rarely emoji, asks a lot of questions, usually texts late nights" — accurate on every bucket; the "Adapts to you" row renders it with the relationship phrase ("just met" — 2-day-old chat).
- **Injection**: the captured request's system prompt carried the style line and the reserve hint, in order, after memories (including the user-edited Berlin line from spec 14).
- **Toggle**: "Turn off" removed both lines from the very next request while memories stayed; "Turn on" restored the row.
- Three live schema/index mismatches were found and fixed while verifying: persona-only card query (composite index), persona+role message filter (no index → routed via chats), and the snake_case `relationship` enum.

## Open questions / follow-ups
- Formality and language-mix markers (architecture section 12) once real multilingual usage exists.
- Prompt caching: the style line changes slowly — verify cache hits once usage+cache tokens are visible.
- A schema `adaptStyle` column when a schema-push workflow exists (replaces the profile-settings toggle).
