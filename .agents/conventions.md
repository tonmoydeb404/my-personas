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
