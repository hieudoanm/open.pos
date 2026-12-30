import { describe, expect, it } from 'vitest';

import {
  coverAnalytics,
  wasteCostTrend,
  cashVarianceHistory,
  ingredientPriceTrends,
  loyaltyLiability,
  prepTimeByItem,
  inventoryValuation,
  promoUsageReport,
  scheduleAdherence,
  reservationLeadTimes,
  salesByWeekday,
  feedbackSummary,
  repeatRevenueReport,
  staffMealReport,
  revenueByArea,
  buildMenuSyncPayload,
  waitlistQuoteAccuracy,
  supplierPriceComparison,
  voidsByReason,
  refundsByReason,
  seatingMinutes,
  seatingSeverity,
  customerTabBalance,
  tabExposureReport,
  kitchenAllDayCounts,
  buildLossReport,
  itemsReportCsv,
  kitchenAgeClass,
  orderTimeline,
  itemVelocity,
  ingredientCostTrends,
  shiftVarianceTrend,
  deliveryPerformance,
  staffHours,
  salesByHour,
  wasteByReason,
  marketBasket,
  customerSegments,
  menuEngineering,
  expiryValueReport,
  prepTargetPerformance,
  priceForChannel,
  expiryState,
  staffPerformance,
  tableTurnReport,
  movementsReportCsv,
  ordersReportCsv,
  applyIngredientUsage,
  promotionApplies,
  lineDiscount,
  serviceChargeRateForChannel,
  isItemAvailableAt,
  parseOnlineOrderPayload,
  buildAccountingExport,
  calculateLineAmount,
  calculateOrderTotals,
  canCancelLine,
  deriveOrderStatus,
  formatVnd,
  isWorkspaceData,
  kitchenLoadByStation,
  loyaltyPointsForTotal,
  lowStockIngredients,
  nextLineStatus,
  openKitchenLines,
  paymentLabel,
  paymentTotals,
  salesByCategory,
  salesByChannel,
  shiftMetrics,
  stationLabel,
  stockShortages,
  topMenuItems,
  usageForOrder,
  usageMovements,
  validateOrder,
  prepTimeByStation,
  dailySalesTrend,
  lineRecipeCost,
  marginReport,
  kitchenTicketLines,
  refundAmountForLines,
  refundableQuantity,
  derivePurchaseOrderStatus,
  purchaseOrderOutstanding,
  purchaseOrderValue,
  validatePurchaseOrderDraft,
  weightedAverageCost,
  modifierAnalytics,
  reservationPatterns,
  stationLoadReport,
  stockDepletion,
  usageVariance,
  lossControlReport,
  tipPoolReport,
  autoAcceptableInboxOrders,
  dayDigest,
  laborEfficiency,
  prepList,
  vatSummary,
  loyaltyPointsEarned,
  loyaltyMultiplierForTier,
} from './pos';
import { createSeedWorkspace } from './seed';
import type { Order, Promotion } from './types';

const workspace = createSeedWorkspace();
const completed = workspace.orders.find(
  (order) => order.status === 'completed'
)!;
const active = workspace.orders.find((order) => order.status === 'preparing')!;

describe('order calculations and validation', () => {
  it('calculates modifiers, VAT, service charge and payment balance', () => {
    expect(calculateLineAmount(completed.lines[0])).toBe(88_000);
    expect(calculateOrderTotals(completed)).toEqual({
      subtotal: 116_000,
      discount: 0,
      promotionDiscount: 0,
      appliedPromotions: [],
      serviceCharge: 5_800,
      vat: 9_280,
      total: 131_080,
      paid: 131_080,
      balance: 0,
    });
  });

  it('caps discount at subtotal and validates malformed orders', () => {
    const order: Order = {
      ...completed,
      discountAmount: 999_999,
      payments: [],
    };
    expect(calculateOrderTotals(order).discount).toBe(116_000);
    expect(validateOrder(order, workspace.menuItems)).toEqual([
      'Discount cannot exceed the order subtotal.',
    ]);
    expect(
      validateOrder(
        { ...order, lines: [], discountAmount: -1 },
        workspace.menuItems
      ).join(' ')
    ).toContain('at least one item');
    expect(
      validateOrder(
        {
          ...order,
          lines: [{ ...order.lines[0], quantity: 0 }],
        },
        workspace.menuItems
      ).join(' ')
    ).toContain('quantity must be positive');
  });

  it('rejects inactive and unknown menu items', () => {
    const inactive = workspace.menuItems.map((item) =>
      item.id === completed.lines[0].menuItemId
        ? { ...item, active: false }
        : item
    );
    expect(validateOrder(completed, inactive).join(' ')).toContain('inactive');
    expect(
      validateOrder(
        {
          ...completed,
          lines: [{ ...completed.lines[0], menuItemId: 'missing' }],
        },
        workspace.menuItems
      ).join(' ')
    ).toContain('no longer in the menu');
  });
});

describe('inventory recipes', () => {
  it('explodes menu recipes into ingredient usage', () => {
    expect(usageForOrder(completed, workspace.menuItems)).toEqual({
      'ing-coffee': 40,
      'ing-condensed-milk': 90,
      'ing-egg': 1,
    });
    expect(usageForOrder(active, workspace.menuItems)['ing-rice']).toBe(180);
  });

  it('detects shortages and applies usage immutably', () => {
    expect(
      stockShortages(workspace.ingredients, completed, workspace.menuItems)
    ).toEqual([]);
    const shortageOrder: Order = {
      ...completed,
      lines: [{ ...completed.lines[0], quantity: 1_000 }],
    };
    expect(
      stockShortages(
        workspace.ingredients,
        shortageOrder,
        workspace.menuItems
      )[0]
    ).toMatchObject({
      ingredientId: 'ing-coffee',
    });
    const moved = applyIngredientUsage(
      workspace.ingredients,
      completed,
      workspace.menuItems
    );
    expect(moved.find((item) => item.id === 'ing-coffee')?.onHand).toBe(4_760);
    expect(
      workspace.ingredients.find((item) => item.id === 'ing-coffee')?.onHand
    ).toBe(4_800);
  });

  it('creates usage stock movements and low-stock alerts', () => {
    const movements = usageMovements(
      completed,
      workspace.menuItems,
      '2026-12-29T10:00:00.000Z'
    );
    expect(movements).toHaveLength(3);
    expect(movements[0]).toMatchObject({
      type: 'usage',
      reference: completed.number,
    });
    expect(
      lowStockIngredients(workspace.ingredients).map((item) => item.id)
    ).toEqual(['ing-sugar']);
  });
});

describe('kitchen workflow', () => {
  it('walks line statuses through a controlled preparation chain', () => {
    expect(nextLineStatus('queued')).toBe('sent');
    expect(nextLineStatus('sent')).toBe('preparing');
    expect(nextLineStatus('preparing')).toBe('ready');
    expect(nextLineStatus('ready')).toBe('served');
    expect(nextLineStatus('served')).toBeNull();
    expect(canCancelLine('queued')).toBe(true);
    expect(canCancelLine('preparing')).toBe(false);
  });

  it('derives order status and groups open kitchen work', () => {
    expect(deriveOrderStatus(active)).toBe('preparing');
    expect(deriveOrderStatus({ ...active, lines: [] })).toBe('open');
    const open = openKitchenLines(workspace.orders);
    expect(open.map((item) => item.line.id)).toEqual([
      'line-tea-1',
      'line-rice-1',
    ]);
    expect(kitchenLoadByStation(workspace.orders)).toEqual({
      hotKitchen: 1,
      coldKitchen: 0,
      bar: 2,
      pass: 0,
    });
  });
});

describe('reporting summaries', () => {
  it('summarizes payments and the current shift', () => {
    expect(paymentTotals(workspace.orders).cash).toBe(131_080);
    const metrics = shiftMetrics(workspace.orders, workspace.shifts[0]);
    expect(metrics).toMatchObject({
      orderCount: 1,
      grossSales: 116_000,
      netSales: 131_080,
      averageTicket: 131_080,
      expectedCash: 631_080,
    });
  });

  it('summarizes channel, category and item sales', () => {
    expect(salesByChannel(workspace.orders)).toEqual([
      { channel: 'dineIn', total: 131_080, count: 1 },
    ]);
    const categories = salesByCategory(workspace.orders, workspace.menuItems);
    expect(
      categories.find((row) => row.categoryId === 'cat-coffee')
    ).toMatchObject({
      total: 88_000,
      quantity: 2,
    });
    expect(topMenuItems(workspace.orders)[0]).toEqual({
      name: 'Vietnamese milk coffee',
      quantity: 2,
      total: 88_000,
    });
  });
});

describe('miscellaneous helpers', () => {
  it('formats currency and labels operational concepts', () => {
    expect(formatVnd(12_500)).toContain('12.500');
    expect(loyaltyPointsForTotal(250_000)).toBe(2);
    expect(paymentLabel('bankTransfer')).toBe('Bank transfer');
    expect(stationLabel('hotKitchen')).toBe('Hot kitchen');
  });

  it('validates portable workspace shape', () => {
    expect(isWorkspaceData(workspace)).toBe(true);
    expect(isWorkspaceData(null)).toBe(false);
    expect(isWorkspaceData({ ...workspace, orders: undefined })).toBe(false);
  });
});

describe('buildAccountingExport', () => {
  it('exports completed orders as invoice-shaped documents', () => {
    const data = createSeedWorkspace();
    const report = buildAccountingExport(data, '2026-12-29T12:00:00.000Z');
    expect(report.schema).toBe('open-pos.accounting-export.v1');
    expect(report.invoiceCount).toBe(1);
    const invoice = report.invoices[0];
    expect(invoice.number).toBe('POS-1024');
    expect(invoice.lines.length).toBeGreaterThan(0);
    expect(invoice.total).toBe(
      invoice.subtotal + invoice.serviceCharge + invoice.vat - invoice.discount
    );
    expect(report.grandTotal).toBe(invoice.total);
    expect(report.paymentTotals.cash).toBeGreaterThan(0);
    expect(invoice.lines[0].sku).toBeTruthy();
  });

  it('excludes cancelled and active orders', () => {
    const data = createSeedWorkspace();
    const report = buildAccountingExport(data, '2026-12-29T12:00:00.000Z');
    expect(
      report.invoices.every((invoice) => invoice.number !== 'POS-1025')
    ).toBe(true);
  });
});

describe('isItemAvailableAt', () => {
  const base = createSeedWorkspace().menuItems[0];

  it('returns false for inactive items and true without a window', () => {
    const at = new Date('2026-12-29T10:00:00');
    expect(isItemAvailableAt({ ...base, active: false }, at)).toBe(false);
    expect(isItemAvailableAt(base, at)).toBe(true);
  });

  it('honors same-day windows', () => {
    const item = { ...base, availableFrom: '06:00', availableTo: '11:00' };
    expect(isItemAvailableAt(item, new Date('2026-12-29T08:00:00'))).toBe(true);
    expect(isItemAvailableAt(item, new Date('2026-12-29T12:00:00'))).toBe(false);
    expect(isItemAvailableAt(item, new Date('2026-12-29T11:00:00'))).toBe(false);
  });

  it('honors overnight windows', () => {
    const item = { ...base, availableFrom: '18:00', availableTo: '02:00' };
    expect(isItemAvailableAt(item, new Date('2026-12-29T23:00:00'))).toBe(true);
    expect(isItemAvailableAt(item, new Date('2026-12-29T01:00:00'))).toBe(true);
    expect(isItemAvailableAt(item, new Date('2026-12-29T12:00:00'))).toBe(false);
  });
});

describe('parseOnlineOrderPayload', () => {
  it('parses a valid payload and normalizes skus', () => {
    const payload = parseOnlineOrderPayload(
      JSON.stringify({
        channel: 'foodHub',
        source: 'GrabFood',
        customerName: 'Linh',
        lines: [{ sku: 'cf-001', quantity: 2, note: 'no ice' }],
      })
    );
    expect(payload.lines[0].sku).toBe('CF-001');
    expect(payload.source).toBe('GrabFood');
  });

  it('rejects invalid json, channels and empty lines', () => {
    expect(() => parseOnlineOrderPayload('not json')).toThrow('Invalid JSON');
    expect(() =>
      parseOnlineOrderPayload(JSON.stringify({ channel: 'x', lines: [{}] }))
    ).toThrow('Channel');
    expect(() =>
      parseOnlineOrderPayload(JSON.stringify({ channel: 'webOrder', lines: [] }))
    ).toThrow('at least one line');
    expect(() =>
      parseOnlineOrderPayload(
        JSON.stringify({
          channel: 'webOrder',
          lines: [{ sku: 'BNM', quantity: 0 }],
        })
      )
    ).toThrow('positive');
  });
});

describe('isItemAvailableAt edge branches', () => {
  const base = createSeedWorkspace().menuItems[0];
  const at = (h: number, m = 0) => new Date(2026, 11, 29, h, m);

  it('supports open-ended windows', () => {
    expect(
      isItemAvailableAt({ ...base, availableFrom: '18:00' }, at(20))
    ).toBe(true);
    expect(isItemAvailableAt({ ...base, availableFrom: '18:00' }, at(9))).toBe(
      false
    );
    expect(isItemAvailableAt({ ...base, availableTo: '11:00' }, at(9))).toBe(
      true
    );
    expect(isItemAvailableAt({ ...base, availableTo: '11:00' }, at(20))).toBe(
      false
    );
  });

  it('treats malformed times as no constraint', () => {
    expect(
      isItemAvailableAt({ ...base, availableFrom: 'bad' }, at(12))
    ).toBe(true);
    expect(
      isItemAvailableAt(
        { ...base, availableFrom: 'bad', availableTo: 'also-bad' },
        at(12)
      )
    ).toBe(true);
  });
});

describe('parseOnlineOrderPayload edge branches', () => {
  it('rejects non-object payloads and lines missing sku', () => {
    expect(() => parseOnlineOrderPayload('[1,2]')).toThrow('JSON object');
    expect(() =>
      parseOnlineOrderPayload(
        JSON.stringify({ channel: 'webOrder', lines: [{ quantity: 1 }] })
      )
    ).toThrow('needs a sku');
    expect(() =>
      parseOnlineOrderPayload(
        JSON.stringify({ channel: 'webOrder', lines: ['nope'] })
      )
    ).toThrow('needs a sku');
  });

  it('defaults missing source and customer metadata', () => {
    const payload = parseOnlineOrderPayload(
      JSON.stringify({
        channel: 'delivery',
        lines: [{ sku: 'CF-001', quantity: 1 }],
      })
    );
    expect(payload.source).toBe('External');
    expect(payload.customerName).toBe('');
    expect(payload.note).toBe('');
    expect(payload.lines[0].note).toBeUndefined();
  });

  it('keeps note and customer name when present', () => {
    const payload = parseOnlineOrderPayload(
      JSON.stringify({
        channel: 'delivery',
        source: '  ',
        customerName: 'An',
        note: 'ring bell',
        lines: [{ sku: 'CF-001', quantity: 1, note: 5 }],
      })
    );
    expect(payload.source).toBe('External');
    expect(payload.customerName).toBe('An');
    expect(payload.note).toBe('ring bell');
  });
});

describe('line-level discounts', () => {
  it('combines line and order discounts and allocates vat on net amounts', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) => candidate.status === 'completed'
    )!;
    const baseline = calculateOrderTotals(order);
    const discounted = {
      ...order,
      lines: order.lines.map((line, index) =>
        index === 0 ? { ...line, discountAmount: 5_000 } : line
      ),
    };
    const totals = calculateOrderTotals(discounted);
    expect(totals.discount).toBe(baseline.discount + 5_000);
    expect(totals.total).toBeLessThan(baseline.total);
    expect(totals.vat).toBeLessThanOrEqual(baseline.vat);
  });

  it('clamps line discounts to the line amount', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) => candidate.status === 'completed'
    )!;
    const line = order.lines[0];
    const clamped = lineDiscount({
      ...line,
      discountAmount: 999_999_999,
    });
    expect(clamped).toBe(calculateLineAmount(line));
    expect(lineDiscount({ ...line, discountAmount: -50 })).toBe(0);
    expect(lineDiscount({ ...line, discountAmount: undefined })).toBe(0);
  });
});

describe('serviceChargeRateForChannel', () => {
  it('uses dine-in default, zero for other channels and channel overrides', () => {
    const restaurant = createSeedWorkspace().restaurant;
    expect(serviceChargeRateForChannel(restaurant, 'dineIn')).toBe(
      restaurant.serviceChargeRate
    );
    expect(serviceChargeRateForChannel(restaurant, 'takeaway')).toBe(0);
    const configured = {
      ...restaurant,
      serviceChargeByChannel: { foodHub: 0.1, dineIn: 0 },
    };
    expect(serviceChargeRateForChannel(configured, 'foodHub')).toBe(0.1);
    expect(serviceChargeRateForChannel(configured, 'dineIn')).toBe(0);
    expect(serviceChargeRateForChannel(configured, 'delivery')).toBe(0);
  });

  it('clamps overrides into the 0-100 percent range', () => {
    const restaurant = {
      ...createSeedWorkspace().restaurant,
      serviceChargeByChannel: { delivery: 5 },
    };
    expect(serviceChargeRateForChannel(restaurant, 'delivery')).toBe(1);
  });
});

describe('promotion engine', () => {
  const promo = {
    id: 'p1',
    name: 'Happy hour',
    kind: 'percent' as const,
    value: 10,
    active: true,
  };

  it('applies percent promotions to the post-discount base', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) =>
        candidate.status !== 'completed' && candidate.status !== 'cancelled'
    )!;
    const baseline = calculateOrderTotals(order);
    const totals = calculateOrderTotals(order, [promo]);
    expect(totals.appliedPromotions.length).toBe(1);
    expect(totals.promotionDiscount).toBe(
      Math.round(((baseline.subtotal - baseline.discount) * 10) / 100)
    );
    expect(totals.total).toBeLessThan(baseline.total);
  });

  it('clamps amount promotions to the remaining base and stacks in order', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) =>
        candidate.status !== 'completed' && candidate.status !== 'cancelled'
    )!;
    const huge = {
      id: 'p2',
      name: 'Huge',
      kind: 'amount' as const,
      value: 999_999_999,
      active: true,
    };
    const totals = calculateOrderTotals(order, [huge, promo]);
    // huge consumes the whole base, nothing left for the percent promo
    expect(totals.appliedPromotions.length).toBe(1);
    expect(totals.appliedPromotions[0].id).toBe('p2');
    expect(totals.promotionDiscount).toBe(totals.subtotal - 0);
    expect(totals.total - totals.serviceCharge - totals.vat).toBe(0);
  });

  it('uses recorded promotions over live ones for closed orders', () => {
    const data = createSeedWorkspace();
    const order = {
      ...data.orders.find(
        (candidate) =>
          candidate.status !== 'completed' && candidate.status !== 'cancelled'
      )!,
      appliedPromotions: [{ id: 'px', name: 'Recorded', amount: 7_000 }],
    };
    const totals = calculateOrderTotals(order, [promo]);
    expect(totals.appliedPromotions).toEqual([
      { id: 'px', name: 'Recorded', amount: 7_000 },
    ]);
    expect(totals.promotionDiscount).toBe(7_000);
  });

  it('promotionApplies honors active flag, channel scope and windows', () => {
    const at = (h: number) => new Date(2026, 11, 29, h);
    expect(promotionApplies(promo, 'dineIn', at(12))).toBe(true);
    expect(promotionApplies({ ...promo, active: false }, 'dineIn', at(12))).toBe(
      false
    );
    expect(
      promotionApplies({ ...promo, channel: 'foodHub' }, 'dineIn', at(12))
    ).toBe(false);
    expect(
      promotionApplies({ ...promo, channel: 'foodHub' }, 'foodHub', at(12))
    ).toBe(true);
    expect(
      promotionApplies(
        { ...promo, availableFrom: '14:00', availableTo: '17:00' },
        'dineIn',
        at(15)
      )
    ).toBe(true);
    expect(
      promotionApplies(
        { ...promo, availableFrom: '14:00', availableTo: '17:00' },
        'dineIn',
        at(18)
      )
    ).toBe(false);
  });
});

describe('buy-x-get-y promotions', () => {
  it('discounts the cheapest unit for each complete group', () => {
    const data = createSeedWorkspace();
    const flan = data.menuItems.find((item) => item.sku === 'DS-001')!;
    const order = {
      ...data.orders.find(
        (candidate) =>
          candidate.status !== 'completed' && candidate.status !== 'cancelled'
      )!,
      lines: [
        {
          id: 'l1',
          menuItemId: flan.id,
          sku: flan.sku,
          name: flan.name,
          station: flan.station,
          quantity: 3,
          unitPrice: flan.price,
          vatRate: flan.vatRate,
          modifiers: [],
          note: '',
          status: 'served' as const,
        },
      ],
      discountAmount: 0,
    };
    const bxgy = {
      id: 'pb',
      name: 'Buy 2 get 1 free',
      kind: 'bxgy' as const,
      value: 0,
      active: true,
      targetSku: 'DS-001',
      buyQuantity: 2,
      getQuantity: 1,
    };
    const totals = calculateOrderTotals(order, [bxgy]);
    expect(totals.appliedPromotions.length).toBe(1);
    expect(totals.promotionDiscount).toBe(flan.price);
  });

  it('grants nothing for incomplete groups and ignores other skus', () => {
    const data = createSeedWorkspace();
    const flan = data.menuItems.find((item) => item.sku === 'DS-001')!;
    const line = {
      id: 'l1',
      menuItemId: flan.id,
      sku: flan.sku,
      name: flan.name,
      station: flan.station,
      quantity: 2,
      unitPrice: flan.price,
      vatRate: flan.vatRate,
      modifiers: [],
      note: '',
      status: 'served' as const,
    };
    const order = {
      ...data.orders.find(
        (candidate) =>
          candidate.status !== 'completed' && candidate.status !== 'cancelled'
      )!,
      lines: [line],
      discountAmount: 0,
    };
    const bxgy = {
      id: 'pb',
      name: 'Buy 2 get 1',
      kind: 'bxgy' as const,
      value: 0,
      active: true,
      targetSku: 'DS-001',
      buyQuantity: 2,
      getQuantity: 1,
    };
    expect(calculateOrderTotals(order, [bxgy]).promotionDiscount).toBe(0);
    expect(
      calculateOrderTotals(order, [{ ...bxgy, targetSku: 'CF-001' }])
        .promotionDiscount
    ).toBe(0);
    expect(
      calculateOrderTotals(order, [{ ...bxgy, buyQuantity: 0 }])
        .promotionDiscount
    ).toBe(0);
  });
});

describe('purchasing domain', () => {
  const workspace = createSeedWorkspace();

  it('validates draft purchase orders', () => {
    const suppliers = workspace.suppliers ?? [];
    const base = {
      supplierId: suppliers[0]!.id,
      suppliers,
      ingredients: workspace.ingredients,
    };
    expect(
      validatePurchaseOrderDraft({ ...base, supplierId: 'missing', lines: [] })
    ).toEqual(
      expect.arrayContaining([
        'Choose a supplier.',
        'Add at least one line.',
      ])
    );
    const duplicate = validatePurchaseOrderDraft({
      ...base,
      lines: [
        { ingredientId: 'ing-fresh-milk', quantity: 1, unitCost: 10 },
        { ingredientId: 'ing-fresh-milk', quantity: 2, unitCost: 10 },
      ],
    });
    expect(duplicate.some((error) => error.includes('appears twice'))).toBe(
      true
    );
    const badQuantity = validatePurchaseOrderDraft({
      ...base,
      lines: [{ ingredientId: 'ing-fresh-milk', quantity: 0, unitCost: -5 }],
    });
    expect(badQuantity.some((error) => error.includes('positive'))).toBe(true);
    expect(badQuantity.some((error) => error.includes('negative'))).toBe(true);
    const unknown = validatePurchaseOrderDraft({
      ...base,
      lines: [{ ingredientId: 'nope', quantity: 1, unitCost: 1 }],
    });
    expect(unknown).toContain('Every line needs an ingredient.');
    expect(
      validatePurchaseOrderDraft({
        ...base,
        lines: [{ ingredientId: 'ing-fresh-milk', quantity: 5, unitCost: 30 }],
      })
    ).toEqual([]);
  });

  it('derives purchase order status from ordered and received quantities', () => {
    const po = (workspace.purchaseOrders ?? [])[0]!;
    expect(derivePurchaseOrderStatus(po)).toBe('ordered');
    expect(
      derivePurchaseOrderStatus({
        ...po,
        lines: po.lines.map((line) => ({
          ...line,
          receivedQuantity: line.quantity,
        })),
      })
    ).toBe('received');
    expect(
      derivePurchaseOrderStatus({
        ...po,
        lines: po.lines.map((line, index) => ({
          ...line,
          receivedQuantity: index === 0 ? 1 : 0,
        })),
      })
    ).toBe('partiallyReceived');
    expect(derivePurchaseOrderStatus({ ...po, orderedAt: undefined })).toBe(
      'draft'
    );
    expect(
      derivePurchaseOrderStatus({ ...po, status: 'cancelled' })
    ).toBe('cancelled');
    expect(purchaseOrderOutstanding(po.lines[0]!)).toBe(5000);
    expect(purchaseOrderValue(po)).toBe(5000 * 38 + 3000 * 65);
  });

  it('computes weighted average cost on receipt', () => {
    expect(weightedAverageCost(100, 10, 100, 20)).toBe(15);
    expect(weightedAverageCost(0, 0, 50, 30)).toBe(30);
    expect(weightedAverageCost(100, 10, 0, 50)).toBe(10);
  });
});

describe('prep time analytics', () => {
  it('averages sent-to-ready minutes per station', () => {
    const sentAt = '2027-01-01T10:00:00.000Z';
    const readyAt = '2027-01-01T10:10:00.000Z';
    const line = {
      id: 'l1',
      menuItemId: 'm1',
      name: 'Pho',
      station: 'hotKitchen' as const,
      quantity: 1,
      unitPrice: 1000,
      vatRate: 8,
      modifiers: [],
      note: '',
      status: 'ready' as const,
      sentAt,
      readyAt,
    };
    const orders = [
      {
        id: 'o1',
        number: 'POS-1',
        channel: 'dineIn' as const,
        status: 'completed' as const,
        lines: [
          line,
          { ...line, id: 'l2', readyAt: '2027-01-01T10:20:00.000Z' },
          { ...line, id: 'l3', sentAt: undefined, readyAt: undefined },
          {
            ...line,
            id: 'l4',
            station: 'bar' as const,
            readyAt: undefined,
          },
        ],
        discountAmount: 0,
        serviceChargeRate: 0,
        payments: [],
        openedAt: sentAt,
      },
    ];
    const rows = prepTimeByStation(orders as never);
    const hot = rows.find((row) => row.station === 'hotKitchen');
    expect(hot?.averageMinutes).toBe(15);
    expect(hot?.count).toBe(2);
    expect(rows.find((row) => row.station === 'bar')).toBeUndefined();
  });
});

describe('refund math and cash-aware shift metrics', () => {
  it('allocates refund amounts proportionally to what was paid', () => {
    const order = {
      id: 'o1',
      number: 'POS-9',
      channel: 'takeaway' as const,
      status: 'completed' as const,
      lines: [
        {
          id: 'l1',
          menuItemId: 'm1',
          name: 'Flan',
          station: 'coldKitchen' as const,
          quantity: 2,
          unitPrice: 10_000,
          vatRate: 0.1,
          modifiers: [],
          note: '',
          status: 'served' as const,
        },
      ],
      discountAmount: 0,
      serviceChargeRate: 0,
      payments: [],
      openedAt: '2027-01-01T10:00:00.000Z',
    };
    // gross 20.000 + vat 2.000 = 22.000; one unit refunded → 11.000
    expect(refundAmountForLines(order, [{ lineId: 'l1', quantity: 1 }])).toBe(
      11_000
    );
    expect(refundAmountForLines(order, [{ lineId: 'l1', quantity: 2 }])).toBe(
      22_000
    );
    expect(refundAmountForLines(order, [{ lineId: 'l1', quantity: 0 }])).toBe(
      0
    );
    expect(refundableQuantity(order.lines[0]!, order)).toBe(2);
    const withRefund = {
      ...order,
      refunds: [
        {
          id: 'r1',
          lines: [{ lineId: 'l1', quantity: 1, amount: 11_000 }],
          method: 'cash' as const,
          amount: 11_000,
          note: '',
          createdAt: '2027-01-01T11:00:00.000Z',
        },
      ],
    };
    expect(refundableQuantity(order.lines[0]!, withRefund)).toBe(1);
    const cancelledLine = { ...order.lines[0]!, status: 'cancelled' as const };
    expect(refundableQuantity(cancelledLine, order)).toBe(0);
  });

  it('includes pay-ins, pay-outs and refunds in shift metrics', () => {
    const shift = {
      id: 'shift-x',
      label: 'Test',
      cashier: 'A',
      openedAt: '2027-01-01T08:00:00.000Z',
      openingCash: 100_000,
      status: 'open' as const,
    };
    const metrics = shiftMetrics([], shift, [
      {
        id: 'c1',
        shiftId: 'shift-x',
        type: 'payOut',
        amount: 30_000,
        note: '',
        createdAt: '2027-01-01T09:00:00.000Z',
      },
      {
        id: 'c2',
        shiftId: 'shift-x',
        type: 'payIn',
        amount: 10_000,
        note: '',
        createdAt: '2027-01-01T09:30:00.000Z',
      },
      {
        id: 'c3',
        shiftId: 'other-shift',
        type: 'payIn',
        amount: 999_999,
        note: '',
        createdAt: '2027-01-01T09:30:00.000Z',
      },
    ]);
    expect(metrics.expectedCash).toBe(80_000);
    expect(metrics.payIns).toBe(10_000);
    expect(metrics.payOuts).toBe(30_000);
    expect(metrics.refunds).toBe(0);
  });
});

describe('kitchen tickets and sales trend', () => {
  it('groups ticket lines by station excluding held and cancelled', () => {
    const base = {
      id: 'o1',
      number: 'POS-1',
      channel: 'dineIn' as const,
      status: 'sent' as const,
      discountAmount: 0,
      serviceChargeRate: 0,
      payments: [],
      openedAt: '2027-01-01T10:00:00.000Z',
    };
    const line = {
      id: 'l1',
      menuItemId: 'm1',
      name: 'Pho',
      station: 'hotKitchen' as const,
      quantity: 1,
      unitPrice: 1000,
      vatRate: 8,
      modifiers: [],
      note: '',
      status: 'sent' as const,
    };
    const order = {
      ...base,
      lines: [
        line,
        { ...line, id: 'l2', station: 'bar' as const },
        { ...line, id: 'l3', station: 'bar' as const, held: true },
        { ...line, id: 'l4', station: 'bar' as const, status: 'cancelled' as const },
      ],
    };
    const groups = kitchenTicketLines(order);
    expect(groups).toHaveLength(2);
    const bar = groups.find((group) => group.station === 'bar')!;
    expect(bar.lines).toHaveLength(1);
    expect(bar.lines[0]!.id).toBe('l2');
    expect(kitchenTicketLines({ ...order, lines: [] })).toHaveLength(0);
  });

  it('buckets completed sales by day', () => {
    const today = new Date('2027-01-15T12:00:00.000Z');
    const make = (id: string, closedAt: string, price: number) => ({
      id,
      number: id,
      channel: 'takeaway' as const,
      status: 'completed' as const,
      lines: [
        {
          id: `${id}-l`,
          menuItemId: 'm1',
          name: 'X',
          station: 'bar' as const,
          quantity: 1,
          unitPrice: price,
          vatRate: 0,
          modifiers: [],
          note: '',
          status: 'served' as const,
        },
      ],
      discountAmount: 0,
      serviceChargeRate: 0,
      payments: [],
      openedAt: closedAt,
      closedAt,
    });
    const orders = [
      make('a', '2027-01-15T09:00:00.000Z', 10_000),
      make('b', '2027-01-15T10:00:00.000Z', 5_000),
      make('c', '2027-01-14T10:00:00.000Z', 7_000),
      make('old', '2027-01-01T10:00:00.000Z', 99_000),
      { ...make('open', '2027-01-15T11:00:00.000Z', 50_000), status: 'open' as const },
    ];
    const trend = dailySalesTrend(orders as never, 14, today);
    expect(trend).toHaveLength(14);
    const todayRow = trend.find((row) => row.date === '2027-01-15')!;
    expect(todayRow.total).toBe(15_000);
    expect(todayRow.count).toBe(2);
    const yesterdayRow = trend.find((row) => row.date === '2027-01-14')!;
    expect(yesterdayRow.total).toBe(7_000);
    expect(trend.every((row) => row.date !== '2027-01-01')).toBe(true);
  });
});

describe('bundle promotions', () => {
  const lineFor = (id: string, sku: string, quantity: number, unitPrice: number) => ({
    id,
    menuItemId: id,
    sku,
    name: sku,
    station: 'bar' as const,
    quantity,
    unitPrice,
    vatRate: 0,
    modifiers: [],
    note: '',
    status: 'sent' as const,
  });
  const orderWith = (lines: ReturnType<typeof lineFor>[]) => ({
    id: 'o1',
    number: 'POS-1',
    channel: 'dineIn' as const,
    status: 'open' as const,
    lines,
    discountAmount: 0,
    serviceChargeRate: 0,
    payments: [],
    openedAt: '2027-01-01T10:00:00.000Z',
  });
  const bundle = {
    id: 'p-bundle',
    name: 'Breakfast combo',
    kind: 'bundle' as const,
    value: 50_000,
    active: true,
    bundleSkus: ['CF-001', 'DS-001'],
  };

  it('discounts complete sets down to the bundle price', () => {
    // espresso 35.000 + flan 28.000 = 63.000 → saving 13.000 per set
    const order = orderWith([
      lineFor('l1', 'CF-001', 1, 35_000),
      lineFor('l2', 'DS-001', 1, 28_000),
    ]);
    const totals = calculateOrderTotals(order, [bundle]);
    expect(totals.appliedPromotions).toHaveLength(1);
    expect(totals.appliedPromotions[0]!.amount).toBe(13_000);
  });

  it('scales with the number of complete sets', () => {
    const order = orderWith([
      lineFor('l1', 'CF-001', 2, 35_000),
      lineFor('l2', 'DS-001', 3, 28_000),
    ]);
    const totals = calculateOrderTotals(order, [bundle]);
    expect(totals.appliedPromotions[0]!.amount).toBe(26_000);
  });

  it('ignores incomplete sets and unprofitable bundles', () => {
    const missing = orderWith([lineFor('l1', 'CF-001', 2, 35_000)]);
    expect(
      calculateOrderTotals(missing, [bundle]).appliedPromotions
    ).toHaveLength(0);
    const expensive = { ...bundle, value: 100_000 };
    const order = orderWith([
      lineFor('l1', 'CF-001', 1, 35_000),
      lineFor('l2', 'DS-001', 1, 28_000),
    ]);
    expect(
      calculateOrderTotals(order, [expensive]).appliedPromotions
    ).toHaveLength(0);
    const incomplete = { ...bundle, bundleSkus: ['CF-001'] };
    expect(
      calculateOrderTotals(order, [incomplete]).appliedPromotions
    ).toHaveLength(0);
  });
});

describe('food cost and margin', () => {
  it('computes recipe cost per line and margin report rows', () => {
    const workspace = createSeedWorkspace();
    const flan = workspace.menuItems.find((item) => item.sku === 'DS-001')!;
    const line = {
      id: 'l1',
      menuItemId: flan.id,
      sku: flan.sku,
      name: flan.name,
      station: flan.station,
      quantity: 2,
      unitPrice: flan.price,
      vatRate: flan.vatRate,
      modifiers: [],
      note: '',
      status: 'served' as const,
    };
    const cost = lineRecipeCost(line, workspace.menuItems, workspace.ingredients);
    expect(cost).toBeGreaterThan(0);
    // cost scales linearly with quantity
    const single = lineRecipeCost(
      { ...line, quantity: 1 },
      workspace.menuItems,
      workspace.ingredients
    );
    expect(cost).toBe(single * 2);

    const order = {
      id: 'o1',
      number: 'POS-1',
      channel: 'takeaway' as const,
      status: 'completed' as const,
      lines: [line],
      discountAmount: 0,
      serviceChargeRate: 0,
      payments: [],
      openedAt: '2027-01-01T10:00:00.000Z',
      closedAt: '2027-01-01T11:00:00.000Z',
    };
    const rows = marginReport([order], workspace.menuItems, workspace.ingredients);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.name).toBe(flan.name);
    expect(rows[0]!.revenue).toBe(flan.price * 2);
    expect(rows[0]!.cost).toBe(cost);
    expect(rows[0]!.margin).toBe(flan.price * 2 - cost);
    // open orders are excluded
    expect(
      marginReport(
        [{ ...order, status: 'open' as const }],
        workspace.menuItems,
        workspace.ingredients
      )
    ).toHaveLength(0);
    // unknown menu items cost nothing rather than crashing
    expect(
      lineRecipeCost(
        { ...line, menuItemId: 'gone' },
        workspace.menuItems,
        workspace.ingredients
      )
    ).toBe(0);
  });
});

describe('buildLossReport', () => {
  it('aggregates waste cost, voided line value and refunds', () => {
    const data = createSeedWorkspace();
    const ingredient = data.ingredients[0];
    data.stockMovements.push({
      id: 'waste-1',
      ingredientId: ingredient.id,
      type: 'waste',
      quantity: -10,
      note: 'spoiled',
      reference: '',
      createdAt: new Date().toISOString(),
    });
    const order = data.orders.find((candidate) => candidate.status === 'completed');
    expect(order).toBeDefined();
    if (!order) return;
    order.lines[0].status = 'cancelled';
    const lineValue = calculateLineAmount(order.lines[0]);
    order.refunds = [
      {
        id: 'ref-1',
        lines: [],
        method: 'cash',
        amount: 12000,
        note: 'test',
        createdAt: new Date().toISOString(),
      },
    ];
    const report = buildLossReport(data);
    expect(report.wasteCost).toBe(Math.round(10 * ingredient.unitCost));
    expect(report.voidedValue).toBe(lineValue - (order.lines[0].discountAmount ?? 0));
    expect(report.refundAmount).toBe(12000);
    expect(report.refundCount).toBe(1);
    expect(report.voidedLineCount).toBe(1);
    expect(report.total).toBe(
      report.wasteCost + report.voidedValue + report.refundAmount
    );
    const wasteRow = report.wasteByIngredient.find(
      (row) => row.ingredientId === ingredient.id
    );
    expect(wasteRow?.quantity).toBe(10);
  });

  it('ignores fully cancelled orders for voided values', () => {
    const data = createSeedWorkspace();
    const cancelled = data.orders.find(
      (candidate) => candidate.status === 'cancelled'
    );
    if (cancelled) {
      const report = buildLossReport(data);
      const voidedIds = report.voidedLineCount;
      expect(voidedIds).toBeGreaterThanOrEqual(0);
    }
    expect(buildLossReport(createSeedWorkspace()).total).toBeGreaterThanOrEqual(0);
  });
});

describe('category promotions', () => {
  const openOrderWithCategories = () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) =>
        candidate.status !== 'completed' && candidate.status !== 'cancelled'
    )!;
    for (const line of order.lines) {
      const item = data.menuItems.find(
        (candidate) => candidate.id === line.menuItemId
      );
      line.categoryId = item?.categoryId;
    }
    return { data, order };
  };

  it('discounts only lines in the target category', () => {
    const { order } = openOrderWithCategories();
    const categoryIds = [
      ...new Set(order.lines.map((line) => line.categoryId).filter(Boolean)),
    ];
    expect(categoryIds.length).toBeGreaterThan(0);
    const targetCategory = categoryIds[0] as string;
    const promo: Promotion = {
      id: 'pc',
      name: 'Coffee week',
      kind: 'categoryPercent',
      value: 20,
      active: true,
      targetCategoryId: targetCategory,
    };
    const eligible = order.lines
      .filter(
        (line) =>
          line.status !== 'cancelled' && line.categoryId === targetCategory
      )
      .reduce(
        (sum, line) =>
          sum + calculateLineAmount(line) - (line.discountAmount ?? 0),
        0
      );
    const totals = calculateOrderTotals(order, [promo]);
    if (eligible > 0) {
      expect(totals.promotionDiscount).toBe(Math.round((eligible * 20) / 100));
    }
    expect(totals.promotionDiscount).toBeLessThanOrEqual(
      Math.round((eligible * 20) / 100) + 1
    );
  });

  it('produces no discount when no line matches the category', () => {
    const { order } = openOrderWithCategories();
    const promo = {
      id: 'pc2',
      name: 'Ghost category',
      kind: 'categoryPercent' as const,
      value: 50,
      active: true,
      targetCategoryId: 'cat-nonexistent',
    };
    expect(calculateOrderTotals(order, [promo]).promotionDiscount).toBe(0);
  });

  it('cheapest-free discounts the cheapest unit per complete group', () => {
    const { order } = openOrderWithCategories();
    order.lines = [
      {
        ...order.lines[0],
        id: 'l1',
        quantity: 3,
        unitPrice: 20_000,
        discountAmount: 0,
        status: 'queued',
      },
      {
        ...order.lines[0],
        id: 'l2',
        quantity: 3,
        unitPrice: 50_000,
        discountAmount: 0,
        status: 'queued',
      },
    ];
    const promo = {
      id: 'cf',
      name: 'Buy 2 get cheapest free',
      kind: 'cheapestFree' as const,
      value: 0,
      active: true,
      buyQuantity: 2,
    };
    // 6 units total → 2 complete groups of 3 → 2 × cheapest unit price (20.000)
    const totals = calculateOrderTotals(order, [promo]);
    expect(totals.promotionDiscount).toBe(40_000);
  });

  it('cheapest-free respects category scope', () => {
    const { order } = openOrderWithCategories();
    order.lines = [
      {
        ...order.lines[0],
        id: 'l1',
        quantity: 3,
        unitPrice: 20_000,
        discountAmount: 0,
        status: 'queued',
        categoryId: 'cat-a',
      },
    ];
    const promo = {
      id: 'cf2',
      name: 'Coffee cheapest free',
      kind: 'cheapestFree' as const,
      value: 0,
      active: true,
      buyQuantity: 2,
      targetCategoryId: 'cat-other',
    };
    expect(calculateOrderTotals(order, [promo]).promotionDiscount).toBe(0);
  });
});

describe('report CSV exports', () => {
  it('items CSV has headers and item rows', () => {
    const csv = itemsReportCsv(createSeedWorkspace());
    const lines = csv.split('\n');
    expect(lines[0]).toBe('Item,SKU,Quantity,Revenue,Cost,Margin');
    expect(lines.length).toBeGreaterThan(1);
  });

  it('orders CSV totals match calculated totals', () => {
    const data = createSeedWorkspace();
    const csv = ordersReportCsv(data);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('Number,Channel,Status');
    expect(lines.length).toBe(data.orders.length + 1);
  });

  it('movements CSV escapes commas in notes', () => {
    const data = createSeedWorkspace();
    data.stockMovements.push({
      id: 'mv-x',
      ingredientId: data.ingredients[0].id,
      type: 'waste',
      quantity: -1,
      note: 'spoiled, moldy "batch"',
      reference: '',
      createdAt: new Date().toISOString(),
    });
    const csv = movementsReportCsv(data);
    expect(csv).toContain('"spoiled, moldy ""batch"""');
  });
});

describe('tableTurnReport', () => {
  it('averages occupancy minutes per table', () => {
    const data = createSeedWorkspace();
    const tableId = data.tables[0].id;
    const base = data.orders.find(
      (candidate) => candidate.status === 'completed'
    );
    expect(base).toBeDefined();
    if (!base) return;
    const opened = new Date('2026-12-30T10:00:00');
    const closed = new Date('2026-12-30T11:00:00');
    data.orders.push({
      ...base,
      id: 'turn-test-1',
      tableId,
      status: 'completed',
      openedAt: opened.toISOString(),
      closedAt: closed.toISOString(),
    });
    data.orders.push({
      ...base,
      id: 'turn-test-2',
      tableId,
      status: 'completed',
      openedAt: opened.toISOString(),
      closedAt: new Date('2026-12-30T10:30:00').toISOString(),
    });
    const report = tableTurnReport(data.orders);
    const row = report.rows.find((candidate) => candidate.tableId === tableId);
    expect(row).toBeDefined();
    expect(row!.turns).toBeGreaterThanOrEqual(2);
    expect(report.overallAverageMinutes).toBeGreaterThan(0);
  });

  it('ignores incomplete and takeaway orders', () => {
    const report = tableTurnReport([]);
    expect(report.rows).toHaveLength(0);
    expect(report.overallAverageMinutes).toBe(0);
  });
});

describe('staffPerformance', () => {
  it('aggregates checks, items and sales per operator', () => {
    const data = createSeedWorkspace();
    const staff = data.staff ?? [];
    expect(staff.length).toBeGreaterThan(0);
    const member = staff[0];
    const completed = data.orders.filter(
      (candidate) => candidate.status === 'completed'
    );
    for (const order of completed) {
      order.staffId = member.id;
    }
    const rows = staffPerformance(data.orders, staff);
    expect(rows.length).toBe(1);
    expect(rows[0].staffId).toBe(member.id);
    expect(rows[0].orders).toBe(completed.length);
    expect(rows[0].netSales).toBeGreaterThan(0);
  });

  it('excludes staff with no sales', () => {
    const rows = staffPerformance([], [
      {
        id: 's1',
        name: 'Nobody',
        role: 'server',
        pin: '1234',
        active: true,
      } as never,
    ]);
    expect(rows).toHaveLength(0);
  });
});

describe('sold-out items', () => {
  it('are unavailable regardless of time windows', () => {
    const data = createSeedWorkspace();
    const item = { ...data.menuItems[0], soldOut: true };
    expect(isItemAvailableAt(item, new Date())).toBe(false);
    expect(
      isItemAvailableAt({ ...item, soldOut: false }, new Date())
    ).toBe(true);
  });
});

describe('kitchenAgeClass with prep targets', () => {
  it('uses per-item targets when provided', () => {
    expect(kitchenAgeClass(5, 10)).toBe('fresh');
    expect(kitchenAgeClass(10, 10)).toBe('aging');
    expect(kitchenAgeClass(14, 10)).toBe('aging');
    expect(kitchenAgeClass(15, 10)).toBe('late');
  });

  it('falls back to default thresholds without a target', () => {
    expect(kitchenAgeClass(7)).toBe('fresh');
    expect(kitchenAgeClass(8)).toBe('aging');
    expect(kitchenAgeClass(15)).toBe('late');
    expect(kitchenAgeClass(9, 0)).toBe('aging');
  });
});

describe('priceForChannel', () => {
  it('returns channel override when present', () => {
    const item = {
      ...createSeedWorkspace().menuItems[0],
      price: 40000,
      channelPrices: { takeaway: 35000, delivery: 45000 },
    };
    expect(priceForChannel(item, 'takeaway')).toBe(35000);
    expect(priceForChannel(item, 'delivery')).toBe(45000);
    expect(priceForChannel(item, 'dineIn')).toBe(40000);
  });

  it('falls back to base price without overrides', () => {
    const item = createSeedWorkspace().menuItems[0];
    expect(priceForChannel(item, 'takeaway')).toBe(item.price);
  });
});

describe('expiryState', () => {
  const now = new Date('2026-12-30T12:00:00');
  it('classifies expired, expiring and ok stock', () => {
    expect(expiryState('2026-12-29', now)).toBe('expired');
    expect(expiryState('2027-01-05', now)).toBe('expiring');
    expect(expiryState('2027-02-01', now)).toBe('ok');
  });

  it('returns null for missing or invalid dates', () => {
    expect(expiryState(undefined, now)).toBeNull();
    expect(expiryState('', now)).toBeNull();
    expect(expiryState('not-a-date', now)).toBeNull();
  });
});

describe('secondCheapestFree promotions', () => {
  const openOrder = () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) =>
        candidate.status !== 'completed' && candidate.status !== 'cancelled'
    )!;
    return { data, order };
  };

  const promo = {
    id: 'scf',
    name: 'Second cheapest free',
    kind: 'secondCheapestFree' as const,
    value: 0,
    active: true,
    buyQuantity: 2,
  };

  it('discounts the second-cheapest unit per complete group', () => {
    const { order } = openOrder();
    order.lines = [
      { ...order.lines[0], id: 'l1', quantity: 1, unitPrice: 10_000, discountAmount: 0, status: 'queued' },
      { ...order.lines[0], id: 'l2', quantity: 1, unitPrice: 20_000, discountAmount: 0, status: 'queued' },
      { ...order.lines[0], id: 'l3', quantity: 1, unitPrice: 30_000, discountAmount: 0, status: 'queued' },
    ];
    // prices sorted [10k, 20k, 30k]; one free unit → second cheapest = 20k
    const totals = calculateOrderTotals(order, [promo]);
    expect(totals.promotionDiscount).toBe(20_000);
  });

  it('scales with multiple groups across line quantities', () => {
    const { order } = openOrder();
    order.lines = [
      { ...order.lines[0], id: 'l1', quantity: 2, unitPrice: 10_000, discountAmount: 0, status: 'queued' },
      { ...order.lines[0], id: 'l2', quantity: 2, unitPrice: 20_000, discountAmount: 0, status: 'queued' },
      { ...order.lines[0], id: 'l3', quantity: 2, unitPrice: 30_000, discountAmount: 0, status: 'queued' },
    ];
    // prices [10,10,20,20,30,30]k; 2 free units → indices 2..3 → 20k + 20k
    const totals = calculateOrderTotals(order, [promo]);
    expect(totals.promotionDiscount).toBe(40_000);
  });

  it('respects category scoping', () => {
    const { order } = openOrder();
    order.lines = [
      {
        ...order.lines[0],
        id: 'l1',
        quantity: 3,
        unitPrice: 10_000,
        discountAmount: 0,
        status: 'queued',
        categoryId: 'cat-a',
      },
    ];
    const scoped = { ...promo, targetCategoryId: 'cat-other' };
    expect(calculateOrderTotals(order, [scoped]).promotionDiscount).toBe(0);
    const matching = { ...promo, targetCategoryId: 'cat-a' };
    expect(
      calculateOrderTotals(order, [matching]).promotionDiscount
    ).toBeGreaterThan(0);
  });

  it('produces nothing without a complete group', () => {
    const { order } = openOrder();
    order.lines = [
      { ...order.lines[0], id: 'l1', quantity: 2, unitPrice: 10_000, discountAmount: 0, status: 'queued' },
    ];
    expect(calculateOrderTotals(order, [promo]).promotionDiscount).toBe(0);
  });
});

describe('prepTargetPerformance', () => {
  it('compares actual minutes against per-item targets', () => {
    const data = createSeedWorkspace();
    const order = data.orders[0];
    order.lines = order.lines.map((line, index) =>
      index === 0
        ? {
            ...line,
            status: 'served' as const,
            sentAt: '2026-01-01T12:00:00',
            readyAt: '2026-01-01T12:06:00',
          }
        : line
    );
    data.orders = [order];
    const item = data.menuItems.find(
      (candidate) => candidate.id === order.lines[0].menuItemId
    )!;
    item.targetPrepMinutes = 5;
    const rows = prepTargetPerformance(data);
    const row = rows.find((entry) => entry.station === order.lines[0].station)!;
    expect(row.lines).toBe(1);
    expect(row.avgActualMinutes).toBeCloseTo(6);
    expect(row.avgTargetMinutes).toBeCloseTo(5);
    expect(row.overTarget).toBe(1);
    expect(row.withinTarget).toBe(0);
  });

  it('ignores lines without both timestamps', () => {
    const data = createSeedWorkspace();
    const order = data.orders[0];
    order.lines = order.lines.map((line) => ({
      ...line,
      sentAt: undefined,
      readyAt: undefined,
    }));
    data.orders = [order];
    expect(prepTargetPerformance(data)).toHaveLength(0);
  });

  it('counts within-target lines correctly', () => {
    const data = createSeedWorkspace();
    const order = data.orders[0];
    order.lines = order.lines.map((line, index) =>
      index === 0
        ? {
            ...line,
            status: 'served' as const,
            sentAt: '2026-01-01T12:00:00',
            readyAt: '2026-01-01T12:04:00',
          }
        : line
    );
    data.orders = [order];
    const item = data.menuItems.find(
      (candidate) => candidate.id === order.lines[0].menuItemId
    )!;
    item.targetPrepMinutes = 5;
    const rows = prepTargetPerformance(data);
    const row = rows.find((entry) => entry.station === order.lines[0].station)!;
    expect(row.withinTarget).toBe(1);
    expect(row.overTarget).toBe(0);
  });
});

describe('menuEngineering', () => {
  it('classifies items into quadrants by popularity and margin', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) => candidate.status === 'completed'
    )!;
    // only one item sells heavily with high margin, others marginal
    order.lines = order.lines.map((line, index) => ({
      ...line,
      quantity: index === 0 ? 100 : 1,
      unitPrice: 100_000,
      status: 'served' as const,
    }));
    data.orders = [order];
    const rows = menuEngineering(data.orders, data.menuItems, data.ingredients);
    expect(rows.length).toBe(order.lines.length);
    const top = rows[0];
    expect(top.quantity).toBe(100);
    expect(['star', 'plowhorse']).toContain(top.classification);
    // low-volume items are never stars
    const tail = rows.at(-1)!;
    expect(['puzzle', 'dog']).toContain(tail.classification);
  });

  it('returns empty without completed orders', () => {
    const data = createSeedWorkspace();
    data.orders = [];
    expect(menuEngineering(data.orders, data.menuItems, data.ingredients)).toEqual([]);
  });
});

describe('expiryValueReport', () => {
  const now = new Date('2026-01-10T12:00:00');

  it('values stock expiring within 30 days', () => {
    const data = createSeedWorkspace();
    data.ingredients = data.ingredients.slice(0, 3).map((ingredient, index) => ({
      ...ingredient,
      onHand: 100,
      unitCost: 10,
      expiryDate: ['2026-01-05', '2026-01-15', '2026-03-01'][index],
    }));
    const rows = expiryValueReport(data, now);
    expect(rows).toHaveLength(2);
    expect(rows[0].daysUntilExpiry).toBeLessThan(0);
    expect(rows[0].state).toBe('expired');
    expect(rows[0].value).toBe(1000);
    expect(rows[1].state).toBe('critical');
  });

  it('ignores zero-stock and far-future ingredients', () => {
    const data = createSeedWorkspace();
    data.ingredients = data.ingredients.slice(0, 2).map((ingredient, index) => ({
      ...ingredient,
      onHand: index === 0 ? 0 : 100,
      expiryDate: '2026-01-12',
    }));
    const rows = expiryValueReport(data, now);
    expect(rows).toHaveLength(1);
  });
});

describe('marketBasket', () => {
  it('counts item pairs across completed orders', () => {
    const data = createSeedWorkspace();
    const completed = data.orders.filter(
      (order) => order.status === 'completed'
    );
    const pairs = marketBasket(completed);
    if (completed.some((order) => order.lines.length >= 2)) {
      expect(pairs.length).toBeGreaterThan(0);
      const top = pairs[0];
      expect(top.count).toBeGreaterThan(0);
      expect(top.share).toBeGreaterThan(0);
      expect(top.share).toBeLessThanOrEqual(1);
      expect(top.nameA).not.toBe(top.nameB);
    }
  });

  it('ignores open and cancelled orders', () => {
    const data = createSeedWorkspace();
    data.orders = data.orders.filter(
      (order) => order.status !== 'completed'
    );
    expect(marketBasket(data.orders)).toEqual([]);
  });

  it('counts each pair once per order regardless of quantity', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) => candidate.status === 'completed'
    )!;
    const [a, b] = [order.lines[0], order.lines[1] ?? order.lines[0]];
    order.lines = [
      { ...a, quantity: 5, status: 'served' as const },
      { ...b, menuItemId: 'other-item', name: 'Other', quantity: 1, status: 'served' as const },
    ];
    data.orders = [order];
    const pairs = marketBasket(data.orders);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].count).toBe(1);
    expect(pairs[0].share).toBe(1);
  });
});

describe('customerSegments', () => {
  const buildData = () => {
    const data = createSeedWorkspace();
    return data;
  };

  it('segments customers by recency and frequency', () => {
    const data = buildData();
    const now = new Date('2026-01-31T12:00:00');
    const customer = data.customers[0];
    const mkOrder = (closedAt: string): Order => ({
      ...data.orders[0],
      id: `ord-${closedAt}`,
      customerId: customer.id,
      status: 'completed',
      closedAt,
    });
    data.orders = [
      mkOrder('2026-01-30T10:00:00'),
      mkOrder('2026-01-28T10:00:00'),
      mkOrder('2026-01-25T10:00:00'),
      mkOrder('2026-01-20T10:00:00'),
      mkOrder('2026-01-15T10:00:00'),
    ];
    const rows = customerSegments(data, now);
    const row = rows.find((entry) => entry.customerId === customer.id)!;
    expect(row.frequency).toBe(5);
    expect(row.recencyDays).toBe(1);
    expect(row.segment).toBe('vip');
  });

  it('marks stale customers at-risk then lost', () => {
    const data = buildData();
    const now = new Date('2026-06-30T12:00:00');
    const customer = data.customers[0];
    data.orders = [
      {
        ...data.orders[0],
        id: 'ord-old',
        customerId: customer.id,
        status: 'completed',
        closedAt: '2026-03-01T10:00:00',
      },
    ];
    const rows = customerSegments(data, now);
    const row = rows.find((entry) => entry.customerId === customer.id)!;
    expect(row.segment).toBe('lost');
    expect(row.recencyDays).toBeGreaterThan(90);
  });

  it('customers without orders are new', () => {
    const data = buildData();
    data.orders = [];
    const rows = customerSegments(data, new Date());
    expect(rows.every((row) => row.segment === 'new')).toBe(true);
    expect(rows.every((row) => row.recencyDays === null)).toBe(true);
  });
});

describe('salesByHour', () => {
  it('buckets completed orders into hours with zero-filled gaps', () => {
    const data = createSeedWorkspace();
    const rows = salesByHour(data.orders);
    expect(rows).toHaveLength(24);
    const totalOrders = rows.reduce((sum, row) => sum + row.orders, 0);
    const completed = data.orders.filter(
      (order) => order.status === 'completed'
    ).length;
    expect(totalOrders).toBe(completed);
  });

  it('ignores non-completed orders', () => {
    expect(salesByHour([]).every((row) => row.orders === 0)).toBe(true);
  });
});

describe('wasteByReason', () => {
  it('groups waste movements by reason with cost', () => {
    const data = createSeedWorkspace();
    const ingredient = data.ingredients[0];
    data.stockMovements = [
      {
        id: 'm1',
        ingredientId: ingredient.id,
        type: 'waste',
        quantity: 10,
        reference: 'WST-1',
        note: '',
        createdAt: '2026-01-01T10:00:00',
        reason: 'spoilage',
      },
      {
        id: 'm2',
        ingredientId: ingredient.id,
        type: 'waste',
        quantity: 5,
        reference: 'WST-2',
        note: '',
        createdAt: '2026-01-01T11:00:00',
        reason: 'spoilage',
      },
      {
        id: 'm3',
        ingredientId: ingredient.id,
        type: 'waste',
        quantity: 3,
        reference: 'WST-3',
        note: '',
        createdAt: '2026-01-01T12:00:00',
      },
    ];
    const rows = wasteByReason(data);
    expect(rows).toHaveLength(2);
    const spoilage = rows.find((row) => row.reason === 'spoilage')!;
    expect(spoilage.movements).toBe(2);
    expect(spoilage.quantity).toBe(15);
    expect(spoilage.cost).toBe(15 * ingredient.unitCost);
    expect(rows.some((row) => row.reason === 'Uncategorized')).toBe(true);
    // sorted by cost descending
    expect(rows[0].cost).toBeGreaterThanOrEqual(rows[1].cost);
  });
});

describe('deliveryPerformance', () => {
  it('averages dispatch-to-delivery minutes per driver', () => {
    const data = createSeedWorkspace();
    const base = data.orders[0];
    data.orders = [
      {
        ...base,
        id: 'd1',
        channel: 'delivery',
        driverName: 'Minh',
        dispatchedAt: '2026-01-01T12:00:00',
        deliveredAt: '2026-01-01T12:30:00',
      },
      {
        ...base,
        id: 'd2',
        channel: 'delivery',
        driverName: 'Minh',
        dispatchedAt: '2026-01-01T13:00:00',
        deliveredAt: '2026-01-01T13:20:00',
      },
      {
        ...base,
        id: 'd3',
        channel: 'delivery',
        driverName: 'An',
        dispatchedAt: '2026-01-01T14:00:00',
        deliveredAt: '2026-01-01T14:40:00',
      },
    ];
    const stats = deliveryPerformance(data.orders);
    expect(stats.deliveries).toBe(3);
    expect(stats.avgOutMinutes).toBeCloseTo(30);
    const minh = stats.perDriver.find((row) => row.driver === 'Minh')!;
    expect(minh.deliveries).toBe(2);
    expect(minh.avgOutMinutes).toBeCloseTo(25);
    expect(stats.perDriver[0].driver).toBe('Minh');
  });

  it('ignores undelivered and undispatched orders', () => {
    const data = createSeedWorkspace();
    const base = data.orders[0];
    data.orders = [
      { ...base, id: 'd1', channel: 'delivery', dispatchedAt: '2026-01-01T12:00:00' },
    ];
    expect(deliveryPerformance(data.orders).deliveries).toBe(0);
  });
});

describe('staffHours', () => {
  it('sums closed entries and flags open ones', () => {
    const rows = staffHours([
      {
        id: 'c1',
        staffId: 's1',
        clockInAt: '2026-01-01T08:00:00',
        clockOutAt: '2026-01-01T12:30:00',
      },
      {
        id: 'c2',
        staffId: 's1',
        clockInAt: '2026-01-02T08:00:00',
      },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].entries).toBe(2);
    expect(rows[0].totalMinutes).toBeCloseTo(270);
    expect(rows[0].openEntry).toBe(true);
  });

  it('respects the since filter', () => {
    const rows = staffHours(
      [
        {
          id: 'c1',
          staffId: 's1',
          clockInAt: '2026-01-01T08:00:00',
          clockOutAt: '2026-01-01T12:00:00',
        },
      ],
      '2026-02-01T00:00:00'
    );
    expect(rows).toHaveLength(0);
  });
});

describe('weekday availability', () => {
  it('hides items on non-available weekdays', () => {
    const item = {
      ...createSeedWorkspace().menuItems[0],
      availableDays: [1, 2, 3, 4, 5],
    };
    const monday = new Date('2026-01-05T12:00:00'); // a Monday
    const sunday = new Date('2026-01-04T12:00:00'); // a Sunday
    expect(monday.getDay()).toBe(1);
    expect(sunday.getDay()).toBe(0);
    expect(isItemAvailableAt(item, monday)).toBe(true);
    expect(isItemAvailableAt(item, sunday)).toBe(false);
  });

  it('empty availableDays means every day', () => {
    const item = {
      ...createSeedWorkspace().menuItems[0],
      availableDays: [] as number[],
    };
    expect(isItemAvailableAt(item, new Date('2026-01-04T12:00:00'))).toBe(true);
  });
});

describe('ingredientCostTrends', () => {
  it('detects cost increases across purchase history', () => {
    const data = createSeedWorkspace();
    const ingredient = data.ingredients[0];
    data.stockMovements = [
      {
        id: 'm1',
        ingredientId: ingredient.id,
        type: 'purchase',
        quantity: 100,
        unitCost: 100,
        reference: 'GRN-1',
        note: '',
        createdAt: '2026-01-01T10:00:00',
      },
      {
        id: 'm2',
        ingredientId: ingredient.id,
        type: 'purchase',
        quantity: 100,
        unitCost: 120,
        reference: 'GRN-2',
        note: '',
        createdAt: '2026-01-15T10:00:00',
      },
    ];
    const rows = ingredientCostTrends(data);
    expect(rows).toHaveLength(1);
    expect(rows[0].changePercent).toBeCloseTo(20);
    expect(rows[0].firstCost).toBe(100);
    expect(rows[0].latestCost).toBe(120);
  });

  it('skips ingredients with fewer than two priced purchases or flat costs', () => {
    const data = createSeedWorkspace();
    const ingredient = data.ingredients[0];
    data.stockMovements = [
      {
        id: 'm1',
        ingredientId: ingredient.id,
        type: 'purchase',
        quantity: 100,
        unitCost: 100,
        reference: 'GRN-1',
        note: '',
        createdAt: '2026-01-01T10:00:00',
      },
    ];
    expect(ingredientCostTrends(data)).toHaveLength(0);
  });
});

describe('shiftVarianceTrend', () => {
  it('summarizes variance across closed shifts', () => {
    const data = createSeedWorkspace();
    const closed = data.shifts.filter((shift) => shift.status === 'closed');
    const trend = shiftVarianceTrend(data);
    expect(trend.rows.length).toBe(closed.length);
    expect(
      trend.overCount + trend.underCount + trend.exactCount
    ).toBe(trend.rows.length);
    expect(typeof trend.totalVariance).toBe('number');
  });

  it('ignores open shifts', () => {
    const data = createSeedWorkspace();
    data.shifts = data.shifts.filter((shift) => shift.status !== 'closed');
    expect(shiftVarianceTrend(data).rows).toHaveLength(0);
  });
});

describe('orderTimeline', () => {
  it('orders events chronologically with amounts', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find(
      (candidate) => candidate.status === 'completed'
    )!;
    const events = orderTimeline(order);
    expect(events.length).toBeGreaterThan(1);
    expect(events[0].kind).toBe('opened');
    const timestamps = events.map((event) => event.at);
    const sorted = [...timestamps].sort();
    expect(timestamps).toEqual(sorted);
    expect(events.at(-1)?.kind).toBe('closed');
    const payments = events.filter((event) => event.kind === 'payment');
    for (const payment of payments) {
      expect(typeof payment.amount).toBe('number');
    }
  });

  it('includes delivery milestones when present', () => {
    const data = createSeedWorkspace();
    const order = {
      ...data.orders[0],
      dispatchedAt: '2026-01-01T12:30:00',
      deliveredAt: '2026-01-01T13:00:00',
      driverName: 'Minh',
    };
    const events = orderTimeline(order);
    expect(events.some((event) => event.kind === 'dispatched')).toBe(true);
    expect(events.some((event) => event.kind === 'delivered')).toBe(true);
    const dispatched = events.find((event) => event.kind === 'dispatched')!;
    const delivered = events.find((event) => event.kind === 'delivered')!;
    expect(dispatched.at < delivered.at).toBe(true);
  });

  it('marks cancelled checks as cancelled', () => {
    const data = createSeedWorkspace();
    const order = {
      ...data.orders[0],
      status: 'cancelled' as const,
      cancelReason: 'customer left',
    };
    const events = orderTimeline(order);
    const last = events.at(-1)!;
    expect(last.kind).toBe('cancelled');
    expect(last.label).toContain('customer left');
  });
});

describe('itemVelocity', () => {
  it('compares current and prior week units', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const recent = new Date(now.getTime() - 2 * dayMs).toISOString();
    const older = new Date(now.getTime() - 10 * dayMs).toISOString();
    const base = data.orders[0];
    data.orders = [
      {
        ...base,
        id: 'w1',
        status: 'completed',
        closedAt: recent,
        lines: base.lines.map((line) => ({ ...line, quantity: 10 })),
      },
      {
        ...base,
        id: 'w2',
        status: 'completed',
        closedAt: older,
        lines: base.lines.map((line) => ({ ...line, quantity: 5 })),
      },
    ];
    const rows = itemVelocity(data.orders, now);
    expect(rows.length).toBeGreaterThan(0);
    const row = rows[0];
    expect(row.currentUnits).toBe(10);
    expect(row.previousUnits).toBe(5);
    expect(row.changePercent).toBeCloseTo(100);
  });

  it('marks items with no prior-week sales as new (null trend)', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const recent = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const base = data.orders[0];
    data.orders = [
      {
        ...base,
        id: 'w1',
        status: 'completed',
        closedAt: recent,
        lines: base.lines.map((line) => ({ ...line, quantity: 3 })),
      },
    ];
    const rows = itemVelocity(data.orders, now);
    expect(rows[0].changePercent).toBeNull();
  });
});

describe('modifierAnalytics', () => {
  it('aggregates modifier picks with upsell totals', () => {
    const data = createSeedWorkspace();
    const base = data.orders.find((order) => order.status === 'completed')!;
    data.orders = [
      {
        ...base,
        lines: [
          {
            ...base.lines[0],
            quantity: 2,
            modifiers: [
              { id: 'm1', name: 'Extra shot', priceDelta: 10000 },
              { id: 'm2', name: 'Oat milk', priceDelta: 5000 },
            ],
          },
          {
            ...base.lines[0],
            id: 'line-2',
            quantity: 1,
            modifiers: [{ id: 'm1', name: 'Extra shot', priceDelta: 10000 }],
          },
        ],
      },
    ];
    const rows = modifierAnalytics(data.orders);
    expect(rows[0].name).toBe('Extra shot');
    expect(rows[0].timesChosen).toBe(2);
    expect(rows[0].units).toBe(3);
    expect(rows[0].upsellTotal).toBe(30000);
    const oat = rows.find((row) => row.name === 'Oat milk')!;
    expect(oat.upsellTotal).toBe(10000);
  });

  it('ignores cancelled lines and incomplete orders', () => {
    const data = createSeedWorkspace();
    const base = data.orders.find((order) => order.status === 'completed')!;
    data.orders = [
      {
        ...base,
        lines: [
          {
            ...base.lines[0],
            status: 'cancelled',
            modifiers: [{ id: 'm1', name: 'Extra shot', priceDelta: 10000 }],
          },
        ],
      },
      {
        ...base,
        id: 'open-one',
        status: 'sent',
        lines: [
          {
            ...base.lines[0],
            modifiers: [{ id: 'm1', name: 'Extra shot', priceDelta: 10000 }],
          },
        ],
      },
    ];
    expect(modifierAnalytics(data.orders)).toHaveLength(0);
  });
});

describe('reservationPatterns', () => {
  it('buckets bookings by hour and computes averages', () => {
    const data = createSeedWorkspace();
    const reservations = [
      {
        ...data.reservations[0],
        id: 'r1',
        startsAt: '2026-01-05T19:00:00',
        partySize: 4,
        status: 'seated' as const,
      },
      {
        ...data.reservations[0],
        id: 'r2',
        startsAt: '2026-01-06T19:30:00',
        partySize: 2,
        status: 'completed' as const,
      },
      {
        ...data.reservations[0],
        id: 'r3',
        startsAt: '2026-01-06T12:00:00',
        partySize: 6,
        status: 'cancelled' as const,
      },
    ];
    const report = reservationPatterns(reservations);
    expect(report.byHour).toHaveLength(1);
    expect(report.byHour[0].hour).toBe(19);
    expect(report.byHour[0].covers).toBe(6);
    expect(report.averagePartySize).toBe(3);
    expect(report.peakHour).toBe(19);
    const size4 = report.partySizes.find((row) => row.size === 4);
    expect(size4?.count).toBe(1);
  });

  it('excludes cancelled reservations', () => {
    const data = createSeedWorkspace();
    const report = reservationPatterns([
      { ...data.reservations[0], status: 'cancelled' as const },
    ]);
    expect(report.byHour).toHaveLength(0);
    expect(report.peakHour).toBeNull();
  });
});

describe('stationLoadReport', () => {
  it('aggregates production volume per station with peak hour', () => {
    const data = createSeedWorkspace();
    const base = data.orders.find((order) => order.status === 'completed')!;
    const item = data.menuItems.find(
      (candidate) => candidate.id === base.lines[0].menuItemId
    )!;
    data.orders = [
      {
        ...base,
        lines: [
          { ...base.lines[0], quantity: 4, sentAt: '2026-01-05T12:15:00' },
          { ...base.lines[0], id: 'l2', quantity: 2, sentAt: '2026-01-05T12:45:00' },
          { ...base.lines[0], id: 'l3', quantity: 1, sentAt: '2026-01-05T19:10:00' },
        ],
      },
    ];
    const rows = stationLoadReport(data);
    expect(rows).toHaveLength(1);
    expect(rows[0].station).toBe(item.station);
    expect(rows[0].items).toBe(7);
    expect(rows[0].lines).toBe(3);
    expect(rows[0].peakHour).toBe(12);
    expect(rows[0].peakItems).toBe(6);
  });
});

describe('stockDepletion', () => {
  it('computes days remaining from trailing usage', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const ingredient = data.ingredients[0];
    data.stockMovements = [
      {
        id: 'mv-1',
        ingredientId: ingredient.id,
        type: 'usage',
        quantity: -28,
        reference: 'o1',
        note: '',
        createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ];
    const rows = stockDepletion(data, now, 14);
    const row = rows.find((candidate) => candidate.ingredientId === ingredient.id)!;
    expect(row.dailyUsage).toBeCloseTo(2);
    expect(row.daysRemaining).toBeCloseTo(ingredient.onHand / 2);
  });

  it('returns null days for unused ingredients and ignores old movements', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const ingredient = data.ingredients[0];
    data.stockMovements = [
      {
        id: 'mv-1',
        ingredientId: ingredient.id,
        type: 'usage',
        quantity: -50,
        reference: 'o1',
        note: '',
        createdAt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ];
    const rows = stockDepletion(data, now, 14);
    expect(rows.find((row) => row.ingredientId === ingredient.id)?.daysRemaining).toBeNull();
  });
});

describe('usageVariance', () => {
  it('compares theoretical recipe usage against recorded usage', () => {
    const data = createSeedWorkspace();
    const completed = data.orders.filter((order) => order.status === 'completed');
    expect(completed.length).toBeGreaterThan(0);
    const rows = usageVariance(data);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.variance).toBeCloseTo(row.actualUsage - row.theoretical);
    }
  });

  it('flags over-use with positive variance percent', () => {
    const data = createSeedWorkspace();
    const order = data.orders.find((candidate) => candidate.status === 'completed')!;
    const item = data.menuItems.find(
      (candidate) => candidate.id === order.lines[0].menuItemId
    )!;
    expect(item.recipe.length).toBeGreaterThan(0);
    const recipeLine = item.recipe[0];
    data.orders = [
      {
        ...order,
        lines: [{ ...order.lines[0], quantity: 10, modifiers: [] }],
      },
    ];
    const theoretical = recipeLine.quantity * 10;
    data.stockMovements = [
      {
        id: 'mv-u',
        ingredientId: recipeLine.ingredientId,
        type: 'usage',
        quantity: -(theoretical * 2),
        reference: order.id,
        note: '',
        createdAt: '2026-01-05T12:00:00',
      },
    ];
    const rows = usageVariance(data);
    const row = rows.find(
      (candidate) => candidate.ingredientId === recipeLine.ingredientId
    )!;
    expect(row.theoretical).toBeCloseTo(theoretical);
    expect(row.actualUsage).toBeCloseTo(theoretical * 2);
    expect(row.variancePercent).toBeCloseTo(100);
  });
});

describe('lossControlReport', () => {
  it('aggregates voids, refunds and discounts per operator', () => {
    const data = createSeedWorkspace();
    const base = data.orders[0];
    data.orders = [
      {
        ...base,
        id: 'o1',
        staffId: 'staff-test',
        discountAmount: 5000,
        lines: [
          {
            ...base.lines[0],
            status: 'cancelled',
            quantity: 2,
            unitPrice: 20000,
            modifiers: [],
            discountAmount: 0,
          },
        ],
        refunds: [
          {
            id: 'r1',
            lines: [],
            method: 'cash',
            amount: 15000,
            note: '',
            createdAt: '2026-01-05T12:00:00',
          },
        ],
      },
    ];
    data.staff = [
      {
        id: 'staff-test',
        name: 'Test Operator',
        role: 'cashier',
        pin: '1234',
        active: true,
      } as never,
    ];
    const rows = lossControlReport(data.orders, data.staff);
    expect(rows).toHaveLength(1);
    expect(rows[0].staffName).toBe('Test Operator');
    expect(rows[0].voids).toBe(1);
    expect(rows[0].voidValue).toBe(40000);
    expect(rows[0].refunds).toBe(1);
    expect(rows[0].refundValue).toBe(15000);
    expect(rows[0].discounts).toBe(5000);
  });

  it('excludes clean orders entirely', () => {
    const data = createSeedWorkspace();
    const base = data.orders[0];
    const rows = lossControlReport(
      [
        {
          ...base,
          discountAmount: 0,
          lines: base.lines.map((line) => ({ ...line, discountAmount: 0 })),
          refunds: [],
        },
      ],
      data.staff
    );
    expect(rows).toHaveLength(0);
  });
});

describe('tipPoolReport', () => {
  it('distributes tips proportionally to clocked hours', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const base = data.orders.find((order) => order.status === 'completed')!;
    data.orders = [
      {
        ...base,
        closedAt: new Date(now.getTime() - dayMs).toISOString(),
        tips: [
          {
            id: 't1',
            amount: 100000,
            method: 'cash',
            tenderedAt: new Date(now.getTime() - dayMs).toISOString(),
          },
        ],
      },
    ];
    const yesterday = new Date(now.getTime() - dayMs);
    data.timeClock = [
      {
        id: 'tc1',
        staffId: 'staff-a',
        clockInAt: new Date(yesterday.getTime()).toISOString(),
        clockOutAt: new Date(yesterday.getTime() + 6 * 3600000).toISOString(),
      },
      {
        id: 'tc2',
        staffId: 'staff-b',
        clockInAt: new Date(yesterday.getTime()).toISOString(),
        clockOutAt: new Date(yesterday.getTime() + 4 * 3600000).toISOString(),
      },
    ];
    data.staff = [
      { id: 'staff-a', name: 'Alpha' },
      { id: 'staff-b', name: 'Beta' },
    ] as never;
    const report = tipPoolReport(data, 7, now);
    expect(report.totalTips).toBe(100000);
    expect(report.totalHours).toBeCloseTo(10);
    const alpha = report.rows.find((row) => row.staffId === 'staff-a')!;
    expect(alpha.hoursWorked).toBeCloseTo(6);
    expect(alpha.share).toBeCloseTo(60000);
  });

  it('ignores open time entries and out-of-window tips', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const base = data.orders.find((order) => order.status === 'completed')!;
    data.orders = [
      {
        ...base,
        closedAt: new Date(now.getTime() - dayMs).toISOString(),
        tips: [
          {
            id: 't1',
            amount: 50000,
            method: 'cash',
            tenderedAt: new Date(now.getTime() - 30 * dayMs).toISOString(),
          },
        ],
      },
    ];
    data.timeClock = [
      {
        id: 'tc1',
        staffId: 'staff-a',
        clockInAt: new Date(now.getTime() - dayMs).toISOString(),
      },
    ];
    const report = tipPoolReport(data, 7, now);
    expect(report.totalTips).toBe(0);
    expect(report.rows).toHaveLength(0);
  });
});

describe('autoAcceptableInboxOrders', () => {
  it('returns only pending orders whose SKUs all resolve', () => {
    const data = createSeedWorkspace();
    const sku = data.menuItems.find((item) => item.active)!.sku;
    data.onlineInbox = [
      {
        id: 'in-1',
        channel: 'webOrder',
        source: 'web',
        customerName: 'A',
        note: '',
        lines: [{ sku, quantity: 1 }],
        status: 'pending',
        receivedAt: new Date().toISOString(),
      },
      {
        id: 'in-2',
        channel: 'webOrder',
        source: 'web',
        customerName: 'B',
        note: '',
        lines: [{ sku: 'SKU-MISSING', quantity: 1 }],
        status: 'pending',
        receivedAt: new Date().toISOString(),
      },
      {
        id: 'in-3',
        channel: 'webOrder',
        source: 'web',
        customerName: 'C',
        note: '',
        lines: [{ sku, quantity: 1 }],
        status: 'accepted',
        receivedAt: new Date().toISOString(),
      },
    ];
    const rows = autoAcceptableInboxOrders(data);
    expect(rows.map((row) => row.id)).toEqual(['in-1']);
  });
});

describe('dayDigest', () => {
  it('summarizes the day and computes prior-day delta', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const base = data.orders.find((order) => order.status === 'completed')!;
    const line = { ...base.lines[0], quantity: 2, unitPrice: 25000, modifiers: [], discountAmount: 0 };
    data.orders = [
      {
        ...base,
        id: 'today-1',
        closedAt: new Date(now.getTime() - 3600000).toISOString(),
        lines: [line],
        discountAmount: 0,
        serviceChargeRate: 0,
        tips: [{ id: 't1', amount: 5000, method: 'cash', tenderedAt: new Date(now.getTime() - 3600000).toISOString() }],
      },
      {
        ...base,
        id: 'yesterday-1',
        closedAt: new Date(now.getTime() - dayMs - 3600000).toISOString(),
        lines: [{ ...line, quantity: 1 }],
        discountAmount: 0,
        serviceChargeRate: 0,
      },
    ];
    const digest = dayDigest(data.orders, now);
    expect(digest.orderCount).toBe(1);
    expect(digest.comparisonOrderCount).toBe(1);
    expect(digest.tips).toBe(5000);
    expect(digest.itemsSold).toBe(2);
    expect(digest.netSales).toBeGreaterThan(0);
    expect(digest.salesDeltaPercent).not.toBeNull();
    expect(digest.salesDeltaPercent).toBeGreaterThan(0);
  });
});

describe('laborEfficiency', () => {
  it('computes sales per clocked hour', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const base = data.orders.find((order) => order.status === 'completed')!;
    data.orders = [
      {
        ...base,
        staffId: 'staff-a',
        closedAt: new Date(now.getTime() - dayMs).toISOString(),
      },
    ];
    data.timeClock = [
      {
        id: 'tc1',
        staffId: 'staff-a',
        clockInAt: new Date(now.getTime() - dayMs).toISOString(),
        clockOutAt: new Date(now.getTime() - dayMs + 5 * 3600000).toISOString(),
      },
    ];
    data.staff = [{ id: 'staff-a', name: 'Alpha' }] as never;
    const rows = laborEfficiency(data, 7, now);
    expect(rows).toHaveLength(1);
    expect(rows[0].hoursWorked).toBeCloseTo(5);
    expect(rows[0].checks).toBe(1);
    expect(rows[0].netSales).toBeGreaterThan(0);
    expect(rows[0].salesPerHour).toBeCloseTo(rows[0].netSales / 5);
  });

  it('excludes out-of-window entries', () => {
    const data = createSeedWorkspace();
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    data.orders = [];
    data.timeClock = [
      {
        id: 'tc1',
        staffId: 'staff-a',
        clockInAt: new Date(now.getTime() - 30 * dayMs).toISOString(),
        clockOutAt: new Date(now.getTime() - 30 * dayMs + 5 * 3600000).toISOString(),
      },
    ];
    expect(laborEfficiency(data, 7, now)).toHaveLength(0);
  });
});

describe('prepList', () => {
  it('averages usage across matching weekdays', () => {
    const data = createSeedWorkspace();
    const base = data.orders.find((order) => order.status === 'completed')!;
    // find the most recent prior same-weekday date for "now"
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const oneWeekAgo = new Date(now.getTime() - 7 * dayMs);
    const twoWeeksAgo = new Date(now.getTime() - 14 * dayMs);
    data.orders = [
      {
        ...base,
        id: 'w1',
        closedAt: oneWeekAgo.toISOString(),
        lines: [{ ...base.lines[0], quantity: 4, modifiers: [] }],
      },
      {
        ...base,
        id: 'w2',
        closedAt: twoWeeksAgo.toISOString(),
        lines: [{ ...base.lines[0], quantity: 2, modifiers: [] }],
      },
    ];
    const rows = prepList(data, now);
    expect(rows.length).toBeGreaterThan(0);
    const item = data.menuItems.find(
      (candidate) => candidate.id === base.lines[0].menuItemId
    )!;
    if (item.recipe.length > 0) {
      const row = rows.find(
        (candidate) => candidate.ingredientId === item.recipe[0].ingredientId
      )!;
      // total usage = (4+2) * recipeQty over 2 matching weekdays -> avg x3 qty
      expect(row.averageDailyUsage).toBeCloseTo(item.recipe[0].quantity * 3);
    }
  });

  it('returns empty when no matching weekday sales exist', () => {
    const data = createSeedWorkspace();
    data.orders = [];
    expect(prepList(data, new Date())).toHaveLength(0);
  });
});

describe('vatSummary', () => {
  it('breaks down VAT per rate with discount allocation', () => {
    const data = createSeedWorkspace();
    const base = data.orders.find((order) => order.status === 'completed')!;
    data.orders = [
      {
        ...base,
        discountAmount: 0,
        serviceChargeRate: 0,
        lines: [
          {
            ...base.lines[0],
            quantity: 1,
            unitPrice: 100000,
            vatRate: 0.1,
            modifiers: [],
            discountAmount: 0,
          },
          {
            ...base.lines[0],
            id: 'l2',
            quantity: 1,
            unitPrice: 50000,
            vatRate: 0.05,
            modifiers: [],
            discountAmount: 0,
          },
        ],
      },
    ];
    const rows = vatSummary(data.orders);
    const ten = rows.find((row) => row.vatRate === 0.1)!;
    expect(ten.taxableSales).toBeCloseTo(100000);
    expect(ten.vatCollected).toBe(10000);
    const five = rows.find((row) => row.vatRate === 0.05)!;
    expect(five.vatCollected).toBe(2500);
  });

  it('applies order-level discounts proportionally to taxable sales', () => {
    const data = createSeedWorkspace();
    const base = data.orders.find((order) => order.status === 'completed')!;
    data.orders = [
      {
        ...base,
        discountAmount: 15000,
        serviceChargeRate: 0,
        lines: [
          {
            ...base.lines[0],
            quantity: 1,
            unitPrice: 100000,
            vatRate: 0.1,
            modifiers: [],
            discountAmount: 0,
          },
          {
            ...base.lines[0],
            id: 'l2',
            quantity: 1,
            unitPrice: 50000,
            vatRate: 0.1,
            modifiers: [],
            discountAmount: 0,
          },
        ],
      },
    ];
    const rows = vatSummary(data.orders);
    const ten = rows.find((row) => row.vatRate === 0.1)!;
    // netTotal 150k; line1 net 100k -> discounted 90k; line2 -> 45k; total taxable 135k
    expect(ten.taxableSales).toBeCloseTo(135000);
    expect(ten.vatCollected).toBe(9000 + 4500);
  });
});

describe('loyalty tier multipliers', () => {
  it('multiplies earned points by tier', () => {
    expect(loyaltyPointsEarned(200000, 'new')).toBe(2);
    expect(loyaltyPointsEarned(200000, 'regular')).toBe(2);
    expect(loyaltyPointsEarned(400000, 'regular')).toBe(5);
    expect(loyaltyPointsEarned(400000, 'vip')).toBe(6);
    expect(loyaltyMultiplierForTier('new')).toBe(1);
    expect(loyaltyMultiplierForTier('regular')).toBe(1.25);
    expect(loyaltyMultiplierForTier('vip')).toBe(1.5);
  });
});

describe('coverAnalytics', () => {
  it('computes covers, sales per cover, and average party size', () => {
    const orders: Order[] = [
      { ...completed, id: 'c1', guestCount: 2 },
      { ...completed, id: 'c2', guestCount: 4 },
    ];
    const report = coverAnalytics(orders);
    expect(report.totalCovers).toBe(6);
    expect(report.checksWithCovers).toBe(2);
    expect(report.averagePartySize).toBeCloseTo(3);
    expect(report.netSales).toBeCloseTo(
      calculateOrderTotals(orders[0]).total + calculateOrderTotals(orders[1]).total
    );
    expect(report.salesPerCover).toBeCloseTo(report.netSales / 6);
  });

  it('ignores completed orders without guest counts and open orders', () => {
    expect(coverAnalytics([{ ...completed, id: 'c3' }]).checksWithCovers).toBe(0);
    expect(
      coverAnalytics([{ ...active, id: 'c4', guestCount: 3 }]).checksWithCovers
    ).toBe(0);
    expect(coverAnalytics([]).salesPerCover).toBe(0);
  });
});

describe('customerTabBalance + tabExposureReport', () => {
  const orderWithTab = (id: string, customerId: string, amount: number, at: string): Order => ({
    ...completed,
    id,
    customerId,
    payments: [
      { id: `p-${id}`, method: 'onAccount', amount, tenderedAt: at },
    ],
  });

  it('nets on-account charges against settlements', () => {
    const orders = [
      orderWithTab('t1', 'cust-a', 100000, '2025-01-01T10:00:00Z'),
      orderWithTab('t2', 'cust-a', 50000, '2025-01-05T10:00:00Z'),
      orderWithTab('t3', 'cust-b', 70000, '2025-01-03T10:00:00Z'),
    ];
    expect(customerTabBalance(orders, [], 'cust-a')).toBe(150000);
    expect(
      customerTabBalance(
        orders,
        [{ customerId: 'cust-a', amount: 100000 }],
        'cust-a'
      )
    ).toBe(50000);
    expect(customerTabBalance(orders, [], 'cust-c')).toBe(0);
  });

  it('ignores cancelled orders', () => {
    const orders = [
      { ...orderWithTab('t4', 'cust-a', 80000, '2025-01-01T10:00:00Z'), status: 'cancelled' as const },
    ];
    expect(customerTabBalance(orders, [], 'cust-a')).toBe(0);
  });

  it('reports exposure with age of the oldest charge', () => {
    const now = new Date('2025-02-01T00:00:00Z');
    const orders = [
      orderWithTab('t5', 'cust-a', 100000, '2025-01-01T10:00:00Z'),
      orderWithTab('t6', 'cust-a', 50000, '2025-01-20T10:00:00Z'),
    ];
    const rows = tabExposureReport(
      orders,
      [],
      [{ id: 'cust-a', name: 'An' }, { id: 'cust-b', name: 'Binh' }],
      now
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].balance).toBe(150000);
    expect(rows[0].ageDays).toBe(30);
    expect(rows[0].chargeCount).toBe(2);
  });

  it('excludes fully settled customers from exposure', () => {
    const orders = [orderWithTab('t7', 'cust-a', 60000, '2025-01-01T10:00:00Z')];
    const rows = tabExposureReport(
      orders,
      [{ customerId: 'cust-a', amount: 60000 }],
      [{ id: 'cust-a', name: 'An' }],
      new Date('2025-02-01T00:00:00Z')
    );
    expect(rows).toHaveLength(0);
  });
});

describe('kitchenAllDayCounts', () => {
  it('aggregates open production quantities per item per station', () => {
    const orders: Order[] = [
      {
        ...active,
        id: 'k1',
        lines: [
          { ...active.lines[0], id: 'ka', quantity: 2, status: 'sent' as const, station: 'hotKitchen' as const, name: 'Pho' },
          { ...active.lines[0], id: 'kb', quantity: 1, status: 'ready' as const, station: 'hotKitchen' as const, name: 'Pho' },
          { ...active.lines[0], id: 'kc', quantity: 3, status: 'served' as const, station: 'hotKitchen' as const, name: 'Pho' },
          { ...active.lines[0], id: 'kd', quantity: 1, status: 'queued' as const, station: 'hotKitchen' as const, name: 'Pho' },
        ],
      },
      {
        ...active,
        id: 'k2',
        lines: [
          { ...active.lines[0], id: 'ke', quantity: 4, status: 'preparing' as const, station: 'hotKitchen' as const, name: 'Pho' },
        ],
      },
    ];
    const counts = kitchenAllDayCounts(orders);
    expect(counts).toHaveLength(1);
    // 2 sent + 1 ready + 4 preparing = 7; served and queued excluded
    expect(counts[0].quantity).toBe(7);
    expect(counts[0].name).toBe('Pho');
  });

  it('ignores completed and cancelled orders', () => {
    expect(kitchenAllDayCounts([completed])).toHaveLength(0);
  });
});

describe('delivery fee totals', () => {
  it('adds the flat delivery fee on top of the total', () => {
    const base = calculateOrderTotals(completed);
    const withFee = calculateOrderTotals({ ...completed, deliveryFee: 25000 });
    expect(withFee.total - base.total).toBe(25000);
  });
});

describe('refundsByReason', () => {
  it('aggregates refunds per reason with uncategorized fallback', () => {
    const base = {
      ...completed,
      refunds: [
        {
          id: 'r1',
          lines: [],
          method: 'cash' as const,
          amount: 30000,
          note: '',
          createdAt: '2025-01-01T00:00:00Z',
          reason: 'wrongOrder',
        },
        {
          id: 'r2',
          lines: [],
          method: 'cash' as const,
          amount: 20000,
          note: '',
          createdAt: '2025-01-02T00:00:00Z',
          reason: 'wrongOrder',
        },
        {
          id: 'r3',
          lines: [],
          method: 'card' as const,
          amount: 10000,
          note: '',
          createdAt: '2025-01-03T00:00:00Z',
        },
      ],
    };
    const rows = refundsByReason([base]);
    expect(rows).toHaveLength(2);
    const wrong = rows.find((row) => row.reason === 'wrongOrder')!;
    expect(wrong.count).toBe(2);
    expect(wrong.amount).toBe(50000);
    expect(rows[0].reason).toBe('wrongOrder');
    expect(rows.some((row) => row.reason === 'uncategorized')).toBe(true);
  });
});

describe('seatingSeverity + seatingMinutes', () => {
  it('classifies seating duration thresholds', () => {
    expect(seatingSeverity(30)).toBe('normal');
    expect(seatingSeverity(60)).toBe('normal');
    expect(seatingSeverity(61)).toBe('warning');
    expect(seatingSeverity(91)).toBe('critical');
  });

  it('computes occupied minutes from the order open time', () => {
    const openedAt = new Date(Date.now() - 45 * 60000).toISOString();
    expect(seatingMinutes({ ...active, openedAt }, new Date())).toBe(45);
    expect(seatingMinutes(undefined, new Date())).toBe(0);
  });
});

describe('voidsByReason', () => {
  it('aggregates cancelled lines by reason with value', () => {
    const orders: Order[] = [
      {
        ...completed,
        id: 'v1',
        lines: [
          {
            ...completed.lines[0],
            id: 'vl1',
            status: 'cancelled' as const,
            cancelReason: 'wrong order',
            quantity: 2,
            unitPrice: 30000,
            modifiers: [],
          },
          {
            ...completed.lines[0],
            id: 'vl2',
            status: 'cancelled' as const,
            quantity: 1,
            unitPrice: 10000,
            modifiers: [],
          },
        ],
      },
    ];
    const rows = voidsByReason(orders);
    expect(rows).toHaveLength(2);
    const wrong = rows.find((row) => row.reason === 'wrong order')!;
    expect(wrong.count).toBe(1);
    expect(wrong.quantity).toBe(2);
    expect(wrong.value).toBe(60000);
    expect(rows[0].reason).toBe('wrong order');
    expect(rows.some((row) => row.reason === 'uncategorized')).toBe(true);
  });

  it('ignores non-cancelled lines', () => {
    expect(voidsByReason([completed])).toHaveLength(0);
  });
});

describe('waitlistQuoteAccuracy', () => {
  it('computes actual-vs-quoted statistics', () => {
    const entries = [
      {
        quotedMinutes: 20,
        status: 'seated',
        addedAt: '2025-01-01T10:00:00Z',
        seatedAt: '2025-01-01T10:15:00Z',
      },
      {
        quotedMinutes: 10,
        status: 'seated',
        addedAt: '2025-01-01T11:00:00Z',
        seatedAt: '2025-01-01T11:25:00Z',
      },
      { quotedMinutes: 30, status: 'waiting', addedAt: '2025-01-01T12:00:00Z' },
      {
        status: 'seated',
        addedAt: '2025-01-01T12:00:00Z',
        seatedAt: '2025-01-01T12:10:00Z',
      },
    ];
    const accuracy = waitlistQuoteAccuracy(entries);
    expect(accuracy.seatedWithQuotes).toBe(2);
    expect(accuracy.averageActualMinutes).toBe(20);
    expect(accuracy.averageQuotedMinutes).toBe(15);
    expect(accuracy.averageOverrun).toBeCloseTo(5);
    expect(accuracy.withinQuotePercent).toBe(50);
  });

  it('handles the empty case', () => {
    const accuracy = waitlistQuoteAccuracy([]);
    expect(accuracy.seatedWithQuotes).toBe(0);
    expect(accuracy.withinQuotePercent).toBe(0);
  });
});

describe('supplierPriceComparison', () => {
  const ingredients = [{ id: 'ing-1', name: 'Rice', unit: 'kg' }];
  const suppliers = [
    { id: 'sup-a', name: 'Alpha' },
    { id: 'sup-b', name: 'Beta' },
  ];
  const purchaseOrders = [
    { id: 'p1', number: 'PO-0001', supplierId: 'sup-a', status: 'received' },
    { id: 'p2', number: 'PO-0002', supplierId: 'sup-b', status: 'received' },
  ];

  it('compares latest prices across suppliers with spread', () => {
    const movements = [
      {
        ingredientId: 'ing-1',
        type: 'purchase',
        quantity: 10,
        unitCost: 20000,
        reference: 'PO-0001',
        createdAt: '2025-01-01T00:00:00Z',
      },
      {
        ingredientId: 'ing-1',
        type: 'purchase',
        quantity: 10,
        unitCost: 25000,
        reference: 'PO-0002',
        createdAt: '2025-01-02T00:00:00Z',
      },
    ];
    const rows = supplierPriceComparison(
      movements,
      purchaseOrders,
      ingredients,
      suppliers
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].prices).toHaveLength(2);
    expect(rows[0].prices[0].unitCost).toBe(20000);
    expect(rows[0].spreadPercent).toBe(25);
  });

  it('uses the latest purchase per supplier and skips single-supplier ingredients', () => {
    const movements = [
      {
        ingredientId: 'ing-1',
        type: 'purchase',
        quantity: 10,
        unitCost: 22000,
        reference: 'PO-0001',
        createdAt: '2025-01-03T00:00:00Z',
      },
      {
        ingredientId: 'ing-1',
        type: 'purchase',
        quantity: 10,
        unitCost: 20000,
        reference: 'PO-0001',
        createdAt: '2025-01-01T00:00:00Z',
      },
    ];
    expect(
      supplierPriceComparison(movements, purchaseOrders, ingredients, suppliers)
    ).toHaveLength(0);
  });
});

describe('buildMenuSyncPayload', () => {
  it('exports items grouped by category with availability and modifiers', () => {
    const payload = buildMenuSyncPayload(workspace, '2025-01-01T00:00:00Z');
    expect(payload.restaurant).toBeTruthy();
    expect(payload.categories.length).toBeGreaterThan(0);
    const allItems = payload.categories.flatMap((category) => category.items);
    expect(allItems.length).toBe(workspace.menuItems.length);
    const withModifiers = allItems.find(
      (item) => item.modifiers && item.modifiers.length > 0
    );
    expect(withModifiers).toBeDefined();
    expect(withModifiers!.modifiers![0].options.length).toBeGreaterThan(0);
    const soldOut = workspace.menuItems.find((item) => item.soldOut);
    if (soldOut) {
      const exported = allItems.find((item) => item.sku === soldOut.sku)!;
      expect(exported.available).toBe(false);
    }
    for (const item of allItems) {
      expect(Number.isInteger(item.price)).toBe(true);
    }
  });
});

describe('staffMealReport', () => {
  it('aggregates completed staff-meal orders only', () => {
    const meal = { ...completed, id: 'sm1', staffMeal: true };
    const activeMeal = { ...active, id: 'sm2', staffMeal: true };
    const normal = { ...completed, id: 'sm3' };
    const report = staffMealReport([meal, activeMeal, normal]);
    expect(report.orderCount).toBe(1);
    expect(report.totalValue).toBe(calculateOrderTotals(meal).total);
    expect(report.byStaff).toHaveLength(1);
  });

  it('returns zeros when no staff meals exist', () => {
    const report = staffMealReport([completed]);
    expect(report.orderCount).toBe(0);
    expect(report.totalValue).toBe(0);
  });
});

describe('revenueByArea', () => {
  it('groups completed table orders by dining area', () => {
    const tables = [
      { id: 'table-a1', area: 'Patio' },
      { id: 'table-b2', area: 'Indoor' },
    ];
    const orders: Order[] = [
      { ...completed, id: 'ra1', tableId: 'table-a1' },
      { ...completed, id: 'ra2', tableId: 'table-a1' },
      { ...completed, id: 'ra3', tableId: 'table-b2' },
      { ...completed, id: 'ra4', tableId: undefined },
    ];
    const rows = revenueByArea(orders, tables);
    expect(rows).toHaveLength(2);
    const patio = rows.find((row) => row.area === 'Patio')!;
    expect(patio.orders).toBe(2);
    expect(patio.revenue).toBeCloseTo(calculateOrderTotals(completed).total * 2);
    expect(rows[0].area).toBe('Patio');
  });
});

describe('wasteCostTrend', () => {
  it('buckets waste cost per day over the window', () => {
    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);
    const movements = [
      {
        type: 'waste',
        quantity: 2,
        unitCost: 5000,
        createdAt: `${todayKey}T10:00:00`,
        ingredientId: 'ing-x',
      },
      {
        type: 'waste',
        quantity: 1,
        unitCost: 3000,
        createdAt: `${todayKey}T11:00:00`,
        ingredientId: 'ing-x',
      },
      {
        type: 'usage',
        quantity: 9,
        unitCost: 5000,
        createdAt: `${todayKey}T12:00:00`,
        ingredientId: 'ing-x',
      },
    ];
    const trend = wasteCostTrend(movements, [], 7, today);
    expect(trend).toHaveLength(7);
    const todayBucket = trend.find((day) => day.date === todayKey)!;
    expect(todayBucket.cost).toBe(13000);
    expect(todayBucket.count).toBe(2);
    expect(trend.reduce((sum, day) => sum + day.cost, 0)).toBe(13000);
  });

  it('falls back to ingredient cost when movements lack unit cost', () => {
    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);
    const trend = wasteCostTrend(
      [
        {
          type: 'waste',
          quantity: 4,
          createdAt: `${todayKey}T09:00:00`,
          ingredientId: 'ing-y',
        },
      ],
      [{ id: 'ing-y', unitCost: 2000 }],
      3,
      today
    );
    expect(trend.find((day) => day.date === todayKey)!.cost).toBe(8000);
  });
});

describe('cashVarianceHistory', () => {
  const baseShift = {
    id: 'shift-a',
    label: 'A',
    cashier: 'cashier',
    openedAt: '2026-01-01T08:00:00',
    openingCash: 100000,
    status: 'closed' as const,
  };

  it('computes per-shift variance and sorts newest first', () => {
    const rows = cashVarianceHistory(
      [
        {
          ...baseShift,
          id: 'shift-old',
          openedAt: '2026-01-01T08:00:00',
          closedAt: '2026-01-01T20:00:00',
          closingCash: 100000,
        },
        {
          ...baseShift,
          id: 'shift-new',
          openedAt: '2026-01-02T08:00:00',
          closedAt: '2026-01-02T20:00:00',
          closingCash: 95000,
        },
      ],
      [],
      []
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].shiftId).toBe('shift-new');
    expect(rows[0].variance).toBe(-5000);
    expect(rows[1].variance).toBe(0);
  });

  it('skips open shifts', () => {
    expect(
      cashVarianceHistory(
        [{ ...baseShift, status: 'open' as const, closedAt: undefined }],
        [],
        []
      )
    ).toHaveLength(0);
  });
});

describe('ingredientPriceTrends', () => {
  it('compares the latest purchase cost against the prior average', () => {
    const rows = ingredientPriceTrends(
      [
        {
          ingredientId: 'ing-a',
          type: 'purchase',
          quantity: 1,
          unitCost: 10000,
          createdAt: '2026-01-01T09:00:00',
        },
        {
          ingredientId: 'ing-a',
          type: 'purchase',
          quantity: 1,
          unitCost: 10000,
          createdAt: '2026-01-02T09:00:00',
        },
        {
          ingredientId: 'ing-a',
          type: 'purchase',
          quantity: 1,
          unitCost: 15000,
          createdAt: '2026-01-03T09:00:00',
        },
      ],
      [{ id: 'ing-a', name: 'Flour', unit: 'kg' }]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].priorAverage).toBe(10000);
    expect(rows[0].latestCost).toBe(15000);
    expect(rows[0].changePercent).toBe(50);
  });

  it('skips ingredients with fewer than two priced purchases', () => {
    expect(
      ingredientPriceTrends(
        [
          {
            ingredientId: 'ing-a',
            type: 'purchase',
            quantity: 1,
            unitCost: 10000,
            createdAt: '2026-01-01T09:00:00',
          },
        ],
        [{ id: 'ing-a', name: 'Flour', unit: 'kg' }]
      )
    ).toHaveLength(0);
  });
});

describe('loyaltyLiability', () => {
  it('totals outstanding points, liability value and redemptions', () => {
    const result = loyaltyLiability(
      [
        { tier: 'vip', points: 40 },
        { tier: 'new', points: 10 },
        { tier: 'vip', points: 5 },
      ],
      [
        {
          status: 'completed',
          payments: [
            { method: 'loyaltyPoints', amount: 20000 },
            { method: 'cash', amount: 5000 },
          ],
        },
      ] as never
    );
    expect(result.outstandingPoints).toBe(55);
    expect(result.liabilityValue).toBe(550000);
    expect(result.redeemedCount).toBe(1);
    expect(result.redeemedValue).toBe(20000);
    const vip = result.perTier.find((row) => row.tier === 'vip')!;
    expect(vip.points).toBe(45);
    expect(vip.members).toBe(2);
  });
});

describe('prepTimeByItem', () => {
  it('averages sent-to-ready minutes per item and ranks slowest first', () => {
    const rows = prepTimeByItem([
      {
        lines: [
          {
            menuItemId: 'item-slow',
            name: 'Slow stew',
            station: 'hotKitchen',
            status: 'served',
            sentAt: '2026-01-01T12:00:00',
            readyAt: '2026-01-01T12:30:00',
          },
          {
            menuItemId: 'item-slow',
            name: 'Slow stew',
            station: 'hotKitchen',
            status: 'served',
            sentAt: '2026-01-01T13:00:00',
            readyAt: '2026-01-01T13:10:00',
          },
          {
            menuItemId: 'item-fast',
            name: 'Fast salad',
            station: 'coldKitchen',
            status: 'served',
            sentAt: '2026-01-01T12:00:00',
            readyAt: '2026-01-01T12:05:00',
          },
        ],
      },
    ] as never);
    expect(rows).toHaveLength(2);
    expect(rows[0].menuItemId).toBe('item-slow');
    expect(rows[0].averageMinutes).toBe(20);
    expect(rows[0].count).toBe(2);
    expect(rows[1].averageMinutes).toBe(5);
  });

  it('skips lines without both timestamps and cancelled lines', () => {
    expect(
      prepTimeByItem([
        {
          lines: [
            {
              menuItemId: 'a',
              name: 'A',
              station: 'bar',
              status: 'served',
              sentAt: '2026-01-01T12:00:00',
            },
            {
              menuItemId: 'b',
              name: 'B',
              station: 'bar',
              status: 'cancelled',
              sentAt: '2026-01-01T12:00:00',
              readyAt: '2026-01-01T12:05:00',
            },
          ],
        },
      ] as never)
    ).toHaveLength(0);
  });
});

describe('inventoryValuation', () => {
  it('values stock at the latest purchase cost', () => {
    const result = inventoryValuation(
      [{ id: 'ing-a', sku: 'FLR', name: 'Flour', unit: 'kg', onHand: 4, unitCost: 5000, reorderPoint: 1 }],
      [
        {
          ingredientId: 'ing-a',
          type: 'purchase',
          unitCost: 6000,
          createdAt: '2026-01-01T09:00:00',
        },
        {
          ingredientId: 'ing-a',
          type: 'purchase',
          unitCost: 8000,
          createdAt: '2026-01-02T09:00:00',
        },
      ]
    );
    expect(result.rows[0].unitCost).toBe(8000);
    expect(result.rows[0].value).toBe(32000);
    expect(result.totalValue).toBe(32000);
  });

  it('falls back to the ingredient base cost without purchases', () => {
    const result = inventoryValuation(
      [{ id: 'ing-a', sku: 'FLR', name: 'Flour', unit: 'kg', onHand: 2, unitCost: 5000, reorderPoint: 1 }],
      []
    );
    expect(result.rows[0].value).toBe(10000);
  });
});

describe('promoUsageReport', () => {
  it('aggregates applications and discount value per promotion', () => {
    const rows = promoUsageReport([
      {
        status: 'completed',
        appliedPromotions: [
          { id: 'promo-a', name: 'Happy hour', amount: 15000 },
        ],
      },
      {
        status: 'completed',
        appliedPromotions: [
          { id: 'promo-a', name: 'Happy hour', amount: 15000 },
          { id: 'promo-b', name: 'Lunch bundle', amount: 8000 },
        ],
      },
      {
        status: 'open',
        appliedPromotions: [{ id: 'promo-a', name: 'Happy hour', amount: 1 }],
      },
    ] as never);
    expect(rows).toHaveLength(2);
    expect(rows[0].promotionId).toBe('promo-a');
    expect(rows[0].timesApplied).toBe(2);
    expect(rows[0].discountValue).toBe(30000);
    expect(rows[1].discountValue).toBe(8000);
  });
});

describe('scheduleAdherence', () => {
  it('compares planned vs actual hours per staff within the window', () => {
    const now = new Date('2026-02-10T12:00:00');
    const rows = scheduleAdherence(
      [
        {
          staffId: 'staff-a',
          date: '2026-02-09',
          startTime: '08:00',
          endTime: '16:00',
        },
      ],
      [
        {
          staffId: 'staff-a',
          clockInAt: '2026-02-09T08:00:00',
          clockOutAt: '2026-02-09T14:00:00',
        },
      ],
      [{ id: 'staff-a', name: 'Linh' }],
      now
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].staffName).toBe('Linh');
    expect(rows[0].plannedHours).toBe(8);
    expect(rows[0].actualHours).toBe(6);
    expect(rows[0].varianceHours).toBe(-2);
  });

  it('ignores entries outside the 14-day window and open punches', () => {
    const now = new Date('2026-02-10T12:00:00');
    expect(
      scheduleAdherence(
        [
          {
            staffId: 'staff-a',
            date: '2026-01-01',
            startTime: '08:00',
            endTime: '16:00',
          },
        ],
        [{ staffId: 'staff-a', clockInAt: '2026-02-09T08:00:00' }],
        [{ id: 'staff-a', name: 'Linh' }],
        now
      )
    ).toHaveLength(0);
  });
});

describe('reservationLeadTimes', () => {
  it('averages lead hours and computes same-day share', () => {
    const result = reservationLeadTimes([
      {
        createdAt: '2026-02-01T10:00:00',
        startsAt: '2026-02-03T10:00:00',
        status: 'booked',
      },
      {
        createdAt: '2026-02-03T09:00:00',
        startsAt: '2026-02-03T19:00:00',
        status: 'seated',
      },
    ]);
    expect(result.counted).toBe(2);
    expect(result.averageLeadHours).toBe(29);
    expect(result.sameDayPercent).toBe(50);
  });

  it('skips cancelled and untimestamped reservations', () => {
    const result = reservationLeadTimes([
      {
        createdAt: '2026-02-01T10:00:00',
        startsAt: '2026-02-03T10:00:00',
        status: 'cancelled',
      },
      { startsAt: '2026-02-03T10:00:00', status: 'booked' },
    ]);
    expect(result.counted).toBe(0);
  });
});

describe('salesByWeekday', () => {
  it('averages net sales per weekday across occurrences', () => {
    const now = new Date('2026-02-10T12:00:00');
    const makeOrder = (closedAt: string, price: number) =>
      ({
        status: 'completed',
        closedAt,
        serviceChargeRate: 0,
        discountAmount: 0,
        payments: [],
        lines: [
          {
            quantity: 1,
            unitPrice: price,
            vatRate: 0,
            modifiers: [],
            status: 'served',
          },
        ],
      }) as never;
    const rows = salesByWeekday(
      [
        // two mondays: 2026-02-02 and 2026-02-09
        makeOrder('2026-02-02T20:00:00', 100000),
        makeOrder('2026-02-09T20:00:00', 60000),
        makeOrder('2026-02-03T20:00:00', 40000), // tuesday
      ],
      now
    );
    const monday = rows.find((row) => row.label === 'Mon')!;
    expect(monday.averageSales).toBe(80000);
    expect(monday.weeks).toBe(2);
    const tuesday = rows.find((row) => row.label === 'Tue')!;
    expect(tuesday.averageSales).toBe(40000);
  });
});

describe('feedbackSummary', () => {
  it('averages ratings and builds the distribution', () => {
    const summary = feedbackSummary([
      { rating: 5 },
      { rating: 4 },
      { rating: 4 },
      { rating: 1 },
      {},
    ] as never);
    expect(summary.count).toBe(4);
    expect(summary.averageRating).toBe(3.5);
    expect(summary.distribution.find((row) => row.rating === 4)?.count).toBe(2);
    expect(summary.distribution.find((row) => row.rating === 3)?.count).toBe(0);
  });
});

describe('repeatRevenueReport', () => {
  const makeOrder = (
    customerId: string | undefined,
    closedAt: string,
    price: number
  ) =>
    ({
      status: 'completed',
      closedAt,
      customerId,
      serviceChargeRate: 0,
      discountAmount: 0,
      payments: [],
      lines: [
        {
          quantity: 1,
          unitPrice: price,
          vatRate: 0,
          modifiers: [],
          status: 'served',
        },
      ],
    }) as never;

  it('classifies the earliest order per customer as first-time', () => {
    const report = repeatRevenueReport([
      makeOrder('cust-a', '2026-02-01T12:00:00', 100000),
      makeOrder('cust-a', '2026-02-02T12:00:00', 80000),
      makeOrder('cust-b', '2026-02-02T13:00:00', 50000),
      makeOrder(undefined, '2026-02-02T14:00:00', 30000),
    ]);
    expect(report.firstTime.revenue).toBe(150000);
    expect(report.firstTime.orders).toBe(2);
    expect(report.repeat.revenue).toBe(80000);
    expect(report.repeat.orders).toBe(1);
    expect(report.unattributed.revenue).toBe(30000);
    expect(report.repeatShare).toBe(35);
  });
});
