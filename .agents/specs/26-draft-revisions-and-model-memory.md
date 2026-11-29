# 26 · Draft revisions and remembered models

> Status: done (browser check pending) · Depends on: 20 (persona creator), 05 (profile settings), 24 (model picker) · Last updated: 2026-11-29

## Goal

Two friction points when drafting personas with AI (owner request, 2026-11-29):

1. **Retyping the whole idea.** The draft card only sent the idea box to the model, so on the edit
   page (or after a first draft) a small change — "make him older" — forced the user to re-describe
   the entire persona. The draft must always build on the draft that is already there.
2. **Re-picking the model.** Every picker (the Draft card's drafting model, and the persona form's
   three model slots on the create page) started empty, so the user re-chose the same connection and
   model every time. Each section must remember the last model used there and prefill it.

## Scope

**In:**

- `generatePersonaCard` accepts the current draft (name, tagline, persona card); when present, the
  prompt frames the idea as a **revision** of that draft and keeps whatever the idea does not change.
- The Draft card passes the current form fields as the current draft — the saved persona on the edit
  page (always), whatever is typed or previously drafted on the create page (when fields are touched).
- Last-used models per section stored in `profiles.settings.lastModels`, keyed by section
  (`draft`, `chat`, `memory`, `embedding`), each `{connectionId, modelId}`. Syncs across devices.
- The Draft card writes `lastModels.draft` after every successful generation and prefills its picker
  from it (only when the remembered connection still exists).
- The persona form writes `lastModels.chat/memory/embedding` on save and prefills the **create**
  page's empty slots from them; the edit page keeps prefilled-from-persona (the persona already
  remembers), and refreshes the memory on save.
- Confirmation dialog reworded so it fits revisions ("Apply the new draft?"), and the card copy says
  the draft builds on the fields below.

**Out (deliberately):**

- No diff view and no field-level merge (a draft replaces all three fields after confirm, as in
  spec 20); the revision prompt is what makes small changes usable.
- No per-page split of the drafting memory — create and edit share one `draft` section, because it
  is the same card doing the same job.
- No change to chat's model switcher: the chat already remembers per chat (`chats.modelOverride`).

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Revision lives in the same Draft card (`current` param), not a separate "update with AI" action | One card, one mental model (spec 20); referencing the current draft is strictly better for both create and edit — closes spec 20's follow-up | A dedicated "Update with AI" button that only sends the idea as a change request |
| `current` is passed only when the fields hold a real draft (`fieldsTouched` on create; always on edit) | The default template text is boilerplate, not a draft; sending it would anchor the model on filler | Always sending all three fields verbatim |
| Revision instruction appended to the prompt (idea + current JSON, "treat the idea as a change request") | Keeps `DRAFT_SYSTEM` static (prompt-cache friendly) and is trivially unit-testable | A second system prompt variant |
| Last-used models in `profiles.settings.lastModels` (JSON, unknown keys preserved) | Syncs across devices for free, merges with existing keys, no schema change; connections are Appwrite rows so the ids stay valid elsewhere | localStorage (device-bound); a new table (overkill for a preference) |
| Keyed by section, not one global value | Each picker means a different thing (drafting vs chat vs background vs embeddings); the owner said "every section" | One `lastModel` for everything |
| Prefill only when the remembered connection still exists, and only into empty slots | A deleted connection must not pair a stale model id with a fallback connection; never clobber what the user already chose | Unconditional prefill |
| Write `lastModels.draft` right after a successful generation (before the overwrite confirm) | The model really was used; canceling the confirm is still a use | Writing only when the draft is applied |
| Confirmation copy is context-free ("Apply the new draft?") | The old "Replace what you typed?" is wrong on the edit page, where the fields hold the saved persona | Keeping spec 20's wording on edit |

## Design

### Generation (`src/lib/personas/generate-card.ts`)

- `generatePersonaCard({ model, idea, current?, provider, webSearch, signal })` — `current` is the
  existing draft. Prompt building extracted to `buildDraftPrompt({ idea, current, webSearch })`
  returning `{ system, prompt }`, so the revision wording is unit-tested without mocking `ai`.
- With `current`, the prompt reads: the current draft as JSON, then the idea, then "treat the idea
  as a change request: apply exactly what it asks, keep everything else — facts, voice, structure —
  and still reply with the full JSON object."
- Parsing and web-search behaviour unchanged (spec 20).

### Settings (`src/data/profile/`)

- `LastModelSection = 'draft' | 'chat' | 'memory' | 'embedding'`;
  `lastModels: Partial<Record<LastModelSection, ModelRef>>` on `ProfileSettings`, surfaced as
  `Profile.lastModels` and parsed defensively (`parseLastModels`: bad entries dropped).
- `useRememberModel()` mutation: `{ section, model: ModelRef | null }` merges into
  `settings.lastModels` (preserving other keys, as `useSetAdaptationOff` does) and invalidates the
  profile query.

### UI (`src/features/personas/`)

- `PersonaGenerator` gains `current: PersonaDraft | null`; copy switches on it; prefills its picker
  from `lastModels.draft`; remembers after each successful generation.
- `PersonaFields` computes the current draft from its state, prefills the create page's empty slots
  from `lastModels`, and calls `useRememberModel` for the three slots after a successful save.

## How it was built

- `src/lib/personas/generate-card.ts`: `buildDraftPrompt` extracted (pure, exported),
  `REVISION_RULE`, `current` param threaded through `generatePersonaCard`; tests added for the
  revision and fresh-draft prompt shapes.
- `src/data/profile/profile.ts`: `LastModelSection`, `LastModels`, `parseLastModels`, `lastModels`
  on `ProfileSettings` and `Profile`; parsed in `profile-repository.ts` (`toProfile`); tests in
  `profile.test.ts`.
- `src/data/profile/profile-queries.ts`: `useRememberModel`.
- `src/features/personas/persona-generator.tsx`: `current` prop, revision copy, `lastModels.draft`
  prefill + remember, reworded confirm dialog.
- `src/features/personas/persona-form.tsx`: current draft passed to the generator, create-page
  prefill for the three slots, remember-on-save.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (129, including the new `buildDraftPrompt` and
  `parseLastModels` cases), and `npx vite build` all pass (2026-11-29).
- Browser check pending: edit page draft with a one-line change rewrites the card around it; the
  drafting picker comes back as left after a reload; the create page's model rail prefills from the
  last saved persona; a draft with dirty fields still confirms before applying.

## Open questions / follow-ups

- Remember the drafting model per persona? Not now — the card is shared by create and edit and the
  owner asked per section.
