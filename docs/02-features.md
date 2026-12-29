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
- Payments: mixed tenders, change due and printable receipt preview
- Menu administration: item creation with SKU validation, price edits,
  activation toggles, availability windows, categories, modifier groups and
  recipe lines
- Inventory controls: waste recording, stock counts and signed adjustments
- Kitchen escalation: aging indicators, station filtering persistence and
  bump-all/station bump tools
- Online orders: JSON payload import, staff review queue with accept/reject
  and SKU matching
- Order history: completed/cancelled order lookup with receipt reprint
- Accounting: `open-pos.accounting-export.v1` handoff for open.accounting
- Settings: restaurant profile, JSON export/import and demo reset

## Near-term candidates

- item-level discounts
- ingredient internal transfer workflows
- automated online-order adapters (GrabFood/ShopeeFood/webhook endpoints)
- hardware abstraction for receipt printers and cash drawers
- kitchen audio escalation for late tickets

## Explicitly later

- multi-branch synchronization
- payroll/HRM
- fiscal e-invoice issuance
- payment gateway settlement
