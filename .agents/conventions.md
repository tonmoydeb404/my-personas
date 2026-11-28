# Code conventions

These are decided by the project owner. Follow them in every change.

## Files and exports
- **kebab-case** for every file and folder name (`session-list.tsx`, not `SessionList.tsx`).
- **Named exports only.** No `export default`.
  - Exceptions: tool config files that require a default export (`vite.config.ts`, `vitest.config.ts`, `eslint.config.js`, `prettier.config.js`).
- **Every folder has an `index.ts` barrel** that re-exports its public modules with `export * from './file'`.
- Import from the barrel (`#/components`, `#/features/chat`, `#/lib`), never deep into another folder's files. Inside one folder, import siblings relatively.
- Route files under `src/routes/` follow TanStack Router naming (`app.$personaId.tsx`, `__root.tsx`); the `$` and `__` are router syntax, not a convention break. Each exports a named `Route`.

## Structure (modular)
```
src/
  routes/       thin: path, head/meta, loader, and a component imported from a feature
  features/     one folder per feature; owns its UI components and UI-only hooks
  data/         domain types, repositories (Appwrite calls) and TanStack Query hooks
  components/   shared, feature-agnostic UI primitives only
  lib/          app-wide constants, clients and helpers (lib/appwrite, lib/vault, ...)
```
- Dependencies point one way: `routes -> features -> data -> lib`. `components` is shared UI and imports nothing above `lib`.
- `data` never imports from `features` or `components`; `lib` never imports from `data`, `features` or `components`.
- Features may import another feature's barrel but never its internals; prefer sharing through `data` or `components`.
- Keep modules small and single-purpose. Split before a file does two jobs.

## Comments
- Every module that is not obvious from its name gets a doc comment saying **what it is for**.
- Comment the **why** (decisions, constraints, gotchas), not the what. Point to the spec when a behavior comes from one.
- Mark temporary code `TEMPORARY` or `TODO(spec-id)` with the spec that removes it.

## Quality gates
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` and `npx vite build` must pass before a feature is done.
- Pure logic (crypto, parsing, formatting) gets unit tests next to it (`*.test.ts`, Vitest). UI is verified in a real browser.
- Commit feature by feature with Conventional Commit messages. Do not add AI co-author or attribution lines to commits.

## UI components (shadcn/ui, spec 10)
- Use shadcn components for UI primitives; do not hand-build buttons, inputs, dialogs, cards, badges, empty states, loading placeholders or the chat thread. Add components with `npx shadcn@latest add <name>` and read the skill in `.agents/skills/shadcn` first.
- The look is the **Cirrune design**, not the stock shadcn style. The components in `src/components/ui/` are deliberately restyled (larger type, pill buttons, 44px fields, 18px cards, tinted bubbles). Change a look by editing the component's variants, not by overriding at each call site. After any `shadcn add` of a new component, and after anything that overwrites `src/components/ui/` (`init`, `apply`, `--overwrite`), run `python3 .agents/scripts/restyle-shadcn-ui.py`; spec 10 also lists how to restore the theme.
- The app's teal is `brand` (`bg-brand`, `text-brand-ink`); shadcn's `accent` is a hover surface. Prefer the semantic tokens (`bg-background`, `text-muted-foreground`, `bg-primary`) in new code.
- Forms use `FieldGroup` + `Field`; pending buttons compose `Spinner` with `data-icon="inline-start"`; icons come from `lucide-react` (only the brand mark and the Google logo are custom).
- `cn` is imported from the `cn` package. `src/components/ui/` is generated code: ESLint ignores it and its imports are relative.
