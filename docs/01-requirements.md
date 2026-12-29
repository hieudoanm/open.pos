# 01 — Requirements

## Functional

- create orders for dine-in, takeaway, delivery, web-order and marketplace-style
  channels
- capture menu items, quantities, modifiers, notes, customer and table context
- enforce required modifier selections and active-menu validation
- represent table availability, seating, ordering, billing and cleaning states
- transfer checks between free tables and merge two active checks
- route lines to hot kitchen, cold kitchen, bar or pass
- move production through queued, sent, preparing, ready and served states
- prevent closing while unresolved production work remains
- calculate subtotal, discount, service charge, VAT, payment and balance in
  integer đồng
- consume recipe ingredients on payment and record stock movements
- receive stock, show reorder alerts and retain movement history
- track customer visits, spend, tier, favorites and loyalty points
- create, cancel and seat reservations
- open and close shifts with opening cash, closing cash and expected-cash
  reporting
- report sales by channel, category, item and payment method
- export, import and reset complete workspaces

## Non-functional

- static frontend; no API routes or server runtime dependency
- strict TypeScript and deterministic domain functions
- localStorage persistence across browser or desktop webview sessions
- grayscale-first responsive UI with semantic colors only for state
- at least 80% domain coverage in the POS app and landing package tests
