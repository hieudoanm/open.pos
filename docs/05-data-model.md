# 05 — Data model

The portable workspace has `schemaVersion: 1` and these entities:

- **RestaurantProfile** — name, address, phone, currency, default VAT and
  service-charge rate
- **Category** — menu grouping and sort order
- **ModifierGroup/ModifierOption** — min/max selection rules and price deltas
- **MenuItem** — SKU, category, station, price, VAT rate, active flag, modifier
  groups and recipe lines
- **Ingredient** — unit, on-hand quantity, reorder point, unit cost and optional
  expiry date
- **DiningTable** — area, capacity, status and active order reference
- **Customer** — phone, tier, points, visits, total spend, favorites and note
- **Order/OrderLine** — channel, table/customer references, status, lines,
  discount, service charge, payments and timestamps
- **Payment** — method, amount and tender timestamp
- **Shift** — cashier, opening/closing cash and status
- **Reservation** — guest, party size, start time, table and seating status
- **StockMovement** — purchase, usage, adjustment, waste or transfer record

## State machines

- line: queued → sent → preparing → ready → served; queued/sent may cancel
- order derives from line states and becomes completed only after payment
  validation
- table follows active order state, with cleaning as a manual operational state
- shift: open → closed
- reservation: booked → seated/completed or cancelled
