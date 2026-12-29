# 10 — Implementation plan

## Completed first slice

1. local-first workspace schema, seed and persistence
2. order capture with modifiers and channel/table/customer context
3. controlled kitchen production workflow and station queues
4. payment close with validation, loyalty accrual and recipe inventory
   consumption
5. table transfer/merge, reservations, stock receiving and shift reconciliation
6. operational reports and JSON portability
7. clean-room landing page and branding

## Next vertical slices

1. ~~receipt preview, change due and mixed tenders~~ (done)
2. ~~menu/modifier administration~~ (done: item creation, price edits,
   availability toggles, categories); item availability scheduling remains
3. ~~stock count and waste workflows~~ (done); transfer and supplier receipt
   workflows remain
4. ~~kitchen aging indicators~~ (done); bump workflows and station-specific
   filtering persistence remain
5. online-order import adapters behind explicit review queues
6. ~~accounting export handoff~~ (done: `open-pos.accounting-export.v1` JSON);
   automated sync remains
7. optional encrypted backup/sync without making network access mandatory
