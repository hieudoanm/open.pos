# open.pos

Open POS is a clean-room, local-first restaurant point-of-sale workspace
informed by the operational breadth of Vietnamese F&B products such as iPOS.vn:
register sales, table service, modifiers, kitchen routing, recipe inventory,
customer loyalty, reservations, online-order channels, payments, shifts and
management reporting.

It is original software. It does not copy iPOS source code, text, artwork,
icons, layouts or trade dress.

## Packages

### POS app

`packages/apps/cross/tauri` is the product: a Next.js static export embedded in
a thin Tauri desktop shell. It runs offline, persists workspaces in
browser/webview `localStorage`, and keeps domain rules in testable TypeScript
modules.

Implemented first slice:

- touch-friendly register for dine-in, takeaway, delivery, web-order and
  food-hub style channels
- menu categories, required modifier groups, notes, VAT and service-charge
  totals
- table status board with transfer and merge workflows
- station-level kitchen display for hot kitchen, cold kitchen, bar and pass
- controlled queued → sent → preparing → ready → served production flow
- payment validation, order close, recipe consumption and stock movements
- ingredient receiving, reorder alerts and movement history
- customer visit, spend, tier, favorites and loyalty points
- reservations that can be seated directly into active service
- shift open/close reconciliation and sales, channel, payment, category and item
  reports
- JSON export/import/reset persistence with no network dependency

### Landing site

`packages/landing` is the static GitHub Pages marketing/download site.

## Screenshots

<p align="center">
  <img src="packages/apps/cross/tauri/screenshots/desktop/01-overview-light.png" width="32%" alt="Open POS operations overview" />
  <img src="packages/apps/cross/tauri/screenshots/desktop/03-register.png" width="32%" alt="Open POS register" />
  <img src="packages/apps/cross/tauri/screenshots/desktop/06-kitchen-display.png" width="32%" alt="Open POS kitchen display" />
</p>

## Development

```bash
pnpm install
pnpm dev          # landing on :3000, POS app on :3300
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm format
pnpm dev:desktop
pnpm build:desktop
```

## Documentation

`docs/` contains the product requirements, data model, architecture, UI rules
and implementation plan. Treat those documents as normative; when code and docs
disagree, resolve explicitly rather than silently choosing.

## License

MIT. See `LICENSE`.
