# @open-pos/tauri

Local-first Open POS product frontend. Next.js 16 static export + React 19 +
Tailwind CSS v4 + DaisyUI 5, embedded in a thin Tauri v2 shell. The app is
English-first in copy, Vietnamese-first in F&B domain concepts, and must work
without network access.

## Current product scope

Implemented first slice:

- channel-aware register for dine-in, takeaway, delivery, web-order and
  marketplace-style order sources
- menu categories, required modifiers, notes, VAT and service-charge totals
- table status, transfer and merge workflows
- station-level kitchen display and queued → sent → preparing → ready → served
  production flow
- payment validation, order close, loyalty accrual and recipe-driven inventory
  consumption
- ingredient receiving, stock movements, low-stock alerts and expiry visibility
- customer visits, spend, tier, favorites and loyalty points
- reservations seated directly into service
- shift reconciliation, sales/category/channel/item/payment reporting
- JSON export/import/reset persistence in browser/webview `localStorage`

Later modules should follow `docs/10-implementation-plan.md` and remain vertical
slices. Paid or kitchen-started records are immutable in place; corrections are
explicit new operational records.

## Commands

```bash
pnpm dev            # Next.js on :3300
pnpm build          # static export → out/
pnpm typecheck
pnpm lint
pnpm test           # POS-domain coverage enforced
pnpm dev:desktop    # Tauri shell + frontend dev server
pnpm build:desktop  # production native bundle
```

For `src-tauri` changes also run:

```bash
cd src-tauri
cargo fmt --check
cargo check
cargo clippy -- -D warnings
```

## Conventions

- Keep `output: 'export'`; no API routes, server runtime or required network.
- Money is integer đồng in `src/lib`; format only at the UI edge.
- Domain logic belongs in `src/lib`; components stay presentational.
- Use `react-icons/pi`; the brand mark is `PiStorefront`.
- Grayscale-first UI; semantic colors only for status and validation states.
- Do not copy iPOS code, copy, artwork, icons, layouts or trade dress.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
