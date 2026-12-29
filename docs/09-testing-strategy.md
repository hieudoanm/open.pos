# 09 — Testing strategy

## POS app

- unit-test pure totals, validation, recipe usage, shortages, kitchen
  transitions and reports in `pos.test.ts`
- integration-test mutation orchestration, local persistence and workspace
  import/export in `usePos.test.tsx`
- enforce at least 80% statements, branches, functions and lines over domain
  modules
- use screenshot scripts as visual smoke coverage for major modules

## Landing

- test semantic page sections, researched content, metadata helpers and shared
  components
- enforce at least 80% coverage

## Verification gates

Run root `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`. For Tauri
shell changes, additionally run Cargo format/check/clippy inside `src-tauri`.
