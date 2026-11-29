# 20 · Persona creator (draft a persona from a prompt)

> Status: done (browser check with a live provider pending) · Depends on: 05 (personas data), 08 (chat/provider calls), 10 (shadcn) · Last updated: 2026-11-29

## Goal

Writing a good persona card by hand is the hardest part of creating a persona. The user should be able
to describe what they want in one line ("a gruff personal trainer", "Taylor Swift") and have the AI
draft the name, tagline and persona card for them. For real people or known characters, the draft
should use fresh facts pulled from the provider's web search, not just the model's training data.
Creating and editing happen in a full-width workspace with the Draft-with-AI card front and centre,
and the drafting model chosen inside the card.

## Scope

**In:**

- A "Draft with AI" hero card on the create page, with an idea box and a drafting-model picker
  (connection + model inside the card, independent of the persona's model slots — owner request,
  2026-11-29).
- One-shot generation through that connection, producing `name`, `tagline` and `systemPrompt`.
- A "search the web" checkbox, available when the drafting connection's provider supports web search
  from a chat request (xAI Live Search, OpenRouter web plugin); other providers fall back to the
  model's own knowledge, with the UI saying so.
- Draft applies to the existing form fields for review and editing; an overwrite confirm protects
  anything the user already typed. Nothing is saved to Appwrite until the user saves as usual.
- **Editing is a page, not a dialog** (owner request, 2026-11-29): `/app/$personaId/edit` shows the
  same workspace prefilled, so AI-updating can be added later without a new layout.
- A per-provider `webSearch` capability flag in the provider registry.
- Full-width layout: the workspace uses the whole content pane; a sticky rail holds the models and
  the save button.

**Out (deliberately):**

- No new content guardrails. The owner decided (2026-11-29) to keep impersonation of real people
  unregulated in-app, exactly like manual creation today; the Terms' acceptable-use section and the
  providers' own policies remain the only constraints. Revisited if this ever becomes a problem.
- No avatar generation, no voice samples, no bubble-style generation (those columns do not exist yet).
- No dedicated "update with AI" action on the edit page yet — the draft card already fills the
  fields; a targeted update flow is a follow-up. (Addressed by spec 25, which makes the draft card
  build on the current fields instead.)

## Decisions

| Decision                                                                                                                          | Why                                                                                                                                                                                                                                        | Rejected alternatives                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Generator lives on the create page and fills the existing fields                                                                  | One page, one mental model; the user reviews and edits before saving (same spirit as "memory is visible and editable")                                                                                                                     | A separate creation flow, or a wizard                                                                  |
| The generator has its **own** drafting-model picker (owner, 2026-11-29)                                                           | The model that drafts need not be the model that chats; the owner wants to choose the generation model explicitly                                                                                                                          | Reusing the persona's chat-model slot for drafting                                                     |
| Edit is a **page** (`/app/$personaId/edit`), not the old modal (owner, 2026-11-29)                                                | The editor then shares the full workspace, including Draft with AI, so "update this persona with AI" later is the same surface; `useEditPersona()` keeps its signature (now navigates), so the five chat-feature call sites did not change | Keeping `ResponsiveDialog` (too narrow for a workspace; no room for drafting)                          |
| ~~Full-width workspace, no centred container~~ — superseded (owner: "looks odd", 2026-11-29) | Stretching edge to edge looked wrong on wide screens | — |
| Workspace centred at `max-w-6xl`, compact Draft card, sticky save bar, rail's background model + memory search in a native `<details>` "Advanced" | The hero card pushed the real form below the fold; Save was buried in the rail and hidden when no connections existed; rarely changed settings cluttered the rail | Full-bleed layout; Save inside the rail card |
| Draft card is the visual hero: brand-tinted surface (`border-brand/30 bg-brand-soft/50`), sparkle, primary "Draft persona" button | It is the creative entry point; the page should feel like making something                                                                                                                                                                 | Same styling as the other cards                                                                        |
| Ask for JSON in the prompt and parse tolerantly (first `{` to last `}`)                                                           | Works on every OpenAI-compatible endpoint; structured output and tool calling are not supported everywhere                                                                                                                                 | AI SDK structured output / tool-call drafting                                                          |
| Web search through provider request options, not a scraping backend                                                               | The app is client-only by principle 1; xAI and OpenRouter both accept search options in the chat body, which our OpenAI-compatible factory can pass through (`providerOptions` are merged into the request body)                           | A server-side search proxy (violates the no-AI-server principle)                                       |
| `webSearch: boolean` capability on the provider definition                                                                        | Lets the UI enable the checkbox and describe the behaviour per provider; unknown to other providers stays `undefined`                                                                                                                      | Hard-coding provider checks in the feature                                                             |
| Draft overwrites fields only after a confirm when they hold user content                                                          | Drafting must never silently destroy typed work                                                                                                                                                                                            | Auto-overwrite, or diff view                                                                           |
| Responsive split via **container queries** on `FieldGroup`'s `@container/field-group`, not media queries                          | The container's width is what actually matters, and container queries are Baseline widely available; the stacked layout is the safe default                                                                                                | `md:`-style media queries                                                                              |
| Sessions pane hides on phones while the editor is open (same rule as for an open chat)                                            | The mobile flow is one pane at a time                                                                                                                                                                                                      | Showing the list beside the editor                                                                     |
| Owner decision (2026-11-29): no real-person guardrail in this feature                                                             | Keeps manual and AI creation symmetric; provider policies and Terms already cover misuse                                                                                                                                                   | Light guardrail (fan-imitation notice, refuse deceptive personas), strict public-figure-only blocklist |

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

- `persona-generator.tsx` — the "Draft with AI" hero `Card` (`border-brand/30 bg-brand-soft/50`,
  sparkle in the title): idea textarea (≤ 8000 chars; raised from 2000 on owner request,
  2026-11-29, so full descriptions can be pasted); a two-column row on wide cards with the
  web-search checkbox and a `ModelPicker` for the drafting model; a primary "Draft persona" button
  with blocked-state hints (no connection / no model / locked vault). Errors go through
  `describeChatError`; applying a draft clamps to `PERSONA_LIMITS` and, if any field differs from
  its default, an `AlertDialog` asks "Replace what you typed?" first.
- `persona-form.tsx` — `PersonaFields` renders a `FieldGroup` containing: the generator (when
  `drafting`), then a grid `@3xl/field-group:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]` with
  the "Persona" card (name, tagline, persona card) and the sticky "Model" rail (chat model,
  background model, memory search, isolated, validation error, save button — full-width in the
  rail). Used by both the create page and the edit page.
- `persona-edit-page.tsx` — `PersonaEditPage` (route `/app/$personaId/edit`) and `useEditPersona`,
  which now navigates instead of opening a modal. Desktop keeps the sessions pane beside the
  editor; on phones the editor is its own screen.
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
- `src/features/personas/persona-generator.tsx` (new): the hero Draft card with its own
  drafting-model picker, web-search checkbox (disabled with an explanation on providers without the
  flag), primary "Draft persona" button composing `Spinner`, blocked-state hints, overwrite-confirm
  `AlertDialog`, errors through `describeChatError`, abort on unmount.
- `src/features/personas/model-picker.tsx` (new): `ModelPicker` + the `NO_MODEL`/`CUSTOM_MODEL`
  values, extracted from the form.
- `src/features/personas/persona-form.tsx`: `PersonaFields` shared by create and edit; full-width
  two-column workspace with a sticky model rail holding the save button; `drafting` prop.
- `src/features/personas/persona-edit-page.tsx` (new) + `src/routes/app.$personaId.edit.tsx` (new):
  the edit page; `edit-persona-dialog.tsx` deleted; `EditPersonaProvider` removed from
  `app.$personaId.tsx`.
- `src/features/chat/session-list.tsx`: hides on phones when the editor pane is open, like for an
  open chat.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (10 tests in `generate-card.test.ts`), and
  `npx vite build` pass (2026-11-29). The built CSS contains the container queries
  (`@container field-group (width>=48rem)` and `@container (width>=42rem)`).
- Browser check with a live connection still to do: full-width workspace on desktop; drafting fills
  the fields on both create and edit; the drafting-model picker drives generation; typed fields
  survive unless confirmed; locked vault shows the hint; edit page reachable from the chat menu.

## Open questions / follow-ups

- **Verify** xAI Live Search and OpenRouter web plugin bodies against the live APIs.
- Groq "compound" models have built-in browsing without request options — a follow-up if wanted.
- ~~An explicit "update with AI" action on the edit page~~ — done differently in spec 25: the draft
  card now revises the current draft instead of needing a separate action.
- Generate voice samples when that column exists.
