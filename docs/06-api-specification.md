# 06 — API specification

Open POS has no network API in the first slice. The local domain API is the
TypeScript contract in `packages/apps/cross/tauri/src/lib`.

## Pure calculation API

- `calculateLineAmount`, `calculateOrderTotals`
- `validateOrder`
- `usageForOrder`, `stockShortages`, `applyIngredientUsage`, `usageMovements`
- `deriveOrderStatus`, `nextLineStatus`, `openKitchenLines`,
  `kitchenLoadByStation`
- `shiftMetrics`, `salesByChannel`, `salesByCategory`, `topMenuItems`,
  `paymentTotals`
- `lowStockIngredients`, `loyaltyPointsForTotal`
- `isWorkspaceData`

## Mutation hook API

`usePos()` exposes workspace state plus intent-oriented mutations: order
creation, line editing, kitchen transitions, payment close, table
merge/transfer, shift open/close, stock receiving, reservation seating,
export/import and reset.

Every mutation either completes atomically in React state or throws before
mutation. Future sync APIs must treat this local workspace as the source of
truth until conflict resolution is designed.
