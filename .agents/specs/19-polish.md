# 19 · Polish

> Status: done · Depends on: 00 (sections 10, 15, 16 #9), 08, 11, 13 · Last updated: 2026-11-29

## Goal
The remaining roadmap-#9 items that specs 13/16 did not already ship: cost visibility on every reply, personas that answer late when the tab closed mid-conversation, and the texting-app presence details — reply-to-quote, a message menu, and swipe-to-reply.

## Scope
**In:**
- **Cost display** (architecture section 15): estimated cost on each assistant bubble (tokens are already recorded) plus a per-chat cost total in session details, from a static, clearly-marked price map for known models; models without prices show tokens only.
- **Lazy proactive messages** (section 6): when a chat is opened and the *last* message is the user's and older than 5 minutes, the persona answers it through the normal pipeline — the "tab closed mid-reply" gap, nothing invented.
- **Reply-to**: message menu (Reply, Copy) on a per-message affordance; swipe-to-reply on touch; `messages.replyToId` stored and rendered as a quoted line above the bubble.
- Dark theme already shipped in spec 13 — out of scope here.

**Out (deliberately):** persona-wide lifetime cost (needs a cross-chat aggregate query; per-chat totals for now), push notifications, real emoji/attachments (spec 16's deferral), editing/deleting sent messages, markdown rendering.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Static price map in `lib/providers/prices.ts`, keyed by model-id substring, per 1M in/out tokens, with a `pricingKnown` flag | No pricing API exists across our providers; a small honest map with tunable constants beats hiding costs. Unknown models degrade to tokens-only, never a wrong number | Fetching pricing from provider APIs at runtime (formats differ, OpenRouter needs a key to list, adds requests); hiding cost until prices are "real" |
| Cost caption shows only when both input and output tokens were recorded | Partial usage would produce a wrong estimate | Estimating from character counts |
| Proactivity = **only** the unanswered-last-user-message case, threshold 5 minutes, once per chat open | Architecture section 6 confines client-only proactivity to lazy behavior; answering something the user already asked invents nothing. A timed "hey, what's up?" nudge would need a message the model invents unprompted | Gap nudges; server push (explicitly out of scope) |
| `replyToId` references a message id; the quote renders the **plain text** of the referenced message as stored | Append-only messages never disappear, so the id always resolves within the loaded page; if it aged out, the quote is omitted rather than guessed | Denormalizing quoted text into the row (duplicates content, drifts on nothing since append-only — but id + lookup is simpler and the column already exists) |
| Swipe-to-reply only for user-role bubbles, leftward, ~64 px threshold, with a visual track; the message menu covers desktop | Presence feature from section 10; swipe on your own bubbles matches messaging-app convention and can't conflict with a reply gesture on incoming ones | Swipe on both roles (ambiguous with long-press menus); drag-anywhere |
| Menu affordance: a small chevron on bubble hover/focus (desktop) and long-press (touch) with Reply/Copy | Keyboard- and touch-accessible without hover-only paths | Inline always-visible buttons (clutter at 3 bubbles per reply) |

## Design
- **Prices**: `estimateCost(usage, modelId)` → `{ input, output, total, known }` dollars; `PRICES` map with entries for the models we actually ship (Groq qwen/gpt-oss, xAI grok, OpenAI, Anthropic, common OpenRouter ids), commented with the "as of" date and expected to drift.
- **Bubble caption**: on the last bubble of an assistant reply, `461 in · 16 out` + `· ≈$0.00007` when known; session details "Tokens used" row gains the chat cost total.
- **Proactivity**: on chat open, after messages load: `shouldAnswerLate(lastMessage, now)` (pure) → if true, run the normal `generateReply` pipeline (bubbles, usage, memory pass) with no new user message.
- **Reply flow**: menu → Reply sets `replyTo` state; the composer shows a small quoted strip with a cancel; `appendMessage` stores `replyToId`; bubbles render `↱ <text>` above the first bubble of a reply run.
- **Swipe**: pointer events on the bubble, translate the bubble up to 64 px with the reply icon fading in past ~40 px; release past threshold opens the reply state, otherwise springs back. Desktop pointer-drag is disabled (hover menu instead).

## How it was built
- **`src/lib/providers/prices.ts`**: `PER_1M` map (Groq qwen/gpt-oss/llama, xAI grok, OpenAI, Anthropic; dated comment), `priceFor`, `estimateCost` (null on missing usage or unknown model), `formatCost` (µ$ below 0.0001 so small replies never round to zero), `shouldAnswerLate` (pure proactivity gate).
- **Message data**: `replyToId` and `model` (parsed `ModelRef`) on the `Message` type and rows; `appendMessage` stores `replyToId`; `useAppendMessage` passes it through.
- **`conversation.tsx`**: reply-to state with a quoted strip above the composer (cancelable, restored if the send fails); swipe-to-reply as a touch-only pointer gesture on user bubbles (leftward, 64 px threshold `SWIPE_REPLY_PX`, vertical-intent cancel, spring-back); a per-message ⋯ menu inside the bubble hit area (Reply/Copy; hover/focus-revealed); cost caption on the last bubble of each reply; lazy proactivity effect on chat open feeding the normal `generateReply`.
- **`session-details.tsx`**: the Tokens row gained `formatCost(totalCost(messages)) this chat`.
- **Reply-to** (addendum, same day after owner feedback): the quoted block is a button that scrolls the original message into view and flashes it (`data-message-id` on the scroller item + a 1.6 s highlight); the ⋯ menu moved out of the bubble into the empty gutter beside it (vertically centered), so it never covers text.
- Tests: 6 new (pricing lookup, estimates and unknowns, micro-dollar formatting, late-answer thresholds); 95 total.

## Acceptance
Verified 2026-11-29 (live, owner's Chrome, real Groq):
- **Unit tests (95 total, 6 new)**; `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- **Cost display**: a qwen reply showed "249 in · 12 out · ≈$79µ$" on the bubble, and session details showed "1,969 in · 124 out · ≈$0.0006 this chat". Unknown models would show tokens only.
- **Reply-to**: menu → Reply put the quoted strip above the composer; the sent bubble rendered the quote line; Copy uses the clipboard.
- **Lazy proactivity**: sent a message, navigated away within the reply window (unmount abort leaves it unanswered), stayed away ~14 minutes — reopening produced the persona's late answer ("6am you just said.") with usage caption, memories, and style attached.
- **Not verified on real hardware:** swipe-to-reply needs an actual touch screen (pointer logic and threshold are unit-shaped and desktop-inert); drag on desktop pointers is disabled by design.

## Open questions / follow-ups
- Persona-wide cost totals (aggregation query) and a real pricing source (OpenRouter exposes prices in its models API — could hydrate the map).
- Proactive "gap nudges" once the persona card can safely invent small talk without becoming spammy.
