# @open.pos/tauri

Local-first restaurant point-of-sale workspace implemented as a Next.js static
export inside a Tauri v2 desktop shell.

## Features

- register workflow for dine-in, takeaway, delivery, web-order and food-hub
  style channels
- menu modifiers, table transfer/merge, kitchen display and production state
  control
- recipe-driven ingredient consumption, receiving, low-stock alerts and stock
  movements
- customer loyalty, reservations, payments and shift reconciliation
- JSON export/import/reset persistence with no network dependency

## Commands

```bash
pnpm dev
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm dev:desktop
pnpm build:desktop
```

## Structure

- `src/lib/types.ts` — portable workspace schema
- `src/lib/pos.ts` — pure calculations, validations, transitions and reports
- `src/lib/usePos.ts` — localStorage-backed mutation orchestration
- `src/lib/seed.ts` — deterministic demo restaurant workspace
- `src/components/PosApp.tsx` — operational application shell
- `src-tauri/` — thin native desktop shell
