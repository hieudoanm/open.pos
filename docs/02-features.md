# 02 — Features

## Implemented

- Register: channel-aware order creation, menu browsing, modifiers, quantity
  edits, kitchen send and payment close
- Tables: floor status, active-check drill-down, transfer and merge
- Kitchen display: station queues and controlled production transitions
- Inventory: recipe explosion, automatic usage movements, receiving and
  low-stock alerts
- Customers: tier, points, visits, spend, notes and favorites
- Reservations: booking capture, cancellation and seat-into-service flow
- Reports: channel mix, category mix, top items, payment totals and shift
  reconciliation
- Payments: progressive mixed tenders, split-bill quick actions, partial
  payment recording, change due and printable receipt preview
- Discounts: order-level amounts, per-line discounts with VAT-aware
  allocation, and automatic promotions (percent/amount/buy-X-get-Y/bundle
  combos, channel- and time-scoped) recorded on the check at close
- Resilience: skeleton loading, consistent empty states, render error
  boundary and corrupted-workspace recovery without data overwrite
- Menu administration: item creation with SKU validation, price edits,
  activation toggles, availability windows, categories, modifier groups and
  recipe lines
- Inventory controls: waste recording, stock counts, signed adjustments and
  an immutable movement ledger audit trail
- Kitchen escalation: aging indicators, station filtering persistence and
  bump-all/station bump tools
- Online orders: JSON payload import, staff review queue with accept/reject
  and SKU matching
- Order history: completed/cancelled order lookup with receipt reprint
- Accounting: `open-pos.accounting-export.v1` handoff for open.accounting
- Team: staff directory with roles, PIN-based operator sign-in at the
  terminal and per-order operator attribution
- Accountability: void/cancel reasons recorded on orders and lines, shown
  in the check and order history audit trail
- Register: category browsing, availability filtering and instant name/SKU
  search
- Access control: manager-only gating for voids, workspace import and demo
  reset, enforced through operator sign-in
- Backups: passphrase-encrypted workspace export (AES-GCM, PBKDF2) with
  automatic detection and decrypt-on-import
- Settings: restaurant profile, per-channel service charge configuration,
  JSON export/import and demo reset

## Near-term candidates

- promotion rules beyond bxgy (bundle pricing, second-cheapest-free)
- ingredient internal transfer workflows between storage locations
- automated online-order adapters (GrabFood/ShopeeFood/webhook endpoints)
- hardware abstraction for receipt printers and cash drawers
- kitchen audio escalation for late tickets

## Explicitly later

- multi-branch synchronization
- payroll/HRM
- fiscal e-invoice issuance
- payment gateway settlement
