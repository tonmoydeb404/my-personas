# 20 · Persona creator (draft a persona from a prompt)

> Status: done (browser check with a live provider pending) · Depends on: 05 (personas data), 08 (chat/provider calls), 10 (shadcn) · Last updated: 2026-11-29

## Goal

Writing a good persona card by hand is the hardest part of creating a persona. The user should be able
to describe what they want in one line ("a gruff personal trainer", "Taylor Swift") and have the AI
draft the name, tagline and persona card for them. For real people or known characters, the draft
should use fresh facts pulled from the provider's web search, not just the model's training data.
The New Persona page presents this as a wide, organised layout (settings-style cards), not a centred
strip, with the drafting model chosen inside the card.

## Scope

**In:**

- A "Draft with AI" card at the top of the New Persona page (`PersonaFields`) with an idea box.
- A drafting-model picker inside that card: the user chooses the connection and model that generate
  the persona (owner request, 2026-11-29), independent of the persona's own model slots.
- One-shot generation through that connection, producing `name`, `tagline` and `systemPrompt`.
- A "search the web" checkbox, available when the drafting connection's provider supports web search
  from a chat request (xAI Live Search, OpenRouter web plugin); other providers fall back to the
  model's own knowledge, with the UI saying so.
- Draft applies to the existing form fields for review and editing; an overwrite confirm protects
  anything the user already typed. Nothing is saved to Appwrite until the user saves as usual.
- A per-provider `webSearch` capability flag in the provider registry.
- Page layout: muted wide body like the settings pages, section cards, two-column grid on wide
  containers with a sticky model card; the same form stacks inside the narrow edit modal.

**Out (deliberately):**

- No new content guardrails. The owner decided (2026-11-29) to keep impersonation of real people
  unregulated in-app, exactly like manual creation today; the Terms' acceptable-use section and the
  providers' own policies remain the only constraints. Revisited if this ever becomes a problem.
- No avatar generation, no voice samples, no bubble-style generation (those columns do not exist yet).
- No editing-existing-persona-with-AI (the same section can be reused there later).

## Decisions

| Decision                                                                                                                                                                     | Why                                                                                                                                                                                                              | Rejected alternatives                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Generator lives on the New Persona page and fills the existing fields                                                                                                        | One page, one mental model; the user reviews and edits before saving (same spirit as "memory is visible and editable")                                                                                           | A separate creation flow, or a wizard                                                                  |
| The generator has its **own** drafting-model picker (owner, 2026-11-29)                                                                                                      | The model that drafts need not be the model that chats; the owner wants to choose the generation model explicitly                                                                                                | Reusing the persona's chat-model slot for drafting                                                     |
| Ask for JSON in the prompt and parse tolerantly (first `{` to last `}`)                                                                                                      | Works on every OpenAI-compatible endpoint; structured output and tool calling are not supported everywhere                                                                                                       | AI SDK structured output / tool-call drafting                                                          |
| Web search through provider request options, not a scraping backend                                                                                                          | The app is client-only by principle 1; xAI and OpenRouter both accept search options in the chat body, which our OpenAI-compatible factory can pass through (`providerOptions` are merged into the request body) | A server-side search proxy (violates the no-AI-server principle)                                       |
| `webSearch: boolean` capability on the provider definition                                                                                                                   | Lets the UI enable the checkbox and describe the behaviour per provider; unknown to other providers stays `undefined`                                                                                            | Hard-coding provider checks in the feature                                                             |
| Draft overwrites fields only after a confirm when they hold user content                                                                                                     | Drafting must never silently destroy typed work                                                                                                                                                                  | Auto-overwrite, or diff view                                                                           |
| Page layout follows the settings pattern: muted wide body, section cards, two-column grid with a sticky model card (owner, 2026-11-29: the centred 560px strip wasted space) | Uses desktop space and groups identity vs configuration; consistent with settings pages                                                                                                                          | One centred column                                                                                     |
| Responsive split via **container queries** on `FieldGroup`'s `@container/field-group`, not media queries                                                                     | `PersonaFields` is shared with the 448px edit modal, so the container's width must decide the layout, not the viewport; container queries are Baseline widely available and the stacked layout is the default    | `md:`-style media queries (they would split the form inside the modal too)                             |
| Owner decision (2026-11-29): no real-person guardrail in this feature                                                                                                        | Keeps manual and AI creation symmetric; provider policies and Terms already cover misuse                                                                                                                         | Light guardrail (fan-imitation notice, refuse deceptive personas), strict public-figure-only blocklist |

## Design

### Generation call (`src/lib/personas/generate-card.ts`)

- `PersonaDraft = { name, tagline, systemPrompt }` — plain strings, no dependency on `data`
  (`lib` never imports `data`; the feature clamps with `PERSONA_LIMITS` before applying).
- `generatePersonaCard({ model, idea, webSearch, provider, signal })` runs `generateText` with a
  system prompt that: states the app context (personas that text like real people), demands a bare
  JSON object with the three keys, sets sizes (name ≤ 40 chars, tagline < 80, card 120–250 words),
  requires the architecture section 10 texting rules in the card, and tells the model to use web
  results when enabled and to match the idea's language. `maxRetries: 0`, like the chat pipeline.
- `parsePersonaDraft(raw)` extracts the JSON tolerantly and returns `null` when unusable.
- `webSearchProviderOptions(provider)` returns the request-body extras:
  - `xai` → `{ xai: { search_parameters: { mode: 'auto' } } }` (Grok Live Search) — **Verify**
  - `openrouter` → `{ openrouter: { plugins: [{ id: 'web', max_results: 3 }] } }` — **Verify**
  - anything else → `undefined`
    A provider that ignores unknown body fields simply searches nothing; a hard failure surfaces as a
    normal chat error the user can retry without the checkbox.
- Registry: `ProviderDefinition.webSearch?: boolean`; true for `xai` and `openrouter`.

### UI (`src/features/personas/`)

- `persona-generator.tsx` — the "Draft with AI" `Card`: idea textarea (≤ 2000 chars); below it a
  two-column row (wide containers) with the web-search checkbox and a `ModelPicker` for the drafting
  model; then the "Draft persona" button with blocked-state hints (no connection / no model / locked
  vault). Errors go through `describeChatError`; applying a draft clamps to `PERSONA_LIMITS` and, if
  any field differs from its default, an `AlertDialog` asks "Replace what you typed?" first.
- `persona-form.tsx` — `PersonaFields` renders a `FieldGroup` containing: the generator (when
  `drafting`), then a grid `@3xl/field-group:grid-cols-[minmax(0,1fr)_minmax(300px,340px)]` with the
  "Persona" card (name, tagline, persona card) and the sticky "Model" card (chat model, background
  model, memory search, isolated), then the save button. `PersonaForm` wraps it in the muted,
  `max-w-[920px]` body like `SettingsPageShell`.
- `model-picker.tsx` — the connection + model row extracted from the form (shared by the persona's
  model slots and the drafting picker).

### Flow

```
idea → (optional provider web search) → generateText → parsePersonaDraft
     → confirm overwrite (only when fields are dirty) → clamp to PERSONA_LIMITS
     → form fields update → user reviews/edits → normal save (spec 05)
```

## How it was built

- `src/lib/personas/generate-card.ts` (new, with barrel and tests): `generatePersonaCard` (one-shot
  `generateText`, JSON-only system prompt, `maxRetries: 0`, abortable), `parsePersonaDraft` (first
  `{` to last `}`, tolerant validation), `webSearchProviderOptions` (xAI `search_parameters`,
  OpenRouter web plugin), `DraftParseError`.
- `src/lib/providers/provider.ts` + `registry.ts`: optional `webSearch` capability flag, true for
  `xai` and `openrouter`.
- `src/features/personas/persona-generator.tsx` (new): the "Draft with AI" card with its own
  drafting-model picker, web-search checkbox (disabled with an explanation on providers without the
  flag), "Draft persona" button composing `Spinner`, blocked-state hints, overwrite-confirm
  `AlertDialog`, errors through `describeChatError`, abort on unmount.
- `src/features/personas/model-picker.tsx` (new): `ModelPicker` + the `NO_MODEL`/`CUSTOM_MODEL`
  values, extracted from the form.
- `src/features/personas/persona-form.tsx`: `drafting` prop on `PersonaFields` (only the create page
  passes it), two-column card grid on wide containers with a sticky model card, muted wide page body
  in `PersonaForm`.
- Route unchanged: `app.personas.new.tsx` → `PersonaForm` → `PersonaFields drafting`.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (10 tests in `generate-card.test.ts`), and
  `npx vite build` pass (2026-11-29). The built CSS contains the container queries
  (`@container field-group (width>=48rem)` and `@container (width>=42rem)`).
- Browser check with a live connection still to do: two columns on the page and a single column in
  the edit modal; drafting fills the fields; the drafting-model picker drives generation; typed
  fields survive unless confirmed; locked vault shows the hint.

## Open questions / follow-ups

- **Verify** xAI Live Search and OpenRouter web plugin bodies against the live APIs.
- Groq "compound" models have built-in browsing without request options — a follow-up if wanted.
- Reuse the generator in the edit-persona dialog, and generate voice samples when that column exists.
