# 33 · Human-feel prompt audit (and the repeat-yourself fix)

> Status: done (live check pending) · Depends on: 08, 11, 14, 15, 19, 31, 32 · Last updated: 2026-11-29

## Goal

An audit of everything the chat model is told (persona card, voice samples, texting rules, context framing, memory/summary layers, clock, history shape, drafter prompt) against the goal in architecture section 10: a persona that feels like a person texting. The audit was triggered by one symptom the owner reported after spec 31: the persona keeps **re-describing the same situation turn after turn**, even when the user has moved on. Spec 31 stopped replies from restating *the user*; nothing stops them from restating *themselves*, and three parts of the pipeline actively feed the habit.

This spec records the gaps found and the fixes proposed, in priority order. Each fix becomes its own commit; the owner picks which tiers to ship.

## Audit findings

### A. Why the persona re-describes the situation (the reported issue)

| # | Gap | Where | Effect |
|---|---|---|---|
| A1 | The rules forbid repeating the **user**, not repeating **yourself**. No rule says "what you already said stands; respond to what is new". | `TEXTING_RULES` (`context.ts`) | The model re-explains the situation each turn because nothing tells it the earlier explanation still counts |
| A2 | Chat-scope memories are extracted from the same messages that are still in the verbatim window, then injected every turn as "What you remember about this conversation". The model sees the situation twice: once as history, once as a note it is handed. Notes read as material to use. | `conversation.tsx` → `assembleContext` | Every reply is handed a fresh summary of the situation, so it narrates it again. `CONTEXT_RULES` says "use silently" but the material is still right there |
| A3 | Each bubble is stored and replayed as its own `assistant` message, so a 3-bubble reply arrives as three consecutive assistant turns. The model never sees its own blank-line format in history, and a transcript where "the persona kept talking" invites more elaboration. Some providers (Anthropic through OpenRouter) also reject or silently merge consecutive same-role messages. | `toModelMessages` (`context.ts`) | The bubble protocol is taught only by one rule line instead of by the model's own history; longer, more narrative replies |
| A4 | No "what changed" signal. The model receives a flat transcript with no indication of which part is new since its last reply. Humans respond to the delta. | prompt design | Replies re-cover the whole thread instead of the newest message |
| A5 | The recap detector only checks the first words of a reply; nothing in the evals measures repetition across consecutive assistant turns. | `voice.ts`, `chat.evals.test.ts` | The regression the owner saw is invisible to the suite |
| A6 | Small chat models (the price map lists Groq's gpt-oss-20b, llama-3.1-8b, qwen3) narrate and repeat far more than large ones regardless of prompting. | not a code gap | Rules raise the floor but cannot remove it; the persona editor's "suggested model tier" from architecture section 10 was never built |

### B. Other human-feel gaps

| # | Gap | Where | Effect |
|---|---|---|---|
| B1 | **No time between messages.** Architecture section 9 promises "now, and time since last message"; only "now" ships. History messages carry no timestamps. | `clockLine` | The persona cannot tell a 2-minute gap from a 2-day gap, so the natural "how did it go?" or "hey, long time" never happens, and it may greet mid-conversation |
| B2 | **Late replies don't know they are late.** `shouldAnswerLate` re-runs the normal pipeline with no flag. | `conversation.tsx` proactivity effect | A persona answering a 6-hour-old message answers as if it were instant |
| B3 | **Reply-to quotes never reach the model.** `replyToId` is stored and rendered, but the history text does not say which message the user replied to. | `conversation.tsx` → `assembleContext` | The user quotes an earlier message and the persona answers the wrong thing |
| B4 | **No question-frequency rule.** Architecture section 10 lists "don't end every message with a question"; it never made it into `TEXTING_RULES`, and the eval detector promised in spec 21 ("question-every-turn") does not exist. | `TEXTING_RULES`, `voice.ts` | Models default to a closing question every turn, the single most recognisable assistant tell |
| B5 | **No permission to reply with very little.** "Match the length" is there, but models still answer "ok" with two sentences and a follow-up. | `TEXTING_RULES` | Every reply is a paragraph; humans send "lol", "yeah", "👍" |
| B6 | **Sycophancy half-addressed.** Only "disagree when it makes sense". Nothing about default praise, validation, or reflexive apologies. | `TEXTING_RULES` | "That's a great question", "I'm so sorry to hear that" openers |
| B7 | **Relationship line can contradict the card.** "You barely know each other yet — be a little reserved" is sent even when the card says "you've been best friends since school". | `renderRelationshipLine` | Fiction and tone hint fight; the model usually picks the hint because it comes last |
| B8 | **Drafter duplicates mechanics instead of building character.** `DRAFT_SYSTEM` asks the card to restate the texting rules "in plain words" (already sent every turn in `TEXTING_RULES`), and asks nothing about what the character cares about, their quirks, what annoys them, how they react when wrong, or what they would never say. Samples are single-line, so none demonstrates a two-bubble reply. `DEFAULT_PERSONA_PROMPT` is one sentence. | `generate-card.ts`, `persona.ts` | Cards read as rule sheets; voice stays generic; the bubble protocol is never shown by example |
| B9 | **No language rule.** The card is often English even when the user texts in another language. | `TEXTING_RULES` | Usually fine, occasionally wrong; one line fixes it |
| B10 | **`temperature` unwired** (persona column exists, `streamText` never receives it). | `conversation.tsx` | No per-persona control over variety; providers default to 1.0 |
| B11 | Presentation, not prompt: the typing indicator appears the instant the user sends, and the user cannot send while the persona is typing. Humans take a beat to read, and double-text. | `conversation.tsx` | Out of scope here; noted for a presentation spec |

## Scope

**In:** the prompt layers (`TEXTING_RULES`, `CONTEXT_RULES`, clock, relationship line), the history shape sent to the model, chat-memory deduplication against the window, late-reply and reply-to signals, the drafter prompt and default card, and evals for repetition and question streaks.

**Out (deliberately):** model-in-the-loop evals (still manual, spec 21), the persona editor's model-tier suggestion (architecture section 10, separate spec), presentation changes in B11, group chats, and any content guardrails (spec 21 policy).

## Proposed fixes

### Tier 1 — prompt text only (fixes A1, A4, B4, B5, B6, B7, B9)

`TEXTING_RULES` rewritten as one coherent block (final text; tune against live replies):

```
You are chatting in a messaging app. Reply the way a real person texts.
- Short messages. A blank line separates messages; never put a blank line inside one message.
- Usually one to three messages. If their message needs little, reply with little — "ok", "lol" or a quick reaction is a complete reply.
- No markdown, headings, bullet lists or bold text.
- Reply to what is new in their latest message. Never repeat, rephrase or describe back what they said — they know what they said.
- Never repeat yourself either. What you already said in this chat stands: do not re-explain or re-summarise the situation unless something actually changed or they ask.
- When they just acknowledge you ("ok", "great", "thanks"), take it as that. Answer in kind or move on; do not restart the topic.
- Don't end every message with a question. Ask only when you actually want to know.
- Have opinions. Disagree when you disagree. Do not praise or validate by default, and do not apologise unless you were actually wrong.
- Match the length, tone and language of what they write.
- Do not mention being an AI or a language model unless the user asks.
```

The acknowledgement rule was added after the owner's clarification (2026-11-29): "okay, that's great" must not earn the explanation again; the persona explains only when the situation changes.

`CONTEXT_RULES` reframed as background that only matters when it changes the answer:

```
The notes below are things you already know — background, not material to report.
Use them only when they change what you would say. Never recite, list or narrate them, and never bring up an old topic just because it is noted here.
```

Reword the relationship lines so the card wins: "Unless your persona card says otherwise, you barely know each other yet — a little reserved is natural." Same prefix for the other two states.

### Tier 2 — small plumbing (fixes A2, A3, B1, B2, B3)

1. **Merge consecutive same-role messages** in `toModelMessages`, joined with a blank line. The model then sees exactly what it produced (bubbles separated by blank lines), the bubble protocol is taught by example, and providers that reject consecutive assistant turns work. Pure, tested.
2. **Drop chat-tier memories whose `sources` are all still in the sent history.** The chat memories layer exists for facts that aged out of the window; while the source messages are in view the memory is a duplicate. `assembleContext` already knows which messages it kept; return their indexes (or let the caller filter on `sources` against the ids of the kept window). User- and persona-tier memories are unaffected.
3. **Gap-aware clock.** Extend the clock layer: `Current time: …. Their latest message came 3 hours after your previous one.` (omit under 10 minutes; buckets: minutes, hours, days). One rule in `TEXTING_RULES` or the clock block: "Gaps are normal. Acknowledge a long one lightly if at all; never comment on short ones." `now` already changes every turn, so prompt caching is unaffected.
4. **Late-reply line.** `generateReply` gains an optional `lateByMinutes`; when the proactivity effect fires, the clock block adds "You are answering this N hours late." The model can say "sorry, just saw this" or not, as the persona would.
5. **Reply-to in history.** When a user message has `replyToId` and the quoted message is loaded, render it as `[replying to: "<first 80 chars>"] <text>` in `HistoryMessage`. Only user-side quotes (the persona does not reply-to today).

### Tier 3 — drafter, defaults, evals (fixes A5, B8; B10 deferred, see follow-ups)

1. **Drafter rework** (`DRAFT_SYSTEM`): the card covers who they are, what they care about, concrete texting habits (casing, emoji, pet phrases), what annoys them, how they react when they are wrong and when the user just says "ok", and what they would never say. Mechanics (bubble protocol, no recap, no AI mention) are **not** restated: `TEXTING_RULES` is the single source of truth. Samples: three exchanges with variety (one practical, one emotional, one playful). A two-bubble sample was considered and dropped: the samples editor uses single-line inputs, which would flatten a blank line on edit.
2. **Default card** (`DEFAULT_PERSONA_PROMPT`): a short but real character, not a rule sentence.
3. **Evals**: `assistantVoiceIssues` keeps per-reply checks; add a conversation-level `conversationIssues(replies)` with `repeats-previous-reply` (token-overlap above a threshold between consecutive assistant replies) and `question-streak` (three or more consecutive replies ending in "?"). Fixtures for both.

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Fix repetition at three levels (rule, duplicated context, history shape) rather than one more rule | Spec 31 showed one rule is not enough when the pipeline keeps handing the model the same material; A2 and A3 are structural causes | Only strengthening the rules (cheap, but leaves the causes) |
| Merge bubbles in history instead of storing one row per reply | Storage stays per bubble (spec 08: each bubble is its own message for the UI); the merge is a view at request time | Changing the storage model |
| Dedupe chat memories against the window, keep extracting them | Extraction is right to capture them for later; they are only redundant while the source messages are visible | Not extracting chat-scope memories until eviction (loses them if the pass never runs again) |
| Gap info in the clock layer, not inline in history | Keeps messages as the user wrote them; the clock already changes every turn | Inserting `[3 hours later]` markers into the transcript |
| Mechanics live only in `TEXTING_RULES`; cards are character | Two copies of the rules drift and crowd out the character the card is for | Keeping the drafter's "rules in plain words" |

## Design

Layer order after this spec (unchanged positions, new content in the clock block):

```
persona card → voice samples → TEXTING_RULES → [CONTEXT_RULES] → user memories
→ persona memories → chat memories (minus those covered by the window) → style line
→ relationship line → summary → clock (+ gap, + late-reply)
MESSAGES: history with consecutive same-role turns merged by blank lines, reply-to quotes inlined
```

## How it was built

- **`src/lib/chat/context.ts`**: `TEXTING_RULES` and `CONTEXT_RULES` rewritten (Tier 1). `HistoryMessage` gained optional `id`, `createdAt`, `replyTo`; `renderHistoryText` inlines a reply-to quote as `[replying to: "…"]` (80 chars); `mergeConsecutiveTurns` joins same-role neighbours with a blank line; `sinceLastReplyMs` measures the gap between the persona's previous message and the user's latest; `clockLine(now, { sinceReplyMs, lateByMs })` adds the gap line, the late line and the "gaps are normal" rule, only when a gap is at least `GAP_MENTION_MS` (10 minutes); `describeGap` rounds to minutes/hours/days.
- **`src/lib/chat/assemble.ts`**: `chatMemories` accepts `string | ChatMemoryLine` (`{ line, sources }`); two-pass trim: the first window decides which chat memories have every source in view, those are omitted, the final system prompt and window are computed again; consecutive turns are merged **after** trimming so `droppedTurns` still counts stored messages. Returns `omittedChatMemories`. New `lateByMs` param feeds the clock.
- **`src/lib/chat/voice.ts`**: `conversationIssues(replies)` with `repeats-previous-reply` (vocabulary overlap of the smaller reply ≥ 0.6, both ≥ 6 words) and `question-streak` (3 closing questions in a row); `replyOverlap` exported for tuning.
- **`src/lib/memory/style.ts`**: relationship lines lead with "Unless your persona card says otherwise,".
- **`src/lib/memory/retrieve.ts`**: `retrieveMemories` is generic so ranked `Memory` rows keep `sources`.
- **`src/features/chat/conversation.tsx`**: `toHistory` maps stored messages to `HistoryMessage` (ids, timestamps, resolved reply-to text); chat memories are passed with `sources`; the proactivity effect passes `lateByMs` to `generateReply`.
- **`src/lib/personas/generate-card.ts`**: `DRAFT_SYSTEM` asks for character and concrete habits, forbids restating the app's texting rules, asks for varied samples.
- **`src/data/personas/persona.ts`**: `DEFAULT_PERSONA_PROMPT` is a short character instead of a rule sentence.
- Tests: 12 new (merge, reply-to, gap/late lines, chat-memory dedupe incl. framing removal, acknowledgement fixture flagged/passed, short-reply tolerance, question streak, rule text, drafter wording); 164 total.

## Acceptance

Verified 2026-11-29:
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (164), `npx vite build` pass.
- Offline: the acknowledgement fixture (explain → "okay, that's great" → same explanation again) is flagged by `repeats-previous-reply`; the move-on reply passes; prompt shape asserts merged turns, reply-to inline, gap and late lines, chat-memory dedupe and the framing note disappearing with it.

Pending (owner, live, 24B chat model):
- A 10-turn chat where the user states a situation once, then acknowledges ("ok, that's great") and changes topic twice; the persona never re-describes the first situation unprompted.
- Captured request shows merged assistant turns, no chat memory whose sources are in the window, the gap line after a pause ≥ 10 minutes, and the late line when answering from the proactivity path.

## Open questions / follow-ups

- The owner's chat model is a 24B model (2026-11-29). If repetition persists after the live check, the next lever is the model tier, not more rules.
- ~~`temperature` (B10)~~ — shipped as spec 34 (named presets in the editor, passed to chat replies only).
- Model-tier suggestion in the persona editor (architecture section 10) as its own spec.
- Presentation beats (read delay before typing, double-texting) as a presentation spec (B11).
