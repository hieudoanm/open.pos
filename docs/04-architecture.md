# 04 — Architecture

pnpm/turbo monorepo, static everywhere.

## Packages

- `packages/apps/cross/tauri` — `@open.pos/tauri`; the product: Next.js static
  export embedded in a Tauri v2 desktop shell. Domain logic in `src/lib`,
  components presentational where practical
- `packages/landing` — `@open.pos/landing`; marketing/downloads site, Next.js
  static export → GitHub Pages

## Data flow

```
user action ──► usePos hook ──► pure pos.ts rules ──► WorkspaceData
                     │                                      │
                     └──────────── localStorage ◄───────────┘
```

No network is in the correctness path. Optional future integrations must degrade
gracefully to offline behavior.

## Conventions

- `pos.ts` contains pure calculations, state transitions, validation and reports
- `usePos.ts` owns mutation orchestration and localStorage persistence
- `seed.ts` creates the deterministic demo workspace
- `types.ts` defines portable workspace entities
- money is integer đồng; UI formatting happens at the edge
