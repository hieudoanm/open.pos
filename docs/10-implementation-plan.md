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

## Completed vertical slices

1. ~~receipt preview, change due and mixed tenders~~ (done)
2. ~~menu/modifier administration~~ (done: item creation, price edits,
   availability toggles, categories, modifier-group management)
3. ~~stock count and waste workflows~~ (done)
4. ~~kitchen aging indicators~~ (done); ~~bump workflows and station filter
   persistence~~ (done)
5. ~~online-order import review queue~~ (done: JSON payload import, accept/
   reject review, SKU matching); automated aggregator adapters remain
6. ~~item availability scheduling~~ (done: HH:mm windows incl. overnight)
7. ~~order history with receipt reprint~~ (done)
8. ~~per-order service charge editing~~ (done)
9. ~~accounting export handoff~~ (done: `open-pos.accounting-export.v1` JSON);
   automated sync remains

10. ~~item-level discounts~~ (done: per-line amounts with VAT-aware
    allocation)
11. ~~split-bill partial payments~~ (done: progressive tender recording with
    quick-split actions)
12. ~~per-channel service charge configuration~~ (done)

13. ~~automatic promotions~~ (done: percent/amount, channel/time-scoped,
    recorded at close); advanced promo rules remain
14. ~~inventory movement ledger~~ (done)
15. ~~resilient UI states~~ (done: skeleton loading, empty states, error
    boundary, corrupted-workspace recovery)

16. ~~staff directory, PIN sign-in and operator attribution~~ (done);
    role-based action gating remains
17. ~~void/cancellation reason audit~~ (done)
18. ~~register menu search~~ (done)

19. ~~buy-X-get-Y promotions~~ (done: per-SKU groups, cheapest unit free)
20. ~~role-based permission gating~~ (done: manager-only voids/import/reset)
21. ~~encrypted backups~~ (done: AES-GCM + PBKDF2 passphrase export/import)
22. ~~supplier purchasing workflow~~ (done: suppliers, purchase orders,
    partial receiving, weighted-average costing)
23. ~~shift Z-reports~~ (done: printable reconciliation with cash variance)
24. ~~kitchen prep-time analytics~~ (done: sent-to-ready averages per station)
25. ~~shift cash events~~ (done: pay-ins/pay-outs in Z-report reconciliation)
26. ~~order refunds~~ (done: proportional money-back, negative tenders,
    recipe restock, loyalty reversal)
27. ~~low-stock purchasing~~ (done: one-click draft lines from reorder alerts)
28. ~~kitchen tickets~~ (done: printable per-station production tickets)
29. ~~hold and fire~~ (done: held courses invisible to kitchen until fired)
30. ~~sales trend~~ (done: 14-day net sales chart in reports)
31. ~~bundle promotions~~ (done: fixed-price combos across multiple SKUs)
32. ~~stock transfers~~ (done: inter-location transfer in/out with audit)
33. ~~loyalty redemption~~ (done: points as a payment tender at checkout)
34. ~~check splitting~~ (done: move selected lines into a separate check)
35. ~~food cost and margins~~ (done: recipe-cost analytics per item)
36. ~~visual floor plan~~ (done: draggable table positions on a room map)
37. ~~keyboard shortcuts~~ (done: register hotkeys with input-focus safety)
38. ~~customer display~~ (done: `?display` second-screen mode, live synced)
39. ~~reservation deposits~~ (done: applied as payments when seated)
40. ~~restaurant profile~~ (done: editable receipt identity and footer message)
41. ~~denomination counting~~ (done: bill-count cash reconciliation at close)
42. ~~losses report~~ (done: consolidated waste, void and refund analytics)
43. ~~category promotions~~ (done: percent-off scoped to a menu category)
44. ~~cheapest-free promotions~~ (done: cheapest unit free per buy-group)
45. ~~CSV exports~~ (done: items/margins, orders and inventory movements)
46. ~~tips~~ (done: per-tender tips outside the bill, shift-reconciled)
47. ~~favorites reorder~~ (done: one-tap customer favorites in the register)
48. ~~waitlist~~ (done: walk-in queue seated into fitting tables)
49. ~~print stylesheet~~ (done: receipts, tickets and Z-reports print clean)
50. ~~kitchen audio alerts~~ (done: optional sound on new tickets)
51. ~~order repetition~~ (done: repeat past orders into fresh checks)
52. ~~table turn time~~ (done: occupancy durations and per-table averages)
53. ~~staff performance~~ (done: per-operator checks, items and net sales)
54. ~~sold-out toggles~~ (done: 86'd items hidden from sale instantly)
55. ~~expiry tracking~~ (done: batch expiry at receiving, FEFO badges)
56. ~~prep-time targets~~ (done: per-item targets drive kitchen aging)
57. ~~channel price overrides~~ (done: takeaway/delivery prices per item)
58. ~~second-cheapest-free promos~~ (done: group discounts on the second-cheapest unit)
59. ~~prep performance analytics~~ (done: actual vs target minutes per station)
60. ~~stocktake sheets~~ (done: batch count with single-reference variances)
61. ~~delivery dispatch~~ (done: address capture, driver assignment, delivery tracking)
62. ~~menu engineering~~ (done: popularity-vs-margin quadrant analysis)
63. ~~expiry value at risk~~ (done: stock value expiring within 30 days)
64. ~~market basket analysis~~ (done: frequently paired items report)
65. ~~customer segments~~ (done: recency/frequency/spend segmentation)
66. ~~reservation no-shows~~ (done: no-show tracking with rate analytics)
67. ~~sales by hour~~ (done: 24-hour distribution heatmap with peak detection)
68. ~~waste reasons~~ (done: categorized waste with cost breakdown)
69. ~~preferred suppliers~~ (done: ingredient-supplier links, auto-drafted POs)
70. ~~shift X-reports~~ (done: interim mid-shift readings)
71. ~~delivery performance~~ (done: per-driver out-for-delivery analytics)
72. ~~staff time-clock~~ (done: clock in/out with hours reporting)
73. ~~weekday availability~~ (done: per-item weekday selling restrictions)
74. ~~cost trends~~ (done: ingredient purchase-price inflation tracking)
75. ~~cash variance trend~~ (done: over/under analysis across closed shifts)

## Next vertical slices

2. multi-terminal sync and hardware integration
3. automated online-order adapters behind the review queue
4. optional encrypted backup/sync without making network access mandatory
5. hardware integration (receipt printers, cash drawers, kitchen buzzers)
76. ~~order audit timeline~~ (done: per-order chronological audit view — opened, items, payments, kitchen, delivery and closure events with amounts)
77. ~~item velocity~~ (done: week-over-week unit movement report with trend percentages)
78. ~~tauri shell hardening~~ (done: native customer-display window command — always-on-top second-screen window with focus-recall, enabled via `withGlobalTauri`; settings shortcut with browser-tab fallback)
79. ~~modifier analytics~~ (done: modifier upsell report — picks, units and upsell revenue per modifier across completed orders)
80. ~~reservation patterns~~ (done: booking-hour heat bars with covers, average party size, party-size distribution)
81. ~~station load report~~ (done: per-station production volume with peak production hour)
82. ~~line transfer between checks~~ (done: split mode targets any same-channel active check — moves lines onto an existing check or a new split, preserving production status)
83. ~~sku quick-entry~~ (done: exact-SKU + Enter in register search opens the item customizer — scan-gun friendly)
84. ~~kitchen ticket reprint~~ (done: per-ticket reprint action on kitchen display line cards reopening the printable production ticket)
85. ~~stock depletion forecast~~ (done: days-of-stock remaining per ingredient at trailing-14-day usage velocity)
86. ~~usage variance~~ (done: theoretical recipe consumption vs recorded usage — over/under-use control report)
87. ~~loss control audit~~ (done: per-operator void/refund/discount exposure table)
88. ~~tip pooling~~ (done: pooled tips distributed pro-rata to clocked hours over a 7-day window)
89. ~~inbox auto-accept~~ (done: one-click acceptance of online orders whose SKUs all resolve to sellable items)
90. ~~today digest~~ (done: morning briefing strip on the overview — sales, orders, ticket size, items, tips vs yesterday)
91. ~~prep list generator~~ (done: same-weekday average ingredient usage over trailing 4 weeks with on-hand shortfall flags)
92. ~~sales per labor hour~~ (done: staffing efficiency report joining time-clock hours with attributed net sales)
93. ~~rush tickets~~ (done: per-check rush toggle surfaced as red RUSH badges on kitchen line cards)
94. ~~vat summary~~ (done: per-rate taxable sales and VAT collected with exact order-level discount allocation)
95. ~~course firing~~ (done: course numbers 1–5 on lines, per-course fire buttons, course badges in register and kitchen)
96. ~~no-sale drawer audit~~ (done: reason-required no-sale cash events, counted in shift metrics and surfaced in Z-reports)
97. ~~loyalty tier multipliers~~ (done: regular 1.25×, vip 1.5× earn rates applied at accrual)
98. ~~ready-time estimates~~ (done: predicted ready clock-time on in-flight kitchen lines from prep targets)
99. ~~blind close~~ (done: optional hiding of expected cash until the shift is counted — profile setting, masking on dashboard and reports)
100. ~~covers tracking~~ (done: guest counts per check — inline editing, kitchen ticket printing, sales-per-cover analytics)
101. ~~printable day digest~~ (done: end-of-day print sheet — sales, payments, VAT, top items — in a print-stylesheet modal)
102. ~~order notes~~ (done: free-text check notes with validation, editable inline, printed on kitchen tickets)
103. ~~house accounts~~ (done: on-account payment method requiring a customer, tab settlement workflow, exposure report with aging)
104. ~~kitchen all-day counts~~ (done: aggregated open-production quantities per item per station above the kitchen board)
105. ~~delivery zones~~ (done: per-zone flat fees in settings, snapshotted onto delivery orders, itemized on receipts and in totals)
106. ~~refund reason capture~~ (done: mandatory categorized reasons on refunds with a refunds-by-reason loss-control breakdown)
107. ~~seating duration alerts~~ (done: color-coded occupancy times, long-seating warnings at 60/90 minutes with an overtime summary strip)
108. ~~gift cards~~ (done: stored-value issuance with generated codes, balance-debiting redemption as a payment method)
109. ~~discount approval threshold~~ (done: configurable đ threshold — discounts above it require a manager PIN at close)
110. ~~price change audit log~~ (done: menu price edits recorded with old/new prices and timestamps, surfaced in reports)
111. ~~shift handover notes~~ (done: closing-shift notes validated and persisted, surfaced in the shift report list)
112. ~~online rejection reasons~~ (done: categorized reasons on inbox rejection, persisted on the entry for audit)
113. ~~prep batch production~~ (done: production recipes converting raw ingredients into prepped stock with validated inputs and referenced movement sets)
114. ~~voids by reason~~ (done: cancelled-line exposure grouped by void reason in the loss-control reports)
115. ~~waitlist quote accuracy~~ (done: quoted-vs-actual wait statistics — overrun average and within-quote percentage)
116. ~~supplier price comparison~~ (done: latest purchase price per supplier for multi-supplier ingredients with spread badges)
117. ~~menu item cloning~~ (done: one-click duplication with copy naming and unique-sku validation)
118. ~~customer credit limits~~ (done: per-customer credit caps enforced when charging to house accounts, inline editing on customer cards)
119. ~~allergen tags~~ (done: validated lowercase allergen labels per item, editable in the menu table, badged in the item customizer)
120. ~~aggregator menu sync export~~ (done: downloadable JSON payload with categories, channel pricing, allergens and modifier groups)
121. ~~staff meals~~ (done: per-check staff meal flag with exposure reporting)
122. ~~punch correction~~ (done: time-clock entry editing with temporal validation — ordering, 18-hour span cap)
123. ~~revenue by area~~ (done: dining-area revenue distribution with per-area bars)
124. ~~refund manager approval~~ (done: refund submission routes through the manager-PIN gate, matching the void/override control)
125. ~~loyalty points adjustment~~ (done: manual point corrections with mandatory reasons and no-negative validation, inline form on customer cards)
126. ~~waste cost trend~~ (done: daily waste cost bucketing with ingredient-cost fallback, 14-day bar chart in Reports)
127. ~~customer merge~~ (done: merge duplicate records — combined points/visits/spend/favorites/notes, order reattachment, source removal)
128. ~~cash variance history~~ (done: per-shift over/short table for the last ten closed shifts with cumulative variance)
129. ~~ingredient price creep~~ (done: latest purchase cost vs prior average per ingredient with change-percent badges)
130. ~~even-split payment helper~~ (done: ÷2/÷3/÷4 quick buttons in the payment panel filling an equal share of the balance)
131. ~~loyalty liability report~~ (done: outstanding points, redemption-value exposure, per-tier breakdown and redemption history)
132. ~~prep time by item~~ (done: per-item sent-to-ready averages ranked slowest first with severity badges)
133. ~~inventory valuation~~ (done: total stock value at latest purchase cost with per-ingredient breakdown)
134. ~~staff shift scheduling~~ (done: planned-shift rota with validated dates/times, add/remove in the team section)
135. ~~promotion usage report~~ (done: per-promotion application counts and discount value given)
136. ~~reservation lead time~~ (done: booking timestamps captured at creation; average lead hours and same-day share analytics)
137. ~~schedule adherence~~ (done: planned vs clocked hours per staff over 14 days with variance badges; shift plans keyed to staff members)
138. ~~staff-linked shift plans~~ (done: schedule entries reference staff member IDs with a picker, enabling the adherence join)
139. ~~sales by weekday~~ (done: average net sales and order counts per weekday over the trailing 8 weeks with bar visualization)
140. ~~guest feedback~~ (done: 1-5 star ratings with comments on completed checks, captured from order history with distribution analytics)
141. ~~packaging fees~~ (done: validated per-check packaging fee for takeaway/delivery, folded into totals and itemized in the payment panel)
142. ~~kitchen allergen alerts~~ (done: item allergens surface as red badges on kitchen display line cards and uppercase warning lines on printed kitchen tickets)
143. ~~close-shift guardrails~~ (done: pre-close warnings for open checks, clocked-in staff and outstanding house-account balances)
144. ~~first-time vs repeat revenue~~ (done: revenue classification by earliest customer order with repeat-share percentage)
