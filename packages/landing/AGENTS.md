# AGENTS.md - packages/landing

## Overview

Landing page for Open POS. Next.js 16 App Router static-export site + Tailwind
CSS v4 + DaisyUI 5, deployed to GitHub Pages at
`https://hieudoanm.github.io/open.pos/` with production `basePath` and
`assetPrefix` set to `/open.pos`.

## Commands

```bash
pnpm install
pnpm run dev          # dev server on :3000
pnpm run build        # static export → out/
pnpm run lint
pnpm run typecheck
pnpm run test         # vitest
pnpm run test:coverage  # vitest + v8, 80% thresholds enforced
```

## Structure

- `src/app/layout.tsx` — metadata, fonts, theme init script, global
  `Navbar`/`Footer`.
- `src/app/page.tsx` — landing content passed to shared components.
- `src/components/molecules/` — shared components (`Navbar`, `Hero`, `Features`,
  `CTA`, `Footer`, `SectionHead`, `ThemeToggle`). Keep these aligned with other
  `hieudoanm/*/packages/landing` repos; only theme names in `ThemeToggle`
  differ.
- `src/lib/content.ts` — iPOS-informed but original restaurant POS feature and
  content research.
- `src/app/globals.css` — Tailwind v4 import plus the custom DaisyUI
  `open-pos-light`/`open-pos-dark` themes.
- `public/` — static brand, preview, crawler and metadata assets.

## Conventions

- Keep `output: 'export'`; no server features, API routes, or client network
  fetching.
- `basePath`/`assetPrefix` are `/open.pos` in production only. Raw asset URLs
  must include `BASE`.
- Themes are `open-pos-light` and `open-pos-dark`; `ThemeToggle` persists under
  `open-pos-theme` and the init script in `layout.tsx` must stay synchronized.
- This is a clean-room implementation informed by public product research. Do
  not copy iPOS source code, text, artwork, icons, layouts, or trade dress.
- Footer follows the shared contract: dynamic year, lowercase repo name, one
  tagline, and exactly two right-aligned links: GitHub and README.

## Validation

```bash
pnpm --filter @open.pos/landing typecheck
pnpm --filter @open.pos/landing lint
pnpm --filter @open.pos/landing test:coverage
pnpm --filter @open.pos/landing build
```

Keep test coverage at or above 80%.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may
all differ from your training data. Read the relevant guide in
`node_modules/next/dist/docs/` (resolved from this file's directory; in
monorepos the `next` package may not be visible from the repo root) before
writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at
`node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a
diff only re-creates the uncommitted change; committing it with your work keeps
the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during
`next dev` or `next build` are part of the `experimental.agentUpgrade` workflow.
Follow these reminders' instructions while respecting user instructions
declining upgrades.

<!-- END:nextjs-agent-upgrade -->
