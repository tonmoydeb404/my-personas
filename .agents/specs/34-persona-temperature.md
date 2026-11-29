# 34 · Persona temperature (variety knob)

> Status: done (browser check pending) · Depends on: 05, 08, 33 · Last updated: 2026-11-29

## Goal

Architecture section 5 gives every persona a `temperature`, and the Appwrite column has existed since the schema push (double, 0–2, nullable), but nothing read or wrote it: every reply ran at the provider's default. Temperature is the one sampling knob that changes how a persona *feels* turn to turn — low values make a 24B model sound steadier and more literal, higher values make it looser and less likely to fall into the same phrasing again (spec 33's repetition problem has a sampling component as well as a prompting one). The user should be able to set it per persona, in words rather than decimals.

## Scope

**In:** `temperature` on the persona type, parsed defensively from the row; the column written on create and update; a "Variety" select in the persona editor's Advanced section with named presets; the value passed to `streamText` for chat replies only.

**Out (deliberately):** frequency and presence penalties (not every OpenAI-compatible endpoint honours them; revisit if repetition persists after spec 33's live check); temperature for background work (summaries, extraction and the drafter want the default, deterministic-ish output); `bubbleStyle` (still unwired); a per-chat override.

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| `null` means "provider default" and is the default for new and existing personas | Behaviour is unchanged until the user touches the knob; nothing is migrated | Defaulting to a number (would change every existing persona's replies on deploy) |
| Named presets in a Select (Steady 0.4, Natural 0.7, Lively 1.0, Wild 1.3) plus "Provider default" | The user thinks in feel, not decimals; a Select matches the house style of the other pickers (spec 08 addendum) | A slider (no way to express "default"; decimals mean nothing to most users); a free number input |
| A stored value that matches no preset shows as "Custom (x.x)" and is kept on save | The column accepts any double; the editor must never silently rewrite a value it did not set | Snapping to the nearest preset |
| Parser clamps to 0–2 and treats anything non-finite as `null` | Same defensive house style as `parseModelRef` and `parseVoiceSamples` | Trusting the column |
| Passed only to the chat reply (`streamBubbles`) | The knob is about the persona's voice; background passes stay on the default so their JSON and summaries stay predictable | Threading it through every `generateText` call |

## Design

```
personas.temperature (double | null)
  → Persona.temperature / PersonaInput.temperature (number | null)
  → persona editor: Advanced → "Variety" Select (presets + default + custom passthrough)
  → conversation.generateReply → streamBubbles({ temperature }) → streamText({ temperature })
```

Presets live in `data/personas/persona.ts` as `TEMPERATURE_PRESETS` (`{ value, label, hint }`) so the editor and any future surface share one list.

## How it was built

- **`src/data/personas/persona.ts`**: `temperature: number | null` on `Persona` and `PersonaInput`; `parseTemperature` (finite, clamped 0–2, else `null`); `TEMPERATURE_PRESETS`.
- **`src/data/personas/persona-repository.ts`**: row field and column mapping (`null` clears).
- **`src/features/personas/persona-form.tsx`**: "Variety" Select in the Advanced disclosure, backed by `temperature` state; custom stored values render as "Custom (x.x)".
- **`src/lib/chat/stream-reply.ts`**: optional `temperature` forwarded to `streamText`.
- **`src/features/chat/conversation.tsx`**: passes `persona.temperature ?? undefined`.
- Tests: `persona.test.ts` gains `parseTemperature` cases.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- Browser (pending): set Variety on a persona, save, reload — the Select shows the choice; the captured chat request body carries `"temperature": 0.4` (and none when "Provider default"); background requests carry none.

## Open questions / follow-ups

- Presence/frequency penalties as an opt-in "less repetitive" switch once spec 33's live check says whether prompting alone is enough.
- `bubbleStyle` (architecture section 5) remains unwired.
