# assets

Canonical branding sources for Open POS.

- `branding/svg/` — editable vector masters (black/white only)
- `branding/png/` — generated rasters (do not edit by hand)
- `svg-to-png.sh` — rasterise the masters into `branding/png/`
- `sync-assets.sh` — copy branding into package `public/` directories and
  regenerate the Tauri icons

Both scripts require `rsvg-convert` (`brew install librsvg`); the favicon
pipeline additionally uses `magick` when available.
