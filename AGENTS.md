# AGENTS.md — open.pos

Open POS is a clean-room, local-first restaurant point-of-sale monorepo.
`packages/landing` is the static GitHub Pages site. The product frontend is
`packages/apps/cross/tauri`, a Next.js static export embedded in a Tauri v2
native shell.

`docs/` contains the product requirements, data model, architecture, UI rules
and implementation plan. Treat those documents as normative; when code and docs
disagree, resolve explicitly rather than silently choosing.

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm format
pnpm dev:desktop
pnpm build:desktop
```

## Conventions

- pnpm workspace + Turborepo; packages scoped `@open-pos/*`.
- Both frontend packages are static exports. Do not add Next.js API routes or
  server runtime features.
- The app is local-first: state lives in browser/webview `localStorage` and must
  keep working without network access.
- React + Tailwind CSS v4 + daisyUI 5; strict TypeScript; `@/*` path alias.
- Keep POS calculations, state transitions and validations in `src/lib`;
  components should stay presentational where practical.
- Money is integer đồng in domain logic; format only at the UI edge.
- Clean-room constraint: use iPOS.vn only as market/feature research. Do not
  copy iPOS source code, text, artwork, icons, layouts, or trade dress.
- Vietnamese F&B concepts may be represented (table service, kitchen stations,
  VAT-aware pricing, shift reconciliation), but implementation and copy must
  remain original.

## Validation

Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` from the root.
For Tauri shell changes, run `cargo check`, `cargo fmt --check`, and
`cargo clippy -- -D warnings` inside `packages/apps/cross/tauri/src-tauri`.
