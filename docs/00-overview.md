# 00 — Overview

Open POS is a clean-room, local-first restaurant point-of-sale workspace. It is
informed by public Vietnamese F&B market research, including the product surface
visible at iPOS.vn, but uses original implementation, copy, artwork and
interaction design.

The first product slice covers the operating loop of a small restaurant or drink
shop: order capture, table state, kitchen/bar production, recipe inventory,
customer memory, reservations, payment, shift close and reporting.

## Principles

- offline-capable by default; no network is required for correctness
- integer-đồng calculations and inspectable state transitions
- domain logic separated from presentation
- corrections are explicit operational records, not silent mutation
- local data remains portable through JSON export/import

## Non-goals

- not an iPOS clone or redistribution
- not a payment gateway, fiscal invoice provider or tax authority integration
- not a multi-tenant cloud sync service in the first slice
