import { describe, expect, it } from 'vitest';

import {
  applyIngredientUsage,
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
} from './pos';
import { createSeedWorkspace } from './seed';
import type { Order } from './types';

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
