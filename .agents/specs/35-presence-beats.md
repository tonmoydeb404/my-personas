# 35 · Presence beats (read delay, read ticks, double-texting)

> Status: done (browser check pending) · Depends on: 08, 19, 30, 33 · Last updated: 2026-11-29

## Goal

Three small timing tells still say "program, not person" (spec 33, finding B11):

1. The typing indicator appears the instant the user hits send. A person reads first.
2. Every user message shows blue double ticks the moment it is sent, so "read" means nothing.
3. The composer is locked while the persona is typing. People double-text; a friend who gets a second message mid-reply stops and answers both.

Architecture section 10 lists all three under *Presence* ("typing indicator, read ticks, variable reply latency") and adds that reduced-motion users get instant bubbles, which was never implemented.

## Scope

**In:** a read delay before the typing indicator, scaled to the user's message length; read ticks that turn blue only once the persona has "read" the message; sending while a reply is in flight (the current reply is cut short at its current bubble and a new reply answers the whole thread); pacing delays collapse to zero under `prefers-reduced-motion: reduce`.

**Out (deliberately):** the persona initiating a message (architecture section 6 keeps proactivity lazy); per-persona pacing (`bubbleStyle`, still unwired); a "seen" timestamp; typing indicator for the user's side.

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Read delay = 500 ms + 12 ms per character, capped at 2.5 s, pure function beside `typingDelayMs` | Long messages take longer to read; the cap keeps it from feeling broken on a wall of text. Pure so it is unit-tested like the typing delay | Random jitter (untestable, and the model's own latency already varies the total) |
| The model request starts immediately; only the indicator waits | Latency is the user's cost; the beat is purely presentational. The first bubble still waits for its own typing delay after the indicator shows | Delaying the request too (slower for nothing) |
| Ticks: a user message is "read" once an assistant message follows it or the persona is currently reading/typing; otherwise it shows one grey tick (delivered) | Honest: after a failed or cut-short reply the message stays "delivered", which is also what a real chat shows. No new storage | Persisting a `readAt` column (schema push, cross-device noise for a cosmetic signal) |
| Sending mid-reply aborts the in-flight reply and starts a new one over the full thread; bubbles already shown stay | Matches how people behave: stop, read the new message, answer both. The aborted reply's stored bubbles are real history the new reply sees | Queueing the message until the reply ends (feels like a chatbot); letting both replies run (two voices at once) |
| Ownership of the typing indicator moves to the reply that started it (sequence number) | With two replies overlapping for a moment, the aborted one's cleanup must not hide the new one's indicator | A boolean (the old `finally` would switch it off for the new reply) |
| An aborted reply skips its background passes | The next reply runs them over the full thread anyway; skipping avoids two passes racing | Letting them run (cursor-based, so safe, but wasteful) |
| Reduced motion zeroes both pacing delays, checked at call time | Architecture section 10 promises it; `prefers-reduced-motion` guidance says to handle it case by case rather than globally. Bubbles then appear as soon as they stream | Keeping delays regardless (ignores the promise); a global switch |

## Design

```
send(text)
  abort in-flight reply, await it settling (fast: skips passes)
  store user message                     → shows one tick (delivered)
  generateReply(thread)
    request starts now
    after readDelayMs(text)              → typing indicator on, ticks turn blue (read)
    per bubble: wait typingDelayMs       → store, show
    finally: indicator off only if this reply still owns it
```

Reduced motion: `pacingDelay(ms)` returns 0 when `matchMedia('(prefers-reduced-motion: reduce)')` matches; both delays go through it.

## How it was built

- **`src/lib/chat/typing-delay.ts`**: `readDelayMs(text)` (500 + 12/char, cap 2500) beside `typingDelayMs`.
- **`src/features/chat/conversation.tsx`**: `typingSeq` state replaces the boolean (`typing = typingSeq !== null`); each reply takes a sequence number, turns the indicator on after `wait(readDelay)` (cancelled by abort), and turns it off only if it still owns it. `send` no longer blocks on `typing`; it aborts and awaits the in-flight reply (`inflightRef`) before storing the new message. Aborted replies skip the summary and memory passes. Read ticks: one `CheckIcon` until read, `CheckCheckIcon` in the read colour after. `pacingDelay` applies the reduced-motion zero.
- Tests: `chat.test.ts` gains `readDelayMs` cases.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- Browser (pending): send a short message — one grey tick, a beat, then "typing…" and the tick turns blue double; send a long paragraph — the beat is visibly longer. Send a second message while the persona is typing — the composer accepts it, typing stops briefly, then a single reply answers both; no error notice. With "Reduce motion" on in the OS, bubbles appear as soon as they stream.

## Open questions / follow-ups

- `bubbleStyle` per persona (fast texter vs slow typer) once the column is wired.
- A model-side cue for double-texts ("they sent two messages in a row") if the merged user turn (spec 33) is not enough.
