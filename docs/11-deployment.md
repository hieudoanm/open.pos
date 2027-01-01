# 11 — Deployment

## Local development

- landing: `pnpm --filter @open.pos/landing dev` on `:3000`
- POS frontend: `pnpm --filter @open.pos/tauri dev` on `:3300`
- desktop shell: `pnpm dev:desktop`

## Static web

Both packages use `output: 'export'`. The landing package is intended for GitHub
Pages with production base path `/open.pos`.

## Desktop

`pnpm build:desktop` builds the static frontend and native Tauri bundle. Release
signing, notarization and updater configuration are intentionally outside the
first slice.

## Release assets

Brand masters live in `assets/branding/svg`; regenerate rasters and package
icons with `assets/svg-to-png.sh` and `assets/sync-assets.sh` after changing
them.
