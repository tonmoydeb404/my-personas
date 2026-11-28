# 03 · Modular structure and conventions

> Status: done · Depends on: 01, 02 · Last updated: 2026-11-28

## Goal
Make the codebase easy for any later contributor (human or AI) to extend without guessing.

## Decisions
The rules are in `.agents/conventions.md` (named exports only, kebab-case, `index.ts` barrels, feature modules, thin routes, doc comments). Why:
- **Barrels + named exports** give one import path per module and make renames and moves cheap.
- **Feature folders** keep a feature's UI and logic together, so a spec maps to a folder.
- **Thin routes** keep TanStack Router concerns (paths, meta, loaders) apart from UI.

## How it was built
The original flat `src/components/` was split into `src/features/{chat,personas,site,landing,auth,legal}` plus shared `src/components` and `src/lib`. ESLint now ignores `.output`, `.agents` and `.tanstack`.

## Acceptance
`npx tsc --noEmit`, `pnpm lint` and `npx vite build` pass.
