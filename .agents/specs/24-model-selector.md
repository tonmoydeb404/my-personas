# 24 · Model selector (searchable, responsive)

> Status: done (browser check pending) · Depends on: 08 (model picker), 10 (shadcn + Cirrune), 16 (mobile polish) · Last updated: 2026-11-29

## Goal
Choosing a model means scrolling a flat, unsorted-feeling `Select` that can list hundreds of ids, and on phones the native-feeling select is a poor fit for long lists. The model picker gets a proper selector: **searchable everywhere**, rendered as a **bottom drawer on phones** and a **popover select-with-search on desktop** — as one shared component any feature can reuse.

## Scope
**In:** a shared responsive combobox primitive (`components`), reworking `ModelPicker` on top of it (3 persona-form slots + the persona generator), the "Custom model…" escape hatch, keyboard + touch behavior.
**Out (deliberately):** the connection `Select` (short list, no search needed); grouped-by-provider lists (one connection is active at a time); command-palette-style global search.

## Decisions
| Decision | Why | Rejected alternatives |
|---|---|---|
| Model lists come from the provider's `/models` API (`listModels`), cached in localStorage for 3 h | The catalog must never be handwritten; providers add models too fast. The cache (spec 24) avoids re-calling the rate-limited API on every reload; entries are keyed per connection, validated against provider + base URL, and empty lists are never cached (they mean the fetch failed). | Handwritten catalogs (stale, wrong per provider); in-memory `staleTime` only (lost on reload); caching empty lists (hides real models). |
| One shared `ResponsiveCombobox` in `src/components`, not a model-specific widget | The drawer-vs-popover split is presentation; any long option list (models, deployments, future pickers) wants the same shell. Mirrors `ResponsiveDialog` (spec 10). | A `ModelCombobox` in `features/personas` (not reusable); inline code in each picker (duplication). |
| Desktop = Popover + Command (cmdk); mobile = Drawer (vaul) + Command, switched by `useIsMobile` | Matches the app's established responsive pattern and touch expectations: popover-with-search on pointer devices, a swipeable sheet with big touch targets on phones. | Radix `Select` with a search hack (Select has no search); `ResponsiveDialog` reuse (a modal per selection is heavier than a popover on desktop). |
| Trigger styled like `SelectTrigger` (field look), not a pill `Button` | The control sits inside `Field` forms; it must read as a form field like every other control (Cirrune, spec 10). | shadcn's stock `Button variant="outline"` combobox trigger (reads as an action, pill radius). |
| "Custom model…" moved to a `footer` slot below the list | cmdk filters items against the search, so a custom entry inside the list would vanish while typing; the escape hatch must stay reachable for Azure deployments/unlisted ids (spec 08). | A `CommandItem` for it (filtered away mid-search). |
| `ResponsiveCombobox` takes plain `{ value, label }` options and calls back `onValueChange`; no data fetching inside | Keeps `components` free of `data` imports (conventions); `ModelPicker` keeps the models query and NO_MODEL/CUSTOM semantics. | Passing a `useConnectionModels` handle down (wrong dependency direction). |
| No auto-focus of the search input on mobile | Focus pops the keyboard immediately and covers half the list; users tap search when they want it. Desktop popover keeps focus for keyboard nav. | `autoFocus` everywhere. |
| Drawer gets `repositionInputs={false}` | vaul shifts the sheet when an input is focused on iOS, which jumps the drawer while typing the search. | Default vaul behavior (jumpy). |

## Design
- **Data:** `useConnectionModels` (data layer) fetches through `listModels` (provider `/models` API with the decrypted key) and now reads/writes a localStorage cache (`cached-models.ts`, 3 h TTL, per connection, provider/base-URL validated, unit-tested). The query's `staleTime` matches the TTL.
- `ResponsiveCombobox({ id, title, value, onValueChange, options, placeholder?, searchPlaceholder?, emptyMessage?, disabled?, footer? })`.
  - **Desktop:** `Popover` → field-styled trigger (selected label or `placeholder`, chevron) → `PopoverContent` (trigger width) with `Command`: `CommandInput`, `CommandList` (scrollable, capped height), `CommandEmpty`, one `CommandGroup` of `CommandItem`s with a check on the selected row; `footer` renders below the list.
  - **Mobile:** the same trigger opens a `Drawer` with `DrawerTitle` (`title`), the same `Command`, and the `footer` pinned under the list above the safe area.
  - Selecting an option always closes the popover/drawer and reports the option's `value`.
- `ModelPicker` (spec 08 addendum) keeps its API and internals: connection `Select`, `useConnectionModels`, saved-model-kept-in-options, manual-input mode with datalist. Only the model `Select` is replaced: `[{NO_MODEL, noneLabel}, ...models]` as options, empty value + `placeholder="Loading models…"` while fetching, footer button swaps to the custom input.

## How it was built
- **`src/data/vault/cached-models.ts`** (new, + unit tests): the localStorage cache for model lists — `readCachedModels` / `writeCachedModels` with `MODELS_CACHE_TTL_MS` (3 h), storage injected as a parameter so node-env Vitest can exercise misses, expiry, provider/base-URL mismatch, corruption and the never-cache-empty rule.
- **`src/data/vault/use-connection-secrets.ts`**: `useConnectionModels` checks the cache before calling `listModels` (still the provider's `/models` API with the decrypted key) and stores fresh results; the query's `staleTime` now matches the TTL.
- **`src/components/ui/command.tsx`, `src/components/ui/popover.tsx`** (new): shadcn `command` (cmdk) and `popover` in the project's radix-nova style. CommandInput was adapted to Cirrune (the app's restyled 44 px `InputGroup`, 15 px text) and CommandItem rows enlarged for touch. `no-scrollbar` was added as a Tailwind v4 `@utility` in `src/styles.css`.
- **`src/components/responsive-combobox.tsx`** (new): the shared `ResponsiveCombobox` — desktop: `Popover` (trigger width) + `Command`; mobile: `Drawer` (`repositionInputs={false}`, 46 dvh list, safe-area padding) + the same `Command`. One field-styled trigger shared by both, a `footer` slot that survives the search filter, check mark via the component's `data-checked`.
- **`src/features/personas/model-picker.tsx`**: the model `Select` is replaced by `ResponsiveCombobox` (options = "no model" + the API list, saved model kept selectable); "Custom model…" became the footer button "Type a custom model…", so `CUSTOM_MODEL` was deleted. Connection select, manual-input mode and datalist unchanged. All three persona-form slots and the persona generator inherit the new behavior through the same props.

## Acceptance
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (120), `npx vite build` all pass.
- Live browser check **pending** (needs the owner's Appwrite + provider account, as in specs 20/22): desktop popover search + select; phone drawer with search, swipe-to-close and safe areas; "Type a custom model…" round-trip; second persona-form visit serves models from the local cache (no `/models` request in devtools within 3 h).

## Open questions / follow-ups
- If another long-list picker appears (e.g. provider-wide search across connections), consider grouping support in `ResponsiveCombobox`.
