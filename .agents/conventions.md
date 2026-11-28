# Code conventions

These are decided by the project owner. Follow them in every change.

## Files and exports
- **kebab-case** for every file and folder name (`session-list.tsx`, not `SessionList.tsx`).
- **Named exports only.** No `export default`.
  - Exceptions: tool config files that require a default export (`vite.config.ts`, `eslint.config.js`, `prettier.config.js`).
- **Every folder has an `index.ts` barrel** that re-exports its public modules with `export * from './file'`.
- Import from the barrel (`#/components`, `#/features/chat`, `#/lib`), never deep into another folder's files. Inside one folder, import siblings relatively.
- Route files under `src/routes/` follow TanStack Router naming (`app.$personaId.tsx`, `__root.tsx`); the `$` and `__` are router syntax, not a convention break. Each exports a named `Route`.

## Structure (modular)
```
src/
  routes/       thin: path, head/meta, loader, and a component imported from a feature
  features/     one folder per feature; owns its components, hooks and logic
  components/   shared, feature-agnostic UI primitives only
  lib/          app-wide constants, clients and services (grows into lib/appwrite, lib/vault, ...)
```
- A feature may import from `components`, `lib` and other features' barrels. `components` and `lib` never import from `features`.
- Keep modules small and single-purpose. Split before a file does two jobs.

## Comments
- Every module that is not obvious from its name gets a doc comment saying **what it is for**.
- Comment the **why** (decisions, constraints, gotchas), not the what. Point to the spec when a behavior comes from one.
- Mark temporary code `TEMPORARY` or `TODO(spec-id)` with the spec that removes it.

## Quality gates
- `npx tsc --noEmit`, `pnpm lint`, and `npx vite build` must pass before a feature is done.
- Commit feature by feature with Conventional Commit messages. Do not add AI co-author or attribution lines to commits.
