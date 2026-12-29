# Asset notes

`assets/branding/svg/` contains the editable vector masters. Generated rasters
live in `assets/branding/png/` and package `public/` directories; do not edit
generated files directly.

## Conventions

- Keep the mark flat, geometric and strictly black/white (`#000000` and
  `#ffffff` only).
- The mark is the `PiStorefront` glyph from `react-icons/pi` (Phosphor Icons,
  MIT), representing a local restaurant storefront and point of sale. Static
  brand SVGs embed the exact icon geometry so raster assets render identically
  everywhere.
- `logo.svg` is the canonical app mark; `favicon.svg`, `square.svg` and `og.svg`
  are derived layouts.
- Run `assets/svg-to-png.sh` and `assets/sync-assets.sh` after changing a vector
  master.
