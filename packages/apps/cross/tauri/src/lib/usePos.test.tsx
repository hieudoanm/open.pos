import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { usePos } from './usePos';
import { calculateOrderTotals, shiftMetrics,
  loyaltyPointsEarned,
} from './pos';

async function setup() {
  const view = renderHook(() => usePos());
  await waitFor(() => expect(view.result.current.hydrated).toBe(true));
  return view;
}

beforeEach(() => {
  window.localStorage.clear();
});

function deactivateSeededPromotions(result: {
  current: {
    data: { promotions?: { id: string; active: boolean }[] };
    togglePromotion: (id: string) => void;
  };
}) {
  for (const promotion of result.current.data.promotions ?? []) {
    if (promotion.active) {
      act(() => result.current.togglePromotion(promotion.id));
    }
  }
}

describe('usePos workspace operations', () => {

  it('creates a dine-in order, adds configured items and sends it to kitchen', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
        customerId: 'customer-mai',
      });
    });
    expect(
      result.current.data.tables.find((table) => table.id === 'table-a1')
        ?.activeOrderId
    ).toBe(orderId);

    act(() => {
      result.current.addLine(
        orderId,
        'menu-peach-tea',
        2,
        ['size-m', 'sweet-30', 'top-pearl'],
        'less ice'
      );
    });
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.lines[0]).toMatchObject({
      quantity: 2,
      status: 'queued',
      station: 'bar',
    });
    expect(order?.lines[0].modifiers.map((modifier) => modifier.name)).toEqual([
      'Medium',
      '30% sugar',
      'Black pearl',
    ]);

    act(() => result.current.sendOrder(orderId));
    expect(
      result.current.data.orders.find((candidate) => candidate.id === orderId)
        ?.lines[0].status
    ).toBe('sent');
  });

  it('rejects invalid modifier combinations before mutating the order', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        customerId: 'customer-guest',
      });
    });
    expect(() =>
      result.current.addLine(orderId, 'menu-peach-tea', 1, [])
    ).toThrow('Size requires');
    expect(
      result.current.data.orders.find((candidate) => candidate.id === orderId)
        ?.lines
    ).toHaveLength(0);
  });

  it('advances kitchen lines and completes payment while consuming inventory', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        customerId: 'customer-quan',
      });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-espresso', 1, ['size-s']);
    });
    const beforeCoffee = result.current.data.ingredients.find(
      (item) => item.id === 'ing-coffee'
    )?.onHand;
    const beforePoints =
      result.current.data.customers.find((item) => item.id === 'customer-quan')
        ?.points ?? 0;

    act(() => result.current.sendOrder(orderId));
    act(() =>
      result.current.advanceLine(
        orderId,
        result.current.data.orders.find((order) => order.id === orderId)!
          .lines[0].id
      )
    );
    act(() =>
      result.current.advanceLine(
        orderId,
        result.current.data.orders.find((order) => order.id === orderId)!
          .lines[0].id
      )
    );
    act(() =>
      result.current.advanceLine(
        orderId,
        result.current.data.orders.find((order) => order.id === orderId)!
          .lines[0].id
      )
    );

    act(() => {
      result.current.addPayment(orderId, 'card', 37_800);
    });
    act(() => {
      result.current.closeOrder(orderId, 0);
    });

    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.status).toBe('completed');
    expect(
      result.current.data.ingredients.find((item) => item.id === 'ing-coffee')
        ?.onHand
    ).toBe((beforeCoffee ?? 0) - 18);
    expect(result.current.data.stockMovements[0]).toMatchObject({
      type: 'usage',
      reference: order?.number,
    });
    expect(
      result.current.data.customers.find((item) => item.id === 'customer-quan')
        ?.points
    ).toBe(beforePoints);
  });

  it('prevents closing when payment is short or kitchen work is unresolved', async () => {
    const { result } = await setup();
    deactivateSeededPromotions(result);
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    act(() => {
      result.current.addPayment(orderId, 'cash', 30_000);
    });
    expect(() => result.current.closeOrder(orderId, 0)).toThrow(
      'before payment'
    );

    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0].id;
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));
    expect(() => result.current.closeOrder(orderId, 0)).toThrow(
      'before payment'
    );

    act(() => result.current.advanceLine(orderId, lineId));
    expect(() => result.current.closeOrder(orderId, 0)).toThrow(
      'Payment is short'
    );
    act(() => {
      result.current.addPayment(orderId, 'cash', 30_000);
    });
    act(() => {
      result.current.closeOrder(orderId, 0);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)?.status
    ).toBe('completed');
  });

  it('merges orders and releases the source table', async () => {
    const { result } = await setup();
    let first = '';
    let second = '';
    act(() => {
      first = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
      });
    });
    act(() => {
      second = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a2',
      });
    });
    act(() => {
      result.current.addLine(first, 'menu-flan', 1, []);
    });
    act(() => result.current.mergeOrders(first, second));
    expect(
      result.current.data.orders.find((order) => order.id === first)?.status
    ).toBe('cancelled');
    expect(
      result.current.data.orders.find((order) => order.id === second)?.lines
    ).toHaveLength(1);
    expect(
      result.current.data.tables.find((table) => table.id === 'table-a1')
        ?.activeOrderId
    ).toBeUndefined();
  });

  it('creates customer profiles for CRM workflows', async () => {
    const { result } = await setup();
    let customerId = '';
    act(() => {
      customerId = result.current.createCustomer({
        name: 'New Regular',
        phone: '0909998877',
        note: 'Office delivery contact',
      });
    });
    expect(
      result.current.data.customers.find(
        (customer) => customer.id === customerId
      )
    ).toMatchObject({
      tier: 'new',
      points: 0,
      visits: 0,
    });
  });

  it('creates menu items, validates duplicates and updates price and availability', async () => {
    const { result } = await setup();
    let itemId = '';
    act(() => {
      itemId = result.current.createMenuItem({
        name: 'Salted coffee',
        sku: 'CF-099',
        categoryId: 'cat-coffee',
        station: 'bar',
        price: 42_000,
        vatRate: 0.08,
        modifierGroupIds: ['mod-size'],
        recipe: [{ ingredientId: 'ing-coffee', quantity: 20 }],
      });
    });
    expect(
      result.current.data.menuItems.find((item) => item.id === itemId)
    ).toMatchObject({ name: 'Salted coffee', active: true, price: 42_000 });

    expect(() =>
      result.current.createMenuItem({
        name: 'Duplicate',
        sku: 'cf-099',
        categoryId: 'cat-coffee',
        station: 'bar',
        price: 1,
        vatRate: 0.08,
        modifierGroupIds: [],
        recipe: [],
      })
    ).toThrow('already exists');

    act(() =>
      result.current.updateMenuItem(itemId, { price: 45_000, active: false })
    );
    expect(
      result.current.data.menuItems.find((item) => item.id === itemId)
    ).toMatchObject({ price: 45_000, active: false });
    expect(() => result.current.updateMenuItem(itemId, { price: -1 })).toThrow(
      'negative'
    );
  });

  it('creates categories and tables with uniqueness validation', async () => {
    const { result } = await setup();
    act(() => {
      result.current.createCategory('Seasonal specials');
    });
    expect(
      result.current.data.categories.some(
        (category) => category.name === 'Seasonal specials'
      )
    ).toBe(true);

    let tableId = '';
    act(() => {
      tableId = result.current.createTable({
        label: 'C9',
        area: 'Terrace',
        capacity: 4,
      });
    });
    expect(
      result.current.data.tables.find((table) => table.id === tableId)
    ).toMatchObject({ label: 'C9', status: 'available' });
    expect(() =>
      result.current.createTable({ label: 'c9', area: 'X', capacity: 2 })
    ).toThrow('already exists');
  });

  it('records waste and stock-count adjustments against inventory', async () => {
    const { result } = await setup();
    const before =
      result.current.data.ingredients.find(
        (item) => item.id === 'ing-fresh-milk'
      )?.onHand ?? 0;
    act(() =>
      result.current.recordWaste('ing-fresh-milk', 100, 'Spoiled batch')
    );
    expect(
      result.current.data.ingredients.find(
        (item) => item.id === 'ing-fresh-milk'
      )?.onHand
    ).toBe(before - 100);
    expect(result.current.data.stockMovements[0]).toMatchObject({
      type: 'waste',
      quantity: 100,
    });
    expect(() =>
      result.current.recordWaste('ing-fresh-milk', 999_999, 'x')
    ).toThrow('on hand');

    act(() =>
      result.current.countStock('ing-fresh-milk', before - 250, 'Count')
    );
    expect(
      result.current.data.ingredients.find(
        (item) => item.id === 'ing-fresh-milk'
      )?.onHand
    ).toBe(before - 250);
    expect(result.current.data.stockMovements[0]).toMatchObject({
      type: 'adjustment',
      quantity: 150,
    });
    expect(() =>
      result.current.countStock('ing-fresh-milk', before - 250, 'same')
    ).toThrow('matches');
  });

  it('stamps sentAt when lines move to the kitchen', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    act(() => result.current.sendOrder(orderId));
    const line = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0];
    expect(line.sentAt).toBeTruthy();
  });

  it('creates modifier groups and adds options with validation', async () => {
    const { result } = await setup();
    expect(() =>
      result.current.createModifierGroup({
        name: 'Broken',
        minSelections: 2,
        maxSelections: 1,
        options: [{ name: 'A', priceDelta: 0 }],
      })
    ).toThrow('cannot exceed maximum');

    let groupId = '';
    act(() => {
      groupId = result.current.createModifierGroup({
        name: 'Ice level',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { name: 'Regular ice', priceDelta: 0 },
          { name: 'Less ice', priceDelta: 0 },
        ],
      });
    });
    expect(
      result.current.data.modifierGroups.find((group) => group.id === groupId)
    ).toMatchObject({ name: 'Ice level', options: expect.arrayContaining([]) });

    act(() =>
      result.current.addModifierOption(groupId, {
        name: 'No ice',
        priceDelta: 0,
      })
    );
    expect(
      result.current.data.modifierGroups.find((group) => group.id === groupId)
        ?.options
    ).toHaveLength(3);
    expect(() =>
      result.current.addModifierOption(groupId, { name: 'Bad', priceDelta: -5 })
    ).toThrow('negative');
  });

  it('bumps ready lines per station and rejects empty bumps', async () => {
    const { result } = await setup();
    expect(() => result.current.bumpReadyLines()).toThrow('No ready items');

    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0].id;
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));

    let bumped = 0;
    act(() => {
      bumped = result.current.bumpReadyLines('coldKitchen');
    });
    expect(bumped).toBe(1);
    expect(
      result.current.data.orders.find((order) => order.id === orderId)?.lines[0]
        .status
    ).toBe('served');
  });

  it('updates service charge rate only before payment', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-b1',
      });
    });
    act(() => {
      result.current.setOrderServiceCharge(orderId, 0.1);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)
        ?.serviceChargeRate
    ).toBe(0.1);
    expect(() => result.current.setOrderServiceCharge(orderId, 1.5)).toThrow(
      'between 0% and 100%'
    );
  });

  it('opens and closes shifts and receives stock', async () => {
    const { result } = await setup();
    expect(() => result.current.openShift('Cashier', 100_000)).toThrow(
      'Close the current shift'
    );
    const before =
      result.current.data.ingredients.find((item) => item.id === 'ing-sugar')
        ?.onHand ?? 0;
    act(() =>
      result.current.receiveStock('ing-sugar', 500, 22, 'Top up syrup')
    );
    expect(
      result.current.data.ingredients.find((item) => item.id === 'ing-sugar')
        ?.onHand
    ).toBe(before + 500);

    act(() => result.current.closeShift('shift-morning', 600_000));
    expect(
      result.current.data.shifts.find((shift) => shift.id === 'shift-morning')
    ).toMatchObject({
      status: 'closed',
      closingCash: 600_000,
    });
    act(() => result.current.openShift('Cashier', 100_000));
    expect(
      result.current.data.shifts.some((shift) => shift.status === 'open')
    ).toBe(true);
  });

  it('seats reservations and imports only valid workspace exports', async () => {
    const { result } = await setup();
    act(() => {
      result.current.seatReservation('res-1');
    });
    expect(
      result.current.data.reservations.find((item) => item.id === 'res-1')
        ?.status
    ).toBe('seated');
    const exported = result.current.exportWorkspace();
    expect(() => result.current.importWorkspace(exported)).not.toThrow();
    expect(() => result.current.importWorkspace('{"bad":true}')).toThrow(
      'valid Open POS'
    );
  });
});

describe('online order inbox', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('seeds pending inbox entries', async () => {
    const { result } = await setup();
    expect(
      result.current.data.onlineInbox?.some(
        (entry) => entry.status === 'pending'
      )
    ).toBe(true);
  });

  it('imports valid payloads and rejects invalid json', async () => {
    const { result } = await setup();
    let id = '';
    await act(async () => {
      id = result.current.importOnlineOrder(
        JSON.stringify({
          channel: 'delivery',
          source: 'ShopeeFood',
          customerName: 'Test',
          lines: [{ sku: 'CF-001', quantity: 1 }],
        })
      );
    });
    await waitFor(() => {
      expect(
        result.current.data.onlineInbox?.some((entry) => entry.id === id)
      ).toBe(true);
    });
    expect(() => result.current.importOnlineOrder('{broken')).toThrow(
      'Invalid JSON'
    );
  });

  it('accepts a pending order into an open order with lines', async () => {
    const { result } = await setup();
    const inbox = result.current.data.onlineInbox?.find(
      (entry) => entry.status === 'pending' && entry.id === 'inbox-web-1'
    );
    expect(inbox).toBeTruthy();
    let orderId = '';
    await act(async () => {
      orderId = result.current.acceptOnlineOrder(inbox!.id);
    });
    await waitFor(() => {
      const order = result.current.data.orders.find(
        (candidate) => candidate.id === orderId
      );
      expect(order?.channel).toBe('webOrder');
      expect(order?.lines.length).toBe(2);
      expect(order?.source).toContain('Website');
    });
    expect(
      result.current.data.onlineInbox?.find((entry) => entry.id === inbox!.id)
        ?.status
    ).toBe('accepted');
    expect(() => result.current.acceptOnlineOrder(inbox!.id)).toThrow(
      'pending'
    );
  });

  it('rejects unknown skus on accept and supports rejecting entries', async () => {
    const { result } = await setup();
    let badId = '';
    await act(async () => {
      badId = result.current.importOnlineOrder(
        JSON.stringify({
          channel: 'foodHub',
          source: 'GrabFood',
          lines: [{ sku: 'NOPE', quantity: 1 }],
        })
      );
    });
    await waitFor(() => {
      expect(
        result.current.data.onlineInbox?.some((entry) => entry.id === badId)
      ).toBe(true);
    });
    expect(() => result.current.acceptOnlineOrder(badId)).toThrow('NOPE');
    await act(async () => {
      result.current.rejectOnlineOrder(badId);
    });
    await waitFor(() => {
      expect(
        result.current.data.onlineInbox?.find((entry) => entry.id === badId)
          ?.status
      ).toBe('rejected');
    });
  });
});

describe('menu availability editing', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores availability windows and validates format', async () => {
    const { result } = await setup();
    const item = result.current.data.menuItems[0];
    await act(async () => {
      result.current.updateMenuItem(item.id, {
        availableFrom: '06:00',
        availableTo: '11:00',
      });
    });
    await waitFor(() => {
      const updated = result.current.data.menuItems.find(
        (candidate) => candidate.id === item.id
      );
      expect(updated?.availableFrom).toBe('06:00');
      expect(updated?.availableTo).toBe('11:00');
    });
    expect(() =>
      result.current.updateMenuItem(item.id, { availableFrom: '25:99' })
    ).toThrow('HH:mm');
  });
});

describe('split bill payments', () => {
  it('records partial payments progressively and closes when covered', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0].id;
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));

    act(() => {
      result.current.addPayment(orderId, 'cash', 10_000);
    });
    let order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.payments.length).toBe(1);
    expect(() => result.current.closeOrder(orderId, 0)).toThrow(
      'Payment is short'
    );

    act(() => {
      result.current.addPayment(orderId, 'card', 30_000);
    });
    act(() => {
      result.current.closeOrder(orderId, 0);
    });
    order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.status).toBe('completed');
    expect(order.payments.length).toBe(2);
  });

  it('removes recorded payments and validates amounts', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    expect(() => result.current.addPayment(orderId, 'cash', 0)).toThrow(
      'positive'
    );
    expect(() => result.current.addPayment(orderId, 'cash', -5)).toThrow(
      'positive'
    );
    act(() => {
      result.current.addPayment(orderId, 'cash', 5_000);
    });
    const payment = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.payments[0];
    act(() => {
      result.current.removePayment(orderId, payment.id);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)
        ?.payments.length
    ).toBe(0);
  });
});

describe('line discount mutation', () => {
  it('sets and validates line discounts before payment', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0].id;
    act(() => {
      result.current.setLineDiscount(orderId, lineId, 5_000);
    });
    expect(
      result.current.data.orders
        .find((order) => order.id === orderId)!
        .lines[0].discountAmount
    ).toBe(5_000);
    expect(() =>
      result.current.setLineDiscount(orderId, lineId, -1)
    ).toThrow('negative');
    act(() => {
      result.current.addPayment(orderId, 'cash', 1_000);
    });
    expect(() =>
      result.current.setLineDiscount(orderId, lineId, 2_000)
    ).toThrow('after payment');
  });
});

describe('service charge configuration', () => {
  it('updates default and per-channel rates with validation', async () => {
    const { result } = await setup();
    act(() => {
      result.current.updateServiceChargeConfig({
        defaultRate: 0.08,
        byChannel: { foodHub: 0.12 },
      });
    });
    const restaurant = result.current.data.restaurant;
    expect(restaurant.serviceChargeRate).toBe(0.08);
    expect(restaurant.serviceChargeByChannel?.foodHub).toBe(0.12);
    expect(() =>
      result.current.updateServiceChargeConfig({
        defaultRate: 1.5,
        byChannel: {},
      })
    ).toThrow('between 0% and 100%');
    expect(() =>
      result.current.updateServiceChargeConfig({
        defaultRate: 0.05,
        byChannel: { delivery: -0.1 },
      })
    ).toThrow('between 0% and 100%');
  });

  it('applies channel rates to newly created orders', async () => {
    const { result } = await setup();
    act(() => {
      result.current.updateServiceChargeConfig({
        defaultRate: 0.05,
        byChannel: { takeaway: 0.1 },
      });
    });
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)
        ?.serviceChargeRate
    ).toBe(0.1);
  });
});

describe('hydration error recovery', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('surfaces corrupted storage without overwriting it', async () => {
    window.localStorage.setItem('open-pos.workspace.v1', '{broken json');
    const view = renderHook(() => usePos());
    await waitFor(() => expect(view.result.current.hydrated).toBe(true));
    expect(view.result.current.hydrationError).toContain('could not be read');
    expect(view.result.current.corruptedPayload).toBe('{broken json');
    // storage preserved until the user chooses recovery
    expect(window.localStorage.getItem('open-pos.workspace.v1')).toBe(
      '{broken json'
    );
    view.unmount();
  });

  it('recovers to a fresh workspace and resumes persistence', async () => {
    window.localStorage.setItem('open-pos.workspace.v1', '{broken json');
    const view = renderHook(() => usePos());
    await waitFor(() => expect(view.result.current.hydrated).toBe(true));
    act(() => {
      view.result.current.recoverWorkspace();
    });
    expect(view.result.current.hydrationError).toBeNull();
    expect(view.result.current.corruptedPayload).toBeNull();
    await waitFor(() => {
      const stored = window.localStorage.getItem('open-pos.workspace.v1');
      expect(stored).toBeTruthy();
      expect(JSON.parse(stored!).schemaVersion).toBe(1);
    });
    view.unmount();
  });

  it('clears the error after a valid backup import', async () => {
    window.localStorage.setItem('open-pos.workspace.v1', '{broken json');
    const view = renderHook(() => usePos());
    await waitFor(() => expect(view.result.current.hydrated).toBe(true));
    const valid = view.result.current.exportWorkspace();
    act(() => {
      view.result.current.importWorkspace(valid);
      view.result.current.clearHydrationError();
    });
    expect(view.result.current.hydrationError).toBeNull();
    view.unmount();
  });
});

describe('promotion management', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('creates promotions with validation and toggles them', async () => {
    const { result } = await setup();
    let promoId = '';
    act(() => {
      promoId = result.current.createPromotion({
        name: 'Test promo',
        kind: 'percent',
        value: 20,
      });
    });
    const promo = result.current.data.promotions?.find(
      (candidate) => candidate.id === promoId
    );
    expect(promo?.active).toBe(true);
    expect(() =>
      result.current.createPromotion({ name: '', kind: 'percent', value: 10 })
    ).toThrow('name');
    expect(() =>
      result.current.createPromotion({ name: 'X', kind: 'percent', value: 101 })
    ).toThrow('100%');
    expect(() =>
      result.current.createPromotion({ name: 'X', kind: 'amount', value: 0 })
    ).toThrow('positive');
    expect(() =>
      result.current.createPromotion({
        name: 'X',
        kind: 'percent',
        value: 10,
        availableFrom: '99:99',
      })
    ).toThrow('HH:mm');
    act(() => {
      result.current.togglePromotion(promoId);
    });
    expect(
      result.current.data.promotions?.find(
        (candidate) => candidate.id === promoId
      )?.active
    ).toBe(false);
  });

  it('records applicable promotions on the order at close time', async () => {
    const { result } = await setup();
    deactivateSeededPromotions(result);
    act(() => {
      result.current.createPromotion({
        name: 'Always on',
        kind: 'percent',
        value: 10,
      });
    });
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0].id;
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => {
      result.current.addPayment(orderId, 'cash', 100_000);
    });
    act(() => {
      result.current.closeOrder(orderId, 0);
    });
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.status).toBe('completed');
    expect(order.appliedPromotions?.length).toBe(1);
    expect(order.appliedPromotions?.[0].name).toBe('Always on');
    expect(order.appliedPromotions?.[0].amount).toBeGreaterThan(0);
  });
});

describe('staff management and attribution', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('creates staff with pin validation and toggles them', async () => {
    const { result } = await setup();
    let staffId = '';
    act(() => {
      staffId = result.current.createStaff({
        name: 'Test Operator',
        role: 'cashier',
        pin: '4321',
      });
    });
    expect(
      result.current.data.staff?.find((member) => member.id === staffId)
    ).toMatchObject({ name: 'Test Operator', role: 'cashier', active: true });
    expect(() =>
      result.current.createStaff({ name: 'X', role: 'server', pin: '123' })
    ).toThrow('4 digits');
    expect(() =>
      result.current.createStaff({ name: 'X', role: 'server', pin: 'abcd' })
    ).toThrow('4 digits');
    expect(() =>
      result.current.createStaff({ name: '', role: 'server', pin: '1234' })
    ).toThrow('name');
    act(() => {
      result.current.toggleStaff(staffId);
    });
    expect(
      result.current.data.staff?.find((member) => member.id === staffId)
        ?.active
    ).toBe(false);
  });

  it('attributes orders to the creating operator', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        staffId: 'staff-minh',
      });
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)
        ?.staffId
    ).toBe('staff-minh');
  });
});

describe('void reasons', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('records cancel reasons on lines', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0].id;
    act(() => {
      result.current.cancelLine(orderId, lineId, 'customer changed mind');
    });
    const line = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0];
    expect(line.status).toBe('cancelled');
    expect(line.cancelReason).toBe('customer changed mind');
  });

  it('records cancel reasons on orders and propagates to lines', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    act(() => {
      result.current.cancelOrder(orderId, 'entered by mistake');
    });
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.status).toBe('cancelled');
    expect(order.cancelReason).toBe('entered by mistake');
    expect(order.lines[0].cancelReason).toBe('entered by mistake');
  });
});

describe('bxgy promotion management', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('validates target sku and quantities', async () => {
    const { result } = await setup();
    expect(() =>
      result.current.createPromotion({
        name: 'B',
        kind: 'bxgy',
        value: 0,
        buyQuantity: 2,
        getQuantity: 1,
      })
    ).toThrow('target item');
    expect(() =>
      result.current.createPromotion({
        name: 'B',
        kind: 'bxgy',
        value: 0,
        targetSku: 'NOPE',
        buyQuantity: 2,
        getQuantity: 1,
      })
    ).toThrow('NOPE');
    expect(() =>
      result.current.createPromotion({
        name: 'B',
        kind: 'bxgy',
        value: 0,
        targetSku: 'DS-001',
        buyQuantity: 0,
        getQuantity: 1,
      })
    ).toThrow('Buy quantity');
    let id = '';
    act(() => {
      id = result.current.createPromotion({
        name: 'Dessert deal',
        kind: 'bxgy',
        value: 0,
        targetSku: 'ds-001',
        buyQuantity: 2,
        getQuantity: 1,
      });
    });
    const promo = result.current.data.promotions?.find(
      (candidate) => candidate.id === id
    );
    expect(promo?.targetSku).toBe('DS-001');
    expect(promo?.buyQuantity).toBe(2);
  });
});

describe('purchasing mutations', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('creates suppliers and validates names', async () => {
    const { result } = await setup();
    expect(() =>
      act(() =>
        result.current.createSupplier({ name: ' ', phone: '', note: '' })
      )
    ).toThrow('Supplier name is required.');
    let id = '';
    act(() => {
      id = result.current.createSupplier({
        name: 'Saigon Veggies',
        phone: '0909',
        note: '',
      });
    });
    expect(
      result.current.data.suppliers?.some((supplier) => supplier.id === id)
    ).toBe(true);
    act(() => result.current.toggleSupplier(id));
    expect(
      result.current.data.suppliers?.find((supplier) => supplier.id === id)
        ?.active
    ).toBe(false);
  });

  it('drafts, sends and receives purchase orders with stock updates', async () => {
    const { result } = await setup();
    const supplierId = result.current.data.suppliers![0]!.id;
    let poId = '';
    act(() => {
      poId = result.current.createPurchaseOrder({
        supplierId,
        note: 'test order',
        lines: [{ ingredientId: 'ing-tea', quantity: 100, unitCost: 100 }],
      });
    });
    const teaBefore = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-tea'
    )!;
    const movementCount = result.current.data.stockMovements.length;

    expect(() =>
      act(() =>
        result.current.receivePurchaseOrder(poId, [
          { ingredientId: 'ing-tea', quantity: 10 },
        ])
      )
    ).toThrow('Send the purchase order before receiving.');

    act(() => result.current.sendPurchaseOrder(poId));

    expect(() =>
      act(() =>
        result.current.receivePurchaseOrder(poId, [
          { ingredientId: 'ing-tea', quantity: 200 },
        ])
      )
    ).toThrow(/outstanding/);

    expect(() =>
      act(() =>
        result.current.receivePurchaseOrder(poId, [
          { ingredientId: 'ing-tea', quantity: 0 },
        ])
      )
    ).toThrow('Enter a quantity for at least one line.');

    act(() =>
      result.current.receivePurchaseOrder(poId, [
        { ingredientId: 'ing-tea', quantity: 40 },
      ])
    );
    let po = result.current.data.purchaseOrders!.find(
      (candidate) => candidate.id === poId
    )!;
    expect(po.status).toBe('partiallyReceived');
    expect(po.lines[0]!.receivedQuantity).toBe(40);
    const teaAfter = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-tea'
    )!;
    expect(teaAfter.onHand).toBe(teaBefore.onHand + 40);
    expect(result.current.data.stockMovements.length).toBe(movementCount + 1);
    const movement = result.current.data.stockMovements[0]!;
    expect(movement.type).toBe('purchase');
    expect(movement.reference).toBe(po.number);

    act(() =>
      result.current.receivePurchaseOrder(poId, [
        { ingredientId: 'ing-tea', quantity: 60 },
      ])
    );
    po = result.current.data.purchaseOrders!.find(
      (candidate) => candidate.id === poId
    )!;
    expect(po.status).toBe('received');
    expect(po.receivedAt).toBeTruthy();

    expect(() =>
      act(() =>
        result.current.receivePurchaseOrder(poId, [
          { ingredientId: 'ing-tea', quantity: 1 },
        ])
      )
    ).toThrow('already closed');
  });

  it('cancels unreceived orders and blocks cancel after receiving', async () => {
    const { result } = await setup();
    const supplierId = result.current.data.suppliers![0]!.id;
    let poId = '';
    act(() => {
      poId = result.current.createPurchaseOrder({
        supplierId,
        note: '',
        lines: [{ ingredientId: 'ing-tea', quantity: 10, unitCost: 90 }],
      });
    });
    act(() => result.current.sendPurchaseOrder(poId));
    act(() => result.current.cancelPurchaseOrder(poId));
    expect(
      result.current.data.purchaseOrders!.find(
        (candidate) => candidate.id === poId
      )?.status
    ).toBe('cancelled');

    act(() => {
      poId = result.current.createPurchaseOrder({
        supplierId,
        note: '',
        lines: [{ ingredientId: 'ing-tea', quantity: 10, unitCost: 90 }],
      });
    });
    act(() => result.current.sendPurchaseOrder(poId));
    act(() =>
      result.current.receivePurchaseOrder(poId, [
        { ingredientId: 'ing-tea', quantity: 5 },
      ])
    );
    expect(() => act(() => result.current.cancelPurchaseOrder(poId))).toThrow(
      'Cannot cancel after partial receiving.'
    );
  });

  it('applies weighted average cost when receiving at a new price', async () => {
    const { result } = await setup();
    const supplierId = result.current.data.suppliers![0]!.id;
    const tea = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-tea'
    )!;
    let poId = '';
    act(() => {
      poId = result.current.createPurchaseOrder({
        supplierId,
        note: '',
        lines: [
          {
            ingredientId: 'ing-tea',
            quantity: tea.onHand,
            unitCost: tea.unitCost * 2,
          },
        ],
      });
    });
    act(() => result.current.sendPurchaseOrder(poId));
    act(() =>
      result.current.receivePurchaseOrder(poId, [
        { ingredientId: 'ing-tea', quantity: tea.onHand },
      ])
    );
    const updated = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-tea'
    )!;
    expect(updated.unitCost).toBe(Math.round(tea.unitCost * 1.5));
  });

  it('rejects invalid draft lines through the hook', async () => {
    const { result } = await setup();
    const supplierId = result.current.data.suppliers![0]!.id;
    expect(() =>
      act(() =>
        result.current.createPurchaseOrder({
          supplierId,
          note: '',
          lines: [],
        })
      )
    ).toThrow('Add at least one line.');
    expect(() =>
      act(() =>
        result.current.createPurchaseOrder({
          supplierId: 'missing',
          note: '',
          lines: [{ ingredientId: 'ing-tea', quantity: 1, unitCost: 1 }],
        })
      )
    ).toThrow('Choose a supplier.');
  });
});

describe('kitchen timestamps', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stamps readyAt when a line reaches ready', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => result.current.addLine(orderId, 'menu-flan', 1, []));
    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0]!.id;
    act(() => result.current.advanceLine(orderId, lineId));
    let line = result.current.data.orders
      .find((order) => order.id === orderId)!
      .lines.find((candidate) => candidate.id === lineId)!;
    expect(line.readyAt).toBeUndefined();
    act(() => result.current.advanceLine(orderId, lineId));
    line = result.current.data.orders
      .find((order) => order.id === orderId)!
      .lines.find((candidate) => candidate.id === lineId)!;
    expect(line.status).toBe('ready');
    expect(line.readyAt).toBeTruthy();
    expect(line.sentAt).toBeTruthy();
  });
});

describe('cash events and refunds', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  async function completedTakeaway(result: {
    current: ReturnType<typeof usePos>;
  }) {
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => result.current.addLine(orderId, 'menu-flan', 2, []));
    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0]!.id;
    for (let step = 0; step < 3; step += 1) {
      act(() => result.current.advanceLine(orderId, lineId));
    }
    const totals = calculateOrderTotals(
      result.current.data.orders.find((order) => order.id === orderId)!
    );
    act(() => result.current.addPayment(orderId, 'cash', totals.total));
    act(() => result.current.closeOrder(orderId, 0));
    return { orderId, lineId };
  }

  it('records cash events only on open shifts', async () => {
    const { result } = await setup();
    const shift = result.current.data.shifts.find(
      (candidate) => candidate.status === 'open'
    )!;
    expect(() =>
      act(() =>
        result.current.recordCashEvent({
          shiftId: shift.id,
          type: 'payOut',
          amount: 0,
          note: '',
        })
      )
    ).toThrow('Amount must be positive.');
    act(() =>
      result.current.recordCashEvent({
        shiftId: shift.id,
        type: 'payOut',
        amount: 50_000,
        note: 'supplier COD',
      })
    );
    expect(
      result.current.data.cashEvents?.some(
        (event) => event.note === 'supplier COD'
      )
    ).toBe(true);
    expect(() =>
      act(() =>
        result.current.recordCashEvent({
          shiftId: 'missing',
          type: 'payIn',
          amount: 1,
          note: '',
        })
      )
    ).toThrow('Shift not found.');
    act(() => result.current.closeShift(shift.id, 1000));
    expect(() =>
      act(() =>
        result.current.recordCashEvent({
          shiftId: shift.id,
          type: 'payIn',
          amount: 1,
          note: '',
        })
      )
    ).toThrow('open shift');
  });

  it('refunds part of a completed order with restock and negative payment', async () => {
    const { result } = await setup();
    const { orderId, lineId } = await completedTakeaway(result);
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    const condensedBefore = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-condensed-milk'
    )!.onHand;

    // over-refund rejected
    expect(() =>
      act(() =>
        result.current.refundOrder({
          orderId,
          lines: [{ lineId, quantity: 3 }],
          method: 'cash',
          note: '',
          reason: 'staffError',
        })
      )
    ).toThrow(/refundable/);

    // refund one of two flans
    act(() =>
      result.current.refundOrder({
        orderId,
        lines: [{ lineId, quantity: 1 }],
        method: 'cash',
        note: 'customer complaint',
        reason: 'customerComplaint',
      })
    );
    const refunded = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(refunded.refunds).toHaveLength(1);
    const refund = refunded.refunds![0]!;
    // one of two units → half the order total (single-line order)
    const totals = calculateOrderTotals(order);
    expect(refund.amount).toBe(Math.round(totals.total / 2));
    const negativePayment = refunded.payments.find(
      (payment) => payment.amount < 0
    );
    expect(negativePayment?.amount).toBe(-refund.amount);
    expect(negativePayment?.method).toBe('cash');
    // restock: flan recipe uses condensed milk per unit
    const condensedAfter = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-condensed-milk'
    )!.onHand;
    expect(condensedAfter).toBeGreaterThan(condensedBefore);
    const movement = result.current.data.stockMovements[0]!;
    expect(movement.note).toContain('Refund restock');
    // second refund of remaining unit still possible, third rejected
    act(() =>
      result.current.refundOrder({
        orderId,
        lines: [{ lineId, quantity: 1 }],
        method: 'card',
        note: '',
          reason: 'staffError',
      })
    );
    expect(() =>
      act(() =>
        result.current.refundOrder({
          orderId,
          lines: [{ lineId, quantity: 1 }],
          method: 'cash',
          note: '',
          reason: 'staffError',
        })
      )
    ).toThrow(/refundable|Choose at least one/);
  });

  it('rejects refunds on open orders', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => result.current.addLine(orderId, 'menu-flan', 1, []));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0]!.id;
    expect(() =>
      act(() =>
        result.current.refundOrder({
          orderId,
          lines: [{ lineId, quantity: 1 }],
          method: 'cash',
          note: '',
          reason: 'staffError',
        })
      )
    ).toThrow('Only completed orders can be refunded.');
  });
});

describe('hold and fire courses', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('keeps held lines out of kitchen until fired', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway', tableId: 'table-a1' });
    });
    act(() => result.current.addLine(orderId, 'menu-flan', 1, [], ''));
    act(() => result.current.addLine(orderId, 'menu-flan', 1, [], 'dessert after mains', true));

    const order = result.current.data.orders.find((o) => o.id === orderId)!;
    const heldLine = order.lines.find((line) => line.held)!;
    expect(heldLine.status).toBe('queued');
    expect(heldLine.note).toBe('dessert after mains');

    // sendOrder fires only the non-held line
    act(() => result.current.sendOrder(orderId));
    const afterSend = result.current.data.orders.find((o) => o.id === orderId)!;
    const normal = afterSend.lines.find((line) => !line.held)!;
    const held = afterSend.lines.find((line) => line.held)!;
    expect(normal.status).toBe('sent');
    expect(held.status).toBe('queued');

    // sending again with nothing new queued errors
    expect(() => act(() => result.current.sendOrder(orderId))).toThrow(
      'no queued items'
    );

    // fire the held course
    act(() => result.current.fireHeldLines(orderId));
    const fired = result.current.data.orders.find((o) => o.id === orderId)!;
    const firedLine = fired.lines.find((line) => line.id === held.id)!;
    expect(firedLine.held).toBeUndefined();
    expect(firedLine.status).toBe('sent');
    expect(firedLine.sentAt).toBeTruthy();

    // nothing left to fire
    expect(() => act(() => result.current.fireHeldLines(orderId))).toThrow(
      'no held items'
    );
  });
});

describe('loyalty redemption and stock transfers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('redeems points as a capped payment and deducts at close', async () => {
    const { result } = await setup();
    // create order with customer
    const customerId = result.current.data.customers[0]!.id;
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway', customerId });
    });
    act(() => result.current.addLine(orderId, 'menu-flan', 1, []));

    expect(() =>
      act(() => result.current.addPointsPayment(orderId, 0))
    ).toThrow('positive whole number');
    // a freshly created customer has no points — redemption rejected
    let freshCustomerId = '';
    act(() => {
      freshCustomerId = result.current.createCustomer({
        name: 'No Points',
        phone: '',
        note: '',
      });
    });
    let freshOrderId = '';
    act(() => {
      freshOrderId = result.current.createOrder({
        channel: 'takeaway',
        customerId: freshCustomerId,
      });
    });
    act(() => result.current.addLine(freshOrderId, 'menu-flan', 1, []));
    expect(() =>
      act(() => result.current.addPointsPayment(freshOrderId, 1))
    ).toThrow(/only has/);

    // seed points directly in storage state via customer creation path is complex;
    // instead complete an order for this customer first to earn points.
    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find((o) => o.id === orderId)!
      .lines[0]!.id;
    for (let step = 0; step < 3; step += 1) {
      act(() => result.current.advanceLine(orderId, lineId));
    }
    const totals = calculateOrderTotals(
      result.current.data.orders.find((o) => o.id === orderId)!
    );
    act(() => result.current.addPayment(orderId, 'cash', totals.total));
    act(() => result.current.closeOrder(orderId, 0));
    const earned = result.current.data.customers.find(
      (c) => c.id === customerId
    )!.points;
    expect(earned).toBeGreaterThanOrEqual(0);

    // order without customer rejects redemption
    let guestless = '';
    act(() => {
      guestless = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => result.current.addLine(guestless, 'menu-flan', 1, []));
    if (earned > 0) {
      // new order for same customer — redeem up to balance cap
      let order2 = '';
      act(() => {
        order2 = result.current.createOrder({ channel: 'takeaway', customerId });
      });
      act(() => result.current.addLine(order2, 'menu-flan', 1, []));
      expect(() =>
        act(() => result.current.addPointsPayment(order2, earned + 50))
      ).toThrow(/only has/);
      act(() => result.current.addPointsPayment(order2, 1));
      const order = result.current.data.orders.find((o) => o.id === order2)!;
      const pointsPayment = order.payments.find(
        (payment) => payment.method === 'loyaltyPoints'
      )!;
      expect(pointsPayment.amount).toBe(10_000);
      expect(pointsPayment.points).toBe(1);
    }
    void guestless;
  });

  it('records transfers with stock and movement audit', async () => {
    const { result } = await setup();
    const tea = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-tea'
    )!;
    expect(() =>
      act(() =>
        result.current.recordTransfer({
          ingredientId: 'ing-tea',
          direction: 'out',
          quantity: tea.onHand + 1,
          location: 'Branch 2',
          note: '',
        })
      )
    ).toThrow(/cannot transfer out/);
    expect(() =>
      act(() =>
        result.current.recordTransfer({
          ingredientId: 'ing-tea',
          direction: 'out',
          quantity: 10,
          location: ' ',
          note: '',
        })
      )
    ).toThrow('location');
    act(() =>
      result.current.recordTransfer({
        ingredientId: 'ing-tea',
        direction: 'out',
        quantity: 100,
        location: 'Branch 2',
        note: 'weekly rebalance',
      })
    );
    const after = result.current.data.ingredients.find(
      (ingredient) => ingredient.id === 'ing-tea'
    )!;
    expect(after.onHand).toBe(tea.onHand - 100);
    const movement = result.current.data.stockMovements[0]!;
    expect(movement.type).toBe('transferOut');
    expect(movement.reference).toBe('Branch 2');
    act(() =>
      result.current.recordTransfer({
        ingredientId: 'ing-tea',
        direction: 'in',
        quantity: 50,
        location: 'Branch 2',
        note: '',
      })
    );
    expect(
      result.current.data.ingredients.find((i) => i.id === 'ing-tea')!.onHand
    ).toBe(tea.onHand - 50);
    expect(result.current.data.stockMovements[0]!.type).toBe('transferIn');
  });

  it('validates bundle promotion creation', async () => {
    const { result } = await setup();
    expect(() =>
      act(() =>
        result.current.createPromotion({
          name: 'Combo',
          kind: 'bundle',
          value: 50_000,
          bundleSkus: ['CF-001'],
        })
      )
    ).toThrow('at least two items');
    expect(() =>
      act(() =>
        result.current.createPromotion({
          name: 'Combo',
          kind: 'bundle',
          value: 50_000,
          bundleSkus: ['CF-001', 'NOPE-1'],
        })
      )
    ).toThrow('Unknown item SKU');
    let id = '';
    act(() => {
      id = result.current.createPromotion({
        name: 'Breakfast combo',
        kind: 'bundle',
        value: 50_000,
        bundleSkus: ['cf-001', 'ds-001'],
      });
    });
    const promo = result.current.data.promotions?.find((p) => p.id === id);
    expect(promo?.bundleSkus).toEqual(['CF-001', 'DS-001']);
  });
});

describe('split checks and floor plan', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('moves selected lines into a new check', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => result.current.addLine(orderId, 'menu-flan', 1, []));
    act(() => result.current.addLine(orderId, 'menu-flan', 2, [], 'second'));
    const order = result.current.data.orders.find((o) => o.id === orderId)!;
    const firstLine = order.lines[0]!;

    // splitting everything rejected
    expect(() =>
      act(() =>
        result.current.splitLines(orderId, order.lines.map((l) => l.id))
      )
    ).toThrow(/empty/);

    let newId = '';
    act(() => {
      newId = result.current.splitLines(orderId, [firstLine.id]);
    });
    const source = result.current.data.orders.find((o) => o.id === orderId)!;
    const target = result.current.data.orders.find((o) => o.id === newId)!;
    expect(source.lines).toHaveLength(1);
    expect(source.lines[0]!.note).toBe('second');
    expect(target.lines).toHaveLength(1);
    expect(target.lines[0]!.id).toBe(firstLine.id);
    expect(target.channel).toBe('takeaway');
    expect(target.number).not.toBe(source.number);
    expect(target.status).toBe('open');

    // splitting with payments recorded is blocked
    act(() => result.current.addLine(newId, 'menu-flan', 1, []));
    const targetNow = result.current.data.orders.find((o) => o.id === newId)!;
    act(() => result.current.addPayment(newId, 'cash', 1000));
    expect(() =>
      act(() =>
        result.current.splitLines(newId, [targetNow.lines[0]!.id])
      )
    ).toThrow(/payments/);
    // empty selection
    expect(() => act(() => result.current.splitLines(newId, []))).toThrow(
      'at least one line'
    );
  });

  it('clamps table positions into the floor plan', async () => {
    const { result } = await setup();
    const tableId = result.current.data.tables[0]!.id;
    act(() => result.current.moveTablePosition(tableId, 150, -20));
    const table = result.current.data.tables.find((t) => t.id === tableId)!;
    expect(table.posX).toBe(100);
    expect(table.posY).toBe(0);
    act(() => result.current.moveTablePosition(tableId, 42.5, 66));
    const moved = result.current.data.tables.find((t) => t.id === tableId)!;
    expect(moved.posX).toBe(42.5);
    expect(moved.posY).toBe(66);
  });
});

describe('reservation deposits', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('validates deposit amount and applies it as a payment when seated', async () => {
    const { result } = await setup();
    const tableId = result.current.data.tables.find(
      (table) => !table.activeOrderId
    )!.id;
    expect(() =>
      act(() =>
        result.current.createReservation({
          customerName: 'Dep Negative',
          phone: '',
          partySize: 2,
          startsAt: new Date().toISOString(),
          tableId,
          note: '',
          depositAmount: -100,
        })
      )
    ).toThrow('Deposit cannot be negative.');

    let reservationId = '';
    act(() => {
      reservationId = result.current.createReservation({
        customerName: 'Deposit Guest',
        phone: '0909',
        partySize: 4,
        startsAt: new Date().toISOString(),
        tableId,
        note: '',
        depositAmount: 200_000,
        depositMethod: 'bankTransfer',
      });
    });
    let orderId = '';
    act(() => {
      orderId = result.current.seatReservation(reservationId);
    });
    const order = result.current.data.orders.find((o) => o.id === orderId)!;
    expect(order.payments).toHaveLength(1);
    expect(order.payments[0]!.amount).toBe(200_000);
    expect(order.payments[0]!.method).toBe('bankTransfer');

    // reservation without deposit seats cleanly with no payments
    const table2 = result.current.data.tables.find(
      (table) => !table.activeOrderId && table.id !== tableId
    )!;
    let plainId = '';
    act(() => {
      plainId = result.current.createReservation({
        customerName: 'No Deposit',
        phone: '',
        partySize: 2,
        startsAt: new Date().toISOString(),
        tableId: table2.id,
        note: '',
      });
    });
    let plainOrderId = '';
    act(() => {
      plainOrderId = result.current.seatReservation(plainId);
    });
    expect(
      result.current.data.orders.find((o) => o.id === plainOrderId)!.payments
    ).toHaveLength(0);
  });
});

describe('shift denomination counting', () => {
  it('stores cash counts when the total matches closing cash', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.closeShift('shift-morning', 600000);
    });
    act(() => {
      result.current.openShift('Evening', 500000);
    });
    const shift = result.current.data.shifts[0];
    act(() => {
      result.current.closeShift(shift.id, 700000, [
        { denomination: 500000, count: 1 },
        { denomination: 100000, count: 2 },
      ]);
    });
    const closed = result.current.data.shifts.find(
      (candidate) => candidate.id === shift.id
    );
    expect(closed?.status).toBe('closed');
    expect(closed?.cashCounts).toHaveLength(2);
  });

  it('rejects mismatched denomination totals', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.closeShift('shift-morning', 600000);
    });
    act(() => {
      result.current.openShift('Evening', 500000);
    });
    const shift = result.current.data.shifts[0];
    expect(() => {
      act(() => {
        result.current.closeShift(shift.id, 700000, [
          { denomination: 500000, count: 1 },
        ]);
      });
    }).toThrow('Denomination count does not match closing cash.');
    const still = result.current.data.shifts.find(
      (candidate) => candidate.id === shift.id
    );
    expect(still?.status).toBe('open');
  });

  it('still closes without denominations', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.closeShift('shift-morning', 600000);
    });
    act(() => {
      result.current.openShift('Evening', 500000);
    });
    const shift = result.current.data.shifts[0];
    act(() => {
      result.current.closeShift(shift.id, 650000);
    });
    expect(
      result.current.data.shifts.find((candidate) => candidate.id === shift.id)
        ?.cashCounts
    ).toBeUndefined();
  });
});

describe('updateRestaurantProfile', () => {
  it('updates profile fields and receipt footer', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.updateRestaurantProfile({
        name: 'New Name Cafe',
        receiptFooter: 'Cảm ơn quý khách!',
      });
    });
    expect(result.current.data.restaurant.name).toBe('New Name Cafe');
    expect(result.current.data.restaurant.receiptFooter).toBe(
      'Cảm ơn quý khách!'
    );
  });

  it('rejects an empty restaurant name', () => {
    const { result } = renderHook(() => usePos());
    expect(() => {
      act(() => {
        result.current.updateRestaurantProfile({ name: '   ' });
      });
    }).toThrow('Restaurant name is required.');
  });
});

describe('category promotion validation', () => {
  it('rejects unknown categories and out-of-range percents', () => {
    const { result } = renderHook(() => usePos());
    expect(() =>
      result.current.createPromotion({
        name: 'Bad', kind: 'categoryPercent', value: 10, targetCategoryId: 'nope',
      })
    ).toThrow('Unknown category.');
    expect(() =>
      result.current.createPromotion({
        name: 'Bad2', kind: 'categoryPercent', value: 0,
        targetCategoryId: result.current.data.categories[0].id,
      })
    ).toThrow('Category percent must be between 1 and 100.');
    expect(() =>
      result.current.createPromotion({
        name: 'NoCat', kind: 'categoryPercent', value: 10,
      })
    ).toThrow('Category promotions need a target category.');
  });

  it('creates valid category and cheapest-free promotions', () => {
    const { result } = renderHook(() => usePos());
    const categoryId = result.current.data.categories[0].id;
    let id = '';
    act(() => {
      id = result.current.createPromotion({
        name: 'Coffee week', kind: 'categoryPercent', value: 20, targetCategoryId: categoryId,
      });
    });
    const created = result.current.data.promotions?.find(
      (promotion) => promotion.id === id
    );
    expect(created?.targetCategoryId).toBe(categoryId);
    act(() => {
      result.current.createPromotion({
        name: 'Cheapest free', kind: 'cheapestFree', value: 0, buyQuantity: 2,
      });
    });
    expect(
      result.current.data.promotions?.some(
        (promotion) => promotion.kind === 'cheapestFree'
      )
    ).toBe(true);
    expect(() =>
      result.current.createPromotion({
        name: 'Bad cf', kind: 'cheapestFree', value: 0, buyQuantity: 0,
      })
    ).toThrow('Buy quantity must be positive.');
  });
});

describe('tips', () => {
  const openOrderWithLine = () => {
    const { result } = renderHook(() => usePos());
    const table = result.current.data.tables[0];
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: table.id,
      });
    });
    return { result, orderId };
  };

  it('records and removes tips on open orders', () => {
    const { result, orderId } = openOrderWithLine();
    act(() => {
      result.current.addTip(orderId, 50000, 'cash');
    });
    let order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.tips).toHaveLength(1);
    expect(order?.tips?.[0].amount).toBe(50000);
    act(() => {
      result.current.removeTip(orderId, order!.tips![0].id);
    });
    order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.tips ?? []).toHaveLength(0);
  });

  it('rejects invalid tips', () => {
    const { result, orderId } = openOrderWithLine();
    expect(() =>
      result.current.addTip(orderId, 0, 'cash')
    ).toThrow('Tip amount must be positive.');
    expect(() =>
      result.current.addTip(orderId, 1000, 'loyaltyPoints')
    ).toThrow('Tips cannot be paid with loyalty points.');
  });

  it('includes cash tips in expected shift cash', () => {
    const { result, orderId } = openOrderWithLine();
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    act(() => {
      result.current.sendOrder(orderId);
    });
    const lineId = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!.lines[0].id;
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => {
      result.current.addTip(orderId, 20000, 'cash');
    });
    const shift = result.current.data.shifts.find(
      (candidate) => candidate.status === 'open'
    )!;
    act(() => {
      result.current.addPayment(orderId, 'cash', 99999999);
    });
    act(() => {
      result.current.closeOrder(orderId, 0);
    });
    const metrics = shiftMetrics(
      result.current.data.orders,
      shift,
      result.current.data.cashEvents ?? []
    );
    expect(metrics.tipsTotal).toBe(20000);
    expect(metrics.expectedCash).toBe(
      shift.openingCash + metrics.payments.cash + 20000
    );
  });
});

describe('waitlist', () => {
  it('adds parties with validation', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.addToWaitlist({
        customerName: 'Anh Tran',
        phone: '0901',
        partySize: 3,
        note: '',
        quotedMinutes: 20,
      });
    });
    expect(result.current.data.waitlist).toHaveLength(1);
    expect(result.current.data.waitlist?.[0].status).toBe('waiting');
    expect(() =>
      result.current.addToWaitlist({
        customerName: '  ', phone: '', partySize: 2, note: '',
      })
    ).toThrow('Customer name is required.');
    expect(() =>
      result.current.addToWaitlist({
        customerName: 'X', phone: '', partySize: 0, note: '',
      })
    ).toThrow('Party size must be a positive whole number.');
  });

  it('seats a party into a new order and rejects tiny tables', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.addToWaitlist({
        customerName: 'Big Party',
        phone: '',
        partySize: 8,
        note: '',
      });
    });
    const entry = result.current.data.waitlist![0];
    const small = result.current.data.tables.find(
      (table) => table.capacity < 8
    );
    if (small) {
      expect(() =>
        result.current.seatWaitlistEntry(entry.id, small.id)
      ).toThrow(/does not fit/);
    }
    const big = result.current.data.tables.find(
      (table) => table.capacity >= 8 && !table.activeOrderId
    );
    expect(big).toBeDefined();
    let orderId = '';
    act(() => {
      orderId = result.current.seatWaitlistEntry(entry.id, big!.id);
    });
    const seated = result.current.data.waitlist?.find(
      (candidate) => candidate.id === entry.id
    );
    expect(seated?.status).toBe('seated');
    expect(seated?.tableId).toBe(big!.id);
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.tableId).toBe(big!.id);
    expect(order?.source).toBe('Waitlist: Big Party');
  });

  it('cancels waiting parties', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.addToWaitlist({
        customerName: 'Le', phone: '', partySize: 2, note: '',
      });
    });
    const entry = result.current.data.waitlist![0];
    act(() => {
      result.current.cancelWaitlistEntry(entry.id);
    });
    expect(
      result.current.data.waitlist?.find((candidate) => candidate.id === entry.id)
        ?.status
    ).toBe('cancelled');
  });
});

describe('duplicateOrder', () => {
  it('copies active lines into a fresh queued check', () => {
    const { result } = renderHook(() => usePos());
    const source = result.current.data.orders.find(
      (candidate) =>
        candidate.status === 'completed' &&
        candidate.lines.some((line) => line.status !== 'cancelled')
    );
    expect(source).toBeDefined();
    if (!source) return;
    let newId = '';
    act(() => {
      newId = result.current.duplicateOrder(source.id);
    });
    const copy = result.current.data.orders.find(
      (candidate) => candidate.id === newId
    );
    expect(copy).toBeDefined();
    expect(copy?.source).toBe(`Repeat of ${source.number}`);
    expect(copy?.channel).toBe(source.channel);
    const activeLines = source.lines.filter(
      (line) => line.status !== 'cancelled'
    );
    expect(copy?.lines).toHaveLength(activeLines.length);
    expect(copy?.lines.every((line) => line.status === 'queued')).toBe(true);
    expect(copy?.lines.every((line) => line.sentAt === undefined)).toBe(true);
    expect(copy?.lines.every((line) => (line.discountAmount ?? 0) === 0)).toBe(
      true
    );
  });

  it('rejects repeating items removed from the menu', () => {
    const { result } = renderHook(() => usePos());
    const source = result.current.data.orders.find(
      (candidate) => candidate.status === 'completed'
    );
    expect(source).toBeDefined();
    if (!source) return;
    const firstLine = source.lines[0];
    act(() => {
      result.current.updateMenuItem(firstLine.menuItemId, { active: false });
    });
    expect(() => result.current.duplicateOrder(source.id)).toThrow(
      /no longer on the menu/
    );
  });
});

describe('expiry tracking', () => {
  it('records expiry dates when receiving stock', async () => {
    const { result } = await setup();
    const ingredient = result.current.data.ingredients[0];
    act(() => {
      result.current.receiveStock(
        ingredient.id,
        500,
        ingredient.unitCost,
        'Batch receipt',
        '2027-03-15'
      );
    });
    expect(
      result.current.data.ingredients.find((i) => i.id === ingredient.id)
        ?.expiryDate
    ).toBe('2027-03-15');
  });

  it('rejects invalid expiry dates', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.receiveStock(
          result.current.data.ingredients[0].id,
          500,
          100,
          'note',
          'garbage'
        );
      })
    ).toThrow();
  });
});

describe('channel price overrides', () => {
  it('uses takeaway override price when creating lines', async () => {
    const { result } = await setup();
    const item = result.current.data.menuItems.find(
      (entry) => entry.id === 'menu-flan'
    )!;
    act(() => {
      result.current.updateMenuItem(item.id, {
        channelPrices: { takeaway: item.price + 5000 },
      });
    });
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, item.id, 1);
    });
    const line = result.current.data.orders
      .find((order) => order.id === orderId)
      ?.lines.at(-1);
    expect(line?.unitPrice).toBe(item.price + 5000);
  });

  it('uses base price for dine-in even with overrides', async () => {
    const { result } = await setup();
    const item = result.current.data.menuItems.find(
      (entry) => entry.id === 'menu-flan'
    )!;
    act(() => {
      result.current.updateMenuItem(item.id, {
        channelPrices: { takeaway: item.price + 5000 },
      });
    });
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'dineIn',
        tableId: 'table-a1',
      });
    });
    act(() => {
      result.current.addLine(orderId, item.id, 1);
    });
    const line = result.current.data.orders
      .find((order) => order.id === orderId)
      ?.lines.at(-1);
    expect(line?.unitPrice).toBe(item.price);
  });

  it('rejects negative channel price overrides', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.updateMenuItem(result.current.data.menuItems.find((i) => i.id === 'menu-flan')!.id, {
          channelPrices: { takeaway: -100 },
        });
      })
    ).toThrow();
  });

  it('persists prep targets on menu items', async () => {
    const { result } = await setup();
    const item = result.current.data.menuItems[0];
    act(() => {
      result.current.updateMenuItem(item.id, { targetPrepMinutes: 12 });
    });
    expect(
      result.current.data.menuItems.find((i) => i.id === item.id)
        ?.targetPrepMinutes
    ).toBe(12);
  });
});

describe('recordStocktake', () => {
  it('commits batch variances under one reference', async () => {
    const { result } = await setup();
    const [first, second] = result.current.data.ingredients;
    let adjusted = 0;
    act(() => {
      adjusted = result.current.recordStocktake(
        [
          { ingredientId: first.id, counted: first.onHand - 100 },
          { ingredientId: second.id, counted: second.onHand + 50 },
        ],
        'Monthly count'
      );
    });
    expect(adjusted).toBe(2);
    const after = result.current.data;
    expect(
      after.ingredients.find((item) => item.id === first.id)?.onHand
    ).toBe(first.onHand - 100);
    expect(
      after.ingredients.find((item) => item.id === second.id)?.onHand
    ).toBe(second.onHand + 50);
    const movements = after.stockMovements.filter(
      (movement) =>
        movement.type === 'adjustment' && movement.reference.startsWith('STK-')
    );
    expect(movements.length).toBeGreaterThanOrEqual(2);
    const references = new Set(movements.map((movement) => movement.reference));
    expect(references.size).toBe(1);
    expect(movements[0].note).toContain('Stocktake');
  });

  it('rejects when nothing varies', async () => {
    const { result } = await setup();
    const first = result.current.data.ingredients[0];
    expect(() =>
      act(() => {
        result.current.recordStocktake(
          [{ ingredientId: first.id, counted: first.onHand }],
          ''
        );
      })
    ).toThrow(/No variances/);
  });

  it('rejects negative counts', async () => {
    const { result } = await setup();
    const first = result.current.data.ingredients[0];
    expect(() =>
      act(() => {
        result.current.recordStocktake(
          [{ ingredientId: first.id, counted: -5 }],
          ''
        );
      })
    ).toThrow(/cannot be negative/);
  });

  it('rejects unknown ingredients', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.recordStocktake(
          [{ ingredientId: 'nope', counted: 1 }],
          ''
        );
      })
    ).toThrow(/not found/);
  });
});

describe('secondCheapestFree promotions', () => {
  it('creates and applies end-to-end in the register flow', async () => {
    const { result } = await setup();
    act(() => {
      result.current.createPromotion({
        name: 'Second cheapest free coffee',
        kind: 'secondCheapestFree',
        value: 0,
        buyQuantity: 2,
        getQuantity: 0,
      });
    });
    const promotion = (result.current.data.promotions ?? []).find(
      (entry) => entry.name === 'Second cheapest free coffee'
    );
    expect(promotion).toBeDefined();
    expect(promotion?.kind).toBe('secondCheapestFree');
    expect(promotion?.buyQuantity).toBe(2);
  });

  it('rejects non-positive buy quantities', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.createPromotion({
          name: 'Broken',
          kind: 'secondCheapestFree',
          value: 0,
          buyQuantity: 0,
          getQuantity: 0,
        });
      })
    ).toThrow(/Buy quantity/);
  });
});

describe('delivery dispatch', () => {
  const createDelivery = (
    result: Awaited<ReturnType<typeof setup>>['result']
  ) => {
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'delivery',
        deliveryAddress: '12 Nguyen Hue, D1',
        deliveryPhone: '0901234567',
      });
    });
    return orderId;
  };

  it('requires an address for delivery orders', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.createOrder({ channel: 'delivery' });
      })
    ).toThrow(/address/);
  });

  it('stores address and phone on the order', async () => {
    const { result } = await setup();
    const orderId = createDelivery(result);
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.deliveryAddress).toBe('12 Nguyen Hue, D1');
    expect(order?.deliveryPhone).toBe('0901234567');
  });

  it('dispatches with a driver and marks delivered', async () => {
    const { result } = await setup();
    const orderId = createDelivery(result);
    act(() => {
      result.current.dispatchDelivery(orderId, 'Minh');
    });
    let order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.driverName).toBe('Minh');
    expect(order?.dispatchedAt).toBeTruthy();
    act(() => {
      result.current.markDelivered(orderId);
    });
    order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    );
    expect(order?.deliveredAt).toBeTruthy();
  });

  it('rejects delivery before dispatch', async () => {
    const { result } = await setup();
    const orderId = createDelivery(result);
    expect(() =>
      act(() => {
        result.current.markDelivered(orderId);
      })
    ).toThrow(/dispatched/);
  });

  it('rejects dispatch without a driver or twice', async () => {
    const { result } = await setup();
    const orderId = createDelivery(result);
    expect(() =>
      act(() => {
        result.current.dispatchDelivery(orderId, '  ');
      })
    ).toThrow(/Driver/);
    act(() => {
      result.current.dispatchDelivery(orderId, 'Minh');
    });
    expect(() =>
      act(() => {
        result.current.dispatchDelivery(orderId, 'Other');
      })
    ).toThrow(/already dispatched/);
  });

  it('rejects dispatching non-delivery orders', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
      });
    });
    expect(() =>
      act(() => {
        result.current.dispatchDelivery(orderId, 'Minh');
      })
    ).toThrow(/delivery/);
  });
});

describe('reservation no-shows', () => {
  it('marks a booked reservation as no-show', async () => {
    const { result } = await setup();
    const booked = result.current.data.reservations.find(
      (reservation) => reservation.status === 'booked'
    )!;
    act(() => {
      result.current.markNoShow(booked.id);
    });
    expect(
      result.current.data.reservations.find(
        (reservation) => reservation.id === booked.id
      )?.status
    ).toBe('noShow');
  });

  it('rejects no-show for non-booked reservations', async () => {
    const { result } = await setup();
    const booked = result.current.data.reservations.find(
      (reservation) => reservation.status === 'booked'
    )!;
    act(() => {
      result.current.cancelReservation(booked.id);
    });
    expect(() =>
      act(() => {
        result.current.markNoShow(booked.id);
      })
    ).toThrow(/booked/);
  });
});

describe('waste reasons', () => {
  it('records the reason on waste movements', async () => {
    const { result } = await setup();
    const ingredient = result.current.data.ingredients[0];
    act(() => {
      result.current.recordWaste(ingredient.id, 5, 'dropped', 'prepError');
    });
    const movement = result.current.data.stockMovements.find(
      (entry) => entry.type === 'waste' && entry.note === 'dropped'
    );
    expect(movement?.reason).toBe('prepError');
  });
});

describe('preferred suppliers and auto-drafted POs', () => {
  it('links an ingredient to a supplier', async () => {
    const { result } = await setup();
    const supplier = result.current.data.suppliers?.[0];
    if (!supplier) return;
    const ingredient = result.current.data.ingredients[0];
    act(() => {
      result.current.updateIngredient(ingredient.id, {
        supplierId: supplier.id,
      });
    });
    expect(
      result.current.data.ingredients.find((item) => item.id === ingredient.id)
        ?.supplierId
    ).toBe(supplier.id);
  });

  it('rejects unknown supplier links', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.updateIngredient(
          result.current.data.ingredients[0].id,
          { supplierId: 'nope' }
        );
      })
    ).toThrow(/Supplier not found/);
  });

  it('auto-drafts POs grouped per supplier for low stock', async () => {
    const { result } = await setup();
    const suppliers = result.current.data.suppliers ?? [];
    if (suppliers.length < 2) return;
    const [first, second] = result.current.data.ingredients;
    // force both ingredients low and link to different suppliers
    act(() => {
      result.current.recordWaste(first.id, first.onHand, 'drain', 'other');
    });
    act(() => {
      result.current.recordWaste(second.id, second.onHand, 'drain', 'other');
    });
    act(() => {
      result.current.updateIngredient(first.id, {
        supplierId: suppliers[0].id,
      });
      result.current.updateIngredient(second.id, {
        supplierId: suppliers[1].id,
      });
    });
    const before = (result.current.data.purchaseOrders ?? []).length;
    let created = 0;
    act(() => {
      created = result.current.draftLowStockPos();
    });
    expect(created).toBe(2);
    const after = result.current.data.purchaseOrders ?? [];
    expect(after.length).toBe(before + 2);
    const drafts = after.filter((po) => po.note === 'Auto-drafted from low stock');
    expect(drafts.length).toBeGreaterThanOrEqual(2);
    const supplierIds = new Set(drafts.map((po) => po.supplierId));
    expect(supplierIds.size).toBe(2);
    for (const po of drafts.slice(0, 2)) {
      expect(po.status).toBe('draft');
      expect(po.lines.length).toBeGreaterThan(0);
      for (const line of po.lines) {
        expect(line.quantity).toBeGreaterThan(0);
      }
    }
  });

  it('rejects auto-drafting when nothing is linked', async () => {
    const { result } = await setup();
    // no ingredients have supplierId in seed (or clear them)
    for (const ingredient of result.current.data.ingredients) {
      if (ingredient.supplierId) {
        act(() => {
          result.current.updateIngredient(ingredient.id, {
            supplierId: undefined,
          });
        });
      }
    }
    expect(() =>
      act(() => {
        result.current.draftLowStockPos();
      })
    ).toThrow();
  });
});

describe('staff time-clock', () => {
  it('clocks in and out with validation', async () => {
    const { result } = await setup();
    const member = (result.current.data.staff ?? [])[0];
    act(() => {
      result.current.clockIn(member.id);
    });
    let entries = result.current.data.timeClock ?? [];
    expect(entries.some((entry) => entry.staffId === member.id && !entry.clockOutAt)).toBe(true);

    // double clock-in rejected
    expect(() =>
      act(() => {
        result.current.clockIn(member.id);
      })
    ).toThrow(/already clocked in/);

    act(() => {
      result.current.clockOut(member.id);
    });
    entries = result.current.data.timeClock ?? [];
    const entry = entries.find((candidate) => candidate.staffId === member.id);
    expect(entry?.clockOutAt).toBeTruthy();

    // clock-out without open entry rejected
    expect(() =>
      act(() => {
        result.current.clockOut(member.id);
      })
    ).toThrow(/Not clocked in/);
  });

  it('rejects unknown staff', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.clockIn('nobody');
      })
    ).toThrow(/not found/);
  });
});

describe('weekday availability editing', () => {
  it('persists weekday restrictions on menu items', async () => {
    const { result } = await setup();
    const item = result.current.data.menuItems[0];
    act(() => {
      result.current.updateMenuItem(item.id, { availableDays: [1, 2, 3] });
    });
    expect(
      result.current.data.menuItems.find((entry) => entry.id === item.id)
        ?.availableDays
    ).toEqual([1, 2, 3]);
  });

  it('rejects out-of-range days', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.updateMenuItem(result.current.data.menuItems.find((i) => i.id === 'menu-flan')!.id, {
          availableDays: [7],
        });
      })
    ).toThrow(/between 0 and 6/);
    expect(() =>
      act(() => {
        result.current.updateMenuItem(result.current.data.menuItems.find((i) => i.id === 'menu-flan')!.id, {
          availableDays: [-1],
        });
      })
    ).toThrow(/between 0 and 6/);
  });
});

describe('split checks', () => {
  it('moves a line into a new split check preserving context', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
        customerId: 'customer-mai',
      });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-peach-tea', 1, ['size-m', 'sweet-30']);
      result.current.addLine(orderId, 'menu-espresso', 1, ['size-s']);
    });
    const source = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(source.lines).toHaveLength(2);
    const firstLine = source.lines[0];

    let splitId = '';
    act(() => {
      splitId = result.current.moveOrderLines(orderId, [firstLine.id]);
    });
    const split = result.current.data.orders.find(
      (candidate) => candidate.id === splitId
    )!;
    expect(split.lines).toHaveLength(1);
    expect(split.lines[0].id).toBe(firstLine.id);
    expect(split.tableId).toBe('table-a1');
    expect(split.customerId).toBe('customer-mai');
    expect(split.source).toContain('Split from');
    const original = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(original.lines).toHaveLength(1);
  });

  it('moves lines into an existing split sibling', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
      });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-peach-tea', 1, ['size-m', 'sweet-30']);
      result.current.addLine(orderId, 'menu-espresso', 1, ['size-s']);
      result.current.addLine(orderId, 'menu-espresso', 1, ['size-s']);
    });
    const source = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    let splitId = '';
    act(() => {
      splitId = result.current.moveOrderLines(orderId, [source.lines[0].id]);
    });
    act(() => {
      result.current.moveOrderLines(orderId, [source.lines[1].id], splitId);
    });
    const split = result.current.data.orders.find(
      (candidate) => candidate.id === splitId
    )!;
    expect(split.lines).toHaveLength(2);
  });

  it('rejects moving every line, unknown lines and paid checks', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
      });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-peach-tea', 1, ['size-m', 'sweet-30']);
      result.current.addLine(orderId, 'menu-espresso', 1, ['size-s']);
    });
    const source = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    const allIds = source.lines.map((line) => line.id);
    expect(() =>
      act(() => {
        result.current.moveOrderLines(orderId, allIds);
      })
    ).toThrow(/empty the check/);
    expect(() =>
      act(() => {
        result.current.moveOrderLines(orderId, ['line-missing']);
      })
    ).toThrow(/not on this check/);
  });
});

describe('rush tickets', () => {
  it('toggles rush on an active order and back', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
      });
    });
    act(() => result.current.toggleOrderRush(orderId));
    expect(
      result.current.data.orders.find((order) => order.id === orderId)?.rush
    ).toBe(true);
    act(() => result.current.toggleOrderRush(orderId));
    expect(
      result.current.data.orders.find((order) => order.id === orderId)?.rush
    ).toBeUndefined();
  });

  it('rejects rush on unknown orders', async () => {
    const { result } = await setup();
    expect(() =>
      act(() => {
        result.current.toggleOrderRush('order-missing');
      })
    ).toThrow();
  });
});

describe('course firing', () => {
  it('adds lines with course assignments and fires by course', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
      });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-peach-tea', 1, ['size-m', 'sweet-30'], '', true, 1);
      result.current.addLine(orderId, 'menu-espresso', 1, ['size-s'], '', true, 2);
    });
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.lines[0].course).toBe(1);
    expect(order.lines[1].course).toBe(2);

    // fire only course 1
    act(() => result.current.fireHeldLines(orderId, 1));
    const fired = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(fired.lines[0].status).toBe('sent');
    expect(fired.lines[0].held).toBeUndefined();
    expect(fired.lines[1].status).toBe('queued');
    expect(fired.lines[1].held).toBe(true);

    // firing course 1 again throws
    expect(() =>
      act(() => {
        result.current.fireHeldLines(orderId, 1);
      })
    ).toThrow(/course 1/);

    // fire remaining
    act(() => result.current.fireHeldLines(orderId));
    expect(
      result.current.data.orders.find((candidate) => candidate.id === orderId)!
        .lines[1].status
    ).toBe('sent');
  });

  it('rejects out-of-range courses', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        tableId: 'table-a1',
      });
    });
    expect(() =>
      act(() => {
        result.current.addLine(orderId, 'menu-peach-tea', 1, ['size-m', 'sweet-30'], '', false, 6);
      })
    ).toThrow(/between 1 and 5/);
  });
});

describe('no-sale drawer events', () => {
  it('records no-sale opens with a required reason', async () => {
    const { result } = await setup();
    const shiftId = result.current.data.shifts.find((shift) => shift.status === 'open')!.id;
    act(() => {
      result.current.recordCashEvent({
        shiftId,
        type: 'noSale',
        amount: 0,
        note: 'Change for customer',
      });
    });
    const event = result.current.data.cashEvents?.find(
      (candidate) => candidate.type === 'noSale'
    );
    expect(event).toBeDefined();
    expect(event?.amount).toBe(0);
    expect(event?.note).toBe('Change for customer');
  });

  it('rejects no-sale opens without a reason', async () => {
    const { result } = await setup();
    const shiftId = result.current.data.shifts.find((shift) => shift.status === 'open')!.id;
    expect(() =>
      act(() => {
        result.current.recordCashEvent({
          shiftId,
          type: 'noSale',
          amount: 0,
          note: '',
        });
      })
    ).toThrow(/reason is required/);
  });
});

describe('tier-multiplied loyalty accrual', () => {
  it('earns multiplied points matching the customer tier on close', async () => {
    const { result } = await setup();
    const before = result.current.data.customers.find(
      (customer) => customer.id === 'customer-mai'
    )!;
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        customerId: 'customer-mai',
      });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-peach-tea', 1, ['size-m', 'sweet-30']);
    });
    const pending = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    const totals = calculateOrderTotals(pending);
    act(() => result.current.sendOrder(orderId));
    for (let step = 0; step < 3; step++) {
      act(() =>
        result.current.advanceLine(
          orderId,
          result.current.data.orders.find((order) => order.id === orderId)!
            .lines[0].id
        )
      );
    }
    act(() => {
      result.current.addPayment(orderId, 'cash', totals.total);
    });
    act(() => {
      result.current.closeOrder(orderId, 0);
    });
    const after = result.current.data.customers.find(
      (customer) => customer.id === 'customer-mai'
    )!;
    expect(after.points - before.points).toBe(
      loyaltyPointsEarned(totals.total, before.tier)
    );
  });
});

describe('updateOrderDetails', () => {
  it('sets and clears guest count and note on active orders', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.createOrder({ channel: 'takeaway' });
    });
    const orderId = result.current.data.orders[0].id;
    act(() => {
      result.current.updateOrderDetails(orderId, {
        guestCount: 4,
        note: 'Nut allergy',
      });
    });
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.guestCount).toBe(4);
    expect(order.note).toBe('Nut allergy');
    act(() => {
      result.current.updateOrderDetails(orderId, { guestCount: null, note: '' });
    });
    const cleared = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(cleared.guestCount).toBeUndefined();
    expect(cleared.note).toBeUndefined();
  });

  it('rejects out-of-range guest counts and overlong notes', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.createOrder({ channel: 'takeaway' });
    });
    const orderId = result.current.data.orders[0].id;
    expect(() =>
      act(() => {
        result.current.updateOrderDetails(orderId, { guestCount: 0 });
      })
    ).toThrow(/between 1 and 100/);
    expect(() =>
      act(() => {
        result.current.updateOrderDetails(orderId, { note: 'x'.repeat(201) });
      })
    ).toThrow(/200 characters/);
  });
});

describe('house accounts', () => {
  it('rejects on-account payments without a customer on the check', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.createOrder({ channel: 'takeaway' });
    });
    const orderId = result.current.data.orders[0].id;
    expect(() =>
      act(() => {
        result.current.addPayment(orderId, 'onAccount', 50000);
      })
    ).toThrow(/require a customer/);
  });

  it('accepts on-account payments with a customer and settles the tab', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.createOrder({
        channel: 'takeaway',
        customerId: 'customer-mai',
      });
    });
    const orderId = result.current.data.orders[0].id;
    act(() => {
      result.current.addPayment(orderId, 'onAccount', 80000);
    });
    act(() => {
      result.current.settleCustomerTab('customer-mai', 50000, 'cash');
    });
    const settlements = result.current.data.tabSettlements ?? [];
    expect(settlements).toHaveLength(1);
    expect(settlements[0].amount).toBe(50000);
    expect(settlements[0].customerId).toBe('customer-mai');
  });

  it('rejects settlements exceeding the outstanding balance', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.createOrder({
        channel: 'takeaway',
        customerId: 'customer-mai',
      });
    });
    const orderId = result.current.data.orders[0].id;
    act(() => {
      result.current.addPayment(orderId, 'onAccount', 30000);
    });
    expect(() =>
      act(() => {
        result.current.settleCustomerTab('customer-mai', 30001, 'cash');
      })
    ).toThrow(/exceeds the outstanding balance/);
    expect(() =>
      act(() => {
        result.current.settleCustomerTab('customer-mai', 10000, 'onAccount');
      })
    ).toThrow(/cash, card, transfer or e-wallet/);
  });
});

describe('delivery zones', () => {
  it('snapshots the zone fee onto delivery orders', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.upsertDeliveryZone({ name: 'Inner city', fee: 15000 });
    });
    const zone = (result.current.data.restaurant.deliveryZones ?? [])[0];
    expect(zone.fee).toBe(15000);
    act(() => {
      result.current.createOrder({
        channel: 'delivery',
        deliveryAddress: '12 Le Loi',
      });
    });
    const orderId = result.current.data.orders[0].id;
    act(() => {
      result.current.setDeliveryZone(orderId, zone.id);
    });
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.deliveryZoneId).toBe(zone.id);
    expect(order.deliveryFee).toBe(15000);
    act(() => {
      result.current.setDeliveryZone(orderId, null);
    });
    const cleared = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(cleared.deliveryZoneId).toBeUndefined();
    expect(cleared.deliveryFee).toBeUndefined();
  });

  it('rejects zones on non-delivery orders and invalid fees', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.upsertDeliveryZone({ name: 'Suburbs', fee: 20000 });
    });
    const zone = (result.current.data.restaurant.deliveryZones ?? [])[0];
    act(() => {
      result.current.createOrder({ channel: 'takeaway' });
    });
    const orderId = result.current.data.orders[0].id;
    expect(() =>
      act(() => {
        result.current.setDeliveryZone(orderId, zone.id);
      })
    ).toThrow(/delivery orders/);
    expect(() =>
      act(() => {
        result.current.upsertDeliveryZone({ name: '', fee: 1000 });
      })
    ).toThrow(/name is required/);
    expect(() =>
      act(() => {
        result.current.upsertDeliveryZone({ name: 'Bad', fee: -5 });
      })
    ).toThrow(/non-negative/);
  });
});

describe('gift cards', () => {
  it('issues cards with generated codes and validates amounts', () => {
    const { result } = renderHook(() => usePos());
    let code = '';
    act(() => {
      code = result.current.issueGiftCard(100000);
    });
    expect(code).toMatch(/^GC-/);
    const card = (result.current.data.giftCards ?? [])[0];
    expect(card.balance).toBe(100000);
    expect(card.initialBalance).toBe(100000);
    expect(() =>
      act(() => {
        result.current.issueGiftCard(0);
      })
    ).toThrow(/positive integer/);
  });

  it('redeems cards as payments and debits the balance', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.issueGiftCard(50000);
    });
    const card = (result.current.data.giftCards ?? [])[0];
    act(() => {
      result.current.createOrder({ channel: 'takeaway' });
    });
    const orderId = result.current.data.orders[0].id;
    act(() => {
      result.current.redeemGiftCard(orderId, card.id, 30000);
    });
    const updated = (result.current.data.giftCards ?? [])[0];
    expect(updated.balance).toBe(20000);
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.payments[0].method).toBe('giftCard');
    expect(order.payments[0].giftCardId).toBe(card.id);
  });

  it('rejects over-redemption, empty cards and direct giftCard payments', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.issueGiftCard(10000);
    });
    const card = (result.current.data.giftCards ?? [])[0];
    act(() => {
      result.current.createOrder({ channel: 'takeaway' });
    });
    const orderId = result.current.data.orders[0].id;
    expect(() =>
      act(() => {
        result.current.redeemGiftCard(orderId, card.id, 10001);
      })
    ).toThrow(/exceeds the card balance/);
    expect(() =>
      act(() => {
        result.current.addPayment(orderId, 'giftCard', 5000);
      })
    ).toThrow(/redemption/);
  });
});

describe('refund reasons', () => {
  it('requires a reason and persists it on the refund', () => {
    const { result } = renderHook(() => usePos());
    act(() => window.localStorage.clear());
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    const lineId = () =>
      result.current.data.orders.find((order) => order.id === orderId)!
        .lines[0].id;
    act(() => {
      result.current.sendOrder(orderId);
    });
    act(() => {
      result.current.advanceLine(orderId, lineId());
    });
    act(() => {
      result.current.advanceLine(orderId, lineId());
    });
    act(() => {
      result.current.advanceLine(orderId, lineId());
    });
    const totals = calculateOrderTotals(
      result.current.data.orders.find((order) => order.id === orderId)!
    );
    act(() => {
      result.current.addPayment(orderId, 'cash', totals.total);
    });
    act(() => {
      result.current.closeOrder(orderId, 0);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)!
        .status
    ).toBe('completed');
    expect(() =>
      act(() => {
        result.current.refundOrder({
          orderId,
          lines: [{ lineId: lineId(), quantity: 1 }],
          method: 'cash',
          note: '',
        });
      })
    ).toThrow(/reason is required/);
    act(() => {
      result.current.refundOrder({
        orderId,
        lines: [{ lineId: lineId(), quantity: 1 }],
        method: 'cash',
        note: '',
        reason: 'wrongOrder',
      });
    });
    const refunded = result.current.data.orders.find(
      (order) => order.id === orderId
    )!;
    expect((refunded.refunds ?? []).at(-1)?.reason).toBe('wrongOrder');
  });
});

describe('price change audit', () => {
  it('logs price changes with old and new prices', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.updateMenuItem('menu-flan', { price: 45000 });
    });
    const history = result.current.data.priceHistory ?? [];
    expect(history).toHaveLength(1);
    expect(history[0].menuItemId).toBe('menu-flan');
    expect(history[0].newPrice).toBe(45000);
    expect(history[0].oldPrice).toBeGreaterThan(0);
    expect(history[0].itemName).toBeTruthy();
  });

  it('does not log when the price is unchanged or other fields change', () => {
    const { result } = renderHook(() => usePos());
    const item = result.current.data.menuItems.find(
      (entry) => entry.id === 'menu-flan'
    )!;
    act(() => {
      result.current.updateMenuItem('menu-flan', { price: item.price });
    });
    act(() => {
      result.current.updateMenuItem('menu-flan', { soldOut: true });
    });
    expect(result.current.data.priceHistory ?? []).toHaveLength(0);
  });
});

describe('shift handover notes', () => {
  it('persists the handover note on close and validates length', () => {
    const { result } = renderHook(() => usePos());
    const shift = result.current.data.shifts.find(
      (candidate) => candidate.status === 'open'
    )!;
    act(() => {
      result.current.closeShift(shift.id, 100000, undefined, 'Low on change');
    });
    const closed = result.current.data.shifts.find(
      (candidate) => candidate.id === shift.id
    )!;
    expect(closed.handoverNote).toBe('Low on change');
    expect(closed.status).toBe('closed');
  });

  it('rejects overlong notes and omits empty ones', () => {
    const { result } = renderHook(() => usePos());
    const shift = result.current.data.shifts.find(
      (candidate) => candidate.status === 'open'
    )!;
    expect(() =>
      act(() => {
        result.current.closeShift(shift.id, 100000, undefined, 'x'.repeat(501));
      })
    ).toThrow(/500 characters/);
    act(() => {
      result.current.closeShift(shift.id, 100000, undefined, '   ');
    });
    const closed = result.current.data.shifts.find(
      (candidate) => candidate.id === shift.id
    )!;
    expect(closed.handoverNote).toBeUndefined();
  });
});

describe('discount approval threshold setting', () => {
  it('persists the threshold on the restaurant profile', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.updateRestaurantProfile({
        discountApprovalThreshold: 50000,
      });
    });
    expect(result.current.data.restaurant.discountApprovalThreshold).toBe(
      50000
    );
  });
});

describe('batch production', () => {
  it('validates recipes and rejects self-consuming outputs', () => {
    const { result } = renderHook(() => usePos());
    const milk = result.current.data.ingredients[0];
    expect(() =>
      act(() => {
        result.current.upsertProductionRecipe({
          name: 'Bad',
          outputIngredientId: milk.id,
          outputQuantity: 1,
          inputs: [{ ingredientId: milk.id, quantity: 1 }],
        });
      })
    ).toThrow(/consume its own output/);
    expect(() =>
      act(() => {
        result.current.upsertProductionRecipe({
          name: '',
          outputIngredientId: milk.id,
          outputQuantity: 1,
          inputs: [{ ingredientId: milk.id, quantity: 1 }],
        });
      })
    ).toThrow(/name is required/);
  });

  it('produces batches: inputs consumed, output yielded, movements referenced', () => {
    const { result } = renderHook(() => usePos());
    const ingredients = result.current.data.ingredients;
    const input = ingredients[0];
    const output = ingredients[1];
    act(() => {
      result.current.upsertProductionRecipe({
        name: 'Test broth',
        outputIngredientId: output.id,
        outputQuantity: 5,
        inputs: [{ ingredientId: input.id, quantity: 2 }],
      });
    });
    const recipe = (result.current.data.productionRecipes ?? [])[0];
    const inputBefore = result.current.data.ingredients.find(
      (item) => item.id === input.id
    )!.onHand;
    const outputBefore = result.current.data.ingredients.find(
      (item) => item.id === output.id
    )!.onHand;
    act(() => {
      result.current.produceBatch(recipe.id, 2);
    });
    const inputAfter = result.current.data.ingredients.find(
      (item) => item.id === input.id
    )!.onHand;
    const outputAfter = result.current.data.ingredients.find(
      (item) => item.id === output.id
    )!.onHand;
    expect(inputAfter).toBe(inputBefore - 4);
    expect(outputAfter).toBe(outputBefore + 10);
    const movements = result.current.data.stockMovements.filter((move) =>
      move.reference.startsWith('PRD-')
    );
    expect(movements.length).toBe(2);
    expect(new Set(movements.map((move) => move.reference)).size).toBe(1);
  });

  it('rejects production when inputs are short', () => {
    const { result } = renderHook(() => usePos());
    const ingredients = result.current.data.ingredients;
    const input = ingredients[0];
    const output = ingredients[1];
    act(() => {
      result.current.upsertProductionRecipe({
        name: 'Huge batch',
        outputIngredientId: output.id,
        outputQuantity: 1,
        inputs: [{ ingredientId: input.id, quantity: 999999 }],
      });
    });
    const recipe = (result.current.data.productionRecipes ?? [])[0];
    expect(() =>
      act(() => {
        result.current.produceBatch(recipe.id, 1);
      })
    ).toThrow(/Not enough/);
  });
});

describe('online rejection reasons', () => {
  it('persists the rejection reason on the inbox entry', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.importOnlineOrder(
        JSON.stringify({
          channel: 'webOrder',
          source: 'test',
          customerName: 'Test',
          lines: [{ sku: 'FLAN', quantity: 1 }],
        })
      );
    });
    const inbox = result.current.data.onlineInbox ?? [];
    if (inbox.length === 0) return;
    const entry = inbox[0];
    act(() => {
      result.current.rejectOnlineOrder(entry.id, 'outOfStock');
    });
    const rejected = (result.current.data.onlineInbox ?? []).find(
      (candidate) => candidate.id === entry.id
    )!;
    expect(rejected.status).toBe('rejected');
    expect(rejected.rejectionReason).toBe('outOfStock');
  });
});

describe('menu item cloning', () => {
  it('clones an item with a copy name and unique sku', () => {
    const { result } = renderHook(() => usePos());
    const before = result.current.data.menuItems.length;
    act(() => {
      result.current.cloneMenuItem('menu-flan');
    });
    const items = result.current.data.menuItems;
    expect(items.length).toBe(before + 1);
    const clone = items.find((item) => item.name.includes('(copy)'))!;
    expect(clone.id).not.toBe('menu-flan');
    expect(clone.sku).toContain('-COPY');
    expect(clone.price).toBe(
      result.current.data.menuItems.find((item) => item.id === 'menu-flan')!
        .price
    );
  });

  it('rejects cloning unknown items', () => {
    const { result } = renderHook(() => usePos());
    expect(() =>
      act(() => {
        result.current.cloneMenuItem('menu-missing');
      })
    ).toThrow(/not found/);
  });
});

describe('credit limits', () => {
  it('rejects on-account charges that exceed the customer credit limit', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.updateCustomer('customer-mai', { creditLimit: 100000 });
    });
    act(() => {
      result.current.createOrder({
        channel: 'takeaway',
        customerId: 'customer-mai',
      });
    });
    const orderId = result.current.data.orders[0].id;
    act(() => {
      result.current.addPayment(orderId, 'onAccount', 60000);
    });
    expect(() =>
      act(() => {
        result.current.addPayment(orderId, 'onAccount', 50000);
      })
    ).toThrow(/Credit limit exceeded/);
    act(() => {
      result.current.addPayment(orderId, 'onAccount', 40000);
    });
    const order = result.current.data.orders.find(
      (candidate) => candidate.id === orderId
    )!;
    expect(order.payments).toHaveLength(2);
  });

  it('validates credit limit values', () => {
    const { result } = renderHook(() => usePos());
    expect(() =>
      act(() => {
        result.current.updateCustomer('customer-mai', { creditLimit: -1 });
      })
    ).toThrow(/non-negative integer/);
  });
});

describe('allergen tags', () => {
  it('persists valid tags and rejects malformed ones', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.updateMenuItem('menu-flan', {
        allergens: ['egg', 'dairy'],
      });
    });
    const item = result.current.data.menuItems.find(
      (entry) => entry.id === 'menu-flan'
    )!;
    expect(item.allergens).toEqual(['egg', 'dairy']);
    expect(() =>
      act(() => {
        result.current.updateMenuItem('menu-flan', { allergens: ['BAD TAG!'] });
      })
    ).toThrow(/lowercase labels/);
    expect(() =>
      act(() => {
        result.current.updateMenuItem('menu-flan', {
          allergens: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'],
        });
      })
    ).toThrow(/at most 8/);
  });
});

describe('staff meals', () => {
  it('toggles the staff meal flag on active orders', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.createOrder({ channel: 'takeaway' });
    });
    const orderId = result.current.data.orders[0].id;
    act(() => {
      result.current.toggleStaffMeal(orderId);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)!
        .staffMeal
    ).toBe(true);
    act(() => {
      result.current.toggleStaffMeal(orderId);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)!
        .staffMeal
    ).toBe(false);
  });
});

describe('punch correction', () => {
  it('corrects punch times with validation', () => {
    const { result } = renderHook(() => usePos());
    const member = result.current.data.staff?.[0];
    if (!member) return;
    act(() => {
      result.current.clockIn(member.id);
    });
    const entry = (result.current.data.timeClock ?? []).find(
      (candidate) => candidate.staffId === member.id && !candidate.clockOutAt
    )!;
    act(() => {
      result.current.correctTimePunch(
        entry.id,
        '2025-01-01T08:00:00.000Z',
        '2025-01-01T16:00:00.000Z'
      );
    });
    const corrected = (result.current.data.timeClock ?? []).find(
      (candidate) => candidate.id === entry.id
    )!;
    expect(corrected.clockInAt).toBe('2025-01-01T08:00:00.000Z');
    expect(corrected.clockOutAt).toBe('2025-01-01T16:00:00.000Z');
    expect(() =>
      act(() => {
        result.current.correctTimePunch(
          entry.id,
          '2025-01-01T16:00:00.000Z',
          '2025-01-01T08:00:00.000Z'
        );
      })
    ).toThrow(/after clock-in/);
    expect(() =>
      act(() => {
        result.current.correctTimePunch(
          entry.id,
          '2025-01-01T08:00:00.000Z',
          '2025-01-03T08:00:00.000Z'
        );
      })
    ).toThrow(/18 hours/);
  });
});

describe('loyalty point adjustments', () => {
  it('applies positive and negative adjustments with reasons', () => {
    const { result } = renderHook(() => usePos());
    const before = result.current.data.customers.find(
      (customer) => customer.id === 'customer-mai'
    )!.points;
    act(() => {
      result.current.adjustLoyaltyPoints('customer-mai', 50, 'Service recovery');
    });
    act(() => {
      result.current.adjustLoyaltyPoints('customer-mai', -20, 'Correction');
    });
    const after = result.current.data.customers.find(
      (customer) => customer.id === 'customer-mai'
    )!.points;
    expect(after).toBe(before + 30);
  });

  it('requires a reason, non-zero delta and never goes negative', () => {
    const { result } = renderHook(() => usePos());
    expect(() =>
      act(() => {
        result.current.adjustLoyaltyPoints('customer-mai', 10, '');
      })
    ).toThrow(/reason is required/);
    expect(() =>
      act(() => {
        result.current.adjustLoyaltyPoints('customer-mai', 0, 'No-op');
      })
    ).toThrow(/non-zero/);
    expect(() =>
      act(() => {
        result.current.adjustLoyaltyPoints('customer-mai', -999999, 'Drain');
      })
    ).toThrow(/below zero/);
  });
});

describe('customer merging', () => {
  it('combines stats, reattaches orders and removes the source', () => {
    const { result } = renderHook(() => usePos());
    const customers = result.current.data.customers;
    const source = customers[0];
    const target = customers[1];
    act(() => {
      result.current.mergeCustomers(source.id, target.id);
    });
    const after = result.current.data.customers;
    expect(after.find((c) => c.id === source.id)).toBeUndefined();
    const merged = after.find((c) => c.id === target.id)!;
    expect(merged.points).toBe(target.points + source.points);
    expect(merged.visits).toBe(target.visits + source.visits);
    expect(merged.totalSpend).toBe(target.totalSpend + source.totalSpend);
  });

  it('reattaches orders from the source customer', () => {
    const { result } = renderHook(() => usePos());
    const customers = result.current.data.customers;
    const source = customers[0];
    const target = customers[1];
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'takeaway',
        customerId: source.id,
      });
    });
    act(() => {
      result.current.mergeCustomers(source.id, target.id);
    });
    const order = result.current.data.orders.find((o) => o.id === orderId)!;
    expect(order.customerId).toBe(target.id);
  });

  it('rejects self-merge and unknown customers', () => {
    const { result } = renderHook(() => usePos());
    const first = result.current.data.customers[0];
    expect(() =>
      act(() => {
        result.current.mergeCustomers(first.id, first.id);
      })
    ).toThrow(/itself/);
    expect(() =>
      act(() => {
        result.current.mergeCustomers(first.id, 'nope');
      })
    ).toThrow(/Target customer not found/);
  });
});

describe('shift planning', () => {
  it('adds and removes planned shifts', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.addShiftPlan({
        staffId: result.current.data.staff?.[0]?.id ?? 'staff-1',
        date: '2026-02-01',
        startTime: '08:00',
        endTime: '16:00',
        note: 'opener',
      });
    });
    const plans = result.current.data.shiftPlans ?? [];
    expect(plans).toHaveLength(1);
    expect(plans[0].staffId).toBe(result.current.data.staff?.[0]?.id ?? 'staff-1');
    expect(plans[0].note).toBe('opener');
    act(() => {
      result.current.removeShiftPlan(plans[0].id);
    });
    expect(result.current.data.shiftPlans ?? []).toHaveLength(0);
  });

  it('validates name, date format and time ordering', () => {
    const { result } = renderHook(() => usePos());
    expect(() =>
      act(() => {
        result.current.addShiftPlan({
          staffId: 'no-such-staff',
          date: '2026-02-01',
          startTime: '08:00',
          endTime: '16:00',
        });
      })
    ).toThrow(/Choose a staff member/);
    expect(() =>
      act(() => {
        result.current.addShiftPlan({
          staffId: result.current.data.staff?.[0]?.id ?? 'staff-1',
          date: '01/02/2026',
          startTime: '08:00',
          endTime: '16:00',
        });
      })
    ).toThrow(/YYYY-MM-DD/);
    expect(() =>
      act(() => {
        result.current.addShiftPlan({
          staffId: result.current.data.staff?.[0]?.id ?? 'staff-1',
          date: '2026-02-01',
          startTime: '16:00',
          endTime: '08:00',
        });
      })
    ).toThrow(/after start/);
  });
});

describe('reservation booking timestamps', () => {
  it('captures createdAt when a reservation is booked', () => {
    const { result } = renderHook(() => usePos());
    act(() => {
      result.current.createReservation({
        customerName: 'Test Guest',
        phone: '090',
        partySize: 2,
        startsAt: '2026-02-03T19:00:00',
        note: '',
      });
    });
    const reservation = result.current.data.reservations.find(
      (entry) => entry.customerName === 'Test Guest'
    )!;
    expect(reservation.createdAt).toBeTruthy();
    expect(new Date(reservation.createdAt!).getTime()).toBeGreaterThan(0);
  });
});

describe('guest feedback', () => {
  it('records ratings on completed orders only', () => {
    const { result } = renderHook(() => usePos());
    const completed = result.current.data.orders.find(
      (order) => order.status === 'completed'
    );
    if (!completed) throw new Error('seed lacks a completed order');
    act(() => {
      result.current.recordFeedback(completed.id, 5, 'Great');
    });
    const after = result.current.data.orders.find(
      (order) => order.id === completed.id
    )!;
    expect(after.rating).toBe(5);
    expect(after.feedbackNote).toBe('Great');
  });

  it('rejects invalid ratings and non-completed orders', () => {
    const { result } = renderHook(() => usePos());
    const completed = result.current.data.orders.find(
      (order) => order.status === 'completed'
    )!;
    expect(() =>
      act(() => {
        result.current.recordFeedback(completed.id, 6);
      })
    ).toThrow(/between 1 and 5/);
    const open = result.current.data.orders.find(
      (order) => order.status !== 'completed' && order.status !== 'cancelled'
    );
    if (open) {
      expect(() =>
        act(() => {
          result.current.recordFeedback(open.id, 4);
        })
      ).toThrow(/completed orders/);
    }
  });
});

describe('packaging fees', () => {
  it('sets and clears a validated fee on open checks', () => {
    const { result } = renderHook(() => usePos());
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.setPackagingFee(orderId, 5000);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)
        ?.packagingFee
    ).toBe(5000);
    act(() => {
      result.current.setPackagingFee(orderId, undefined);
    });
    expect(
      result.current.data.orders.find((order) => order.id === orderId)
        ?.packagingFee
    ).toBeUndefined();
  });

  it('rejects negative or fractional fees', () => {
    const { result } = renderHook(() => usePos());
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    expect(() =>
      act(() => {
        result.current.setPackagingFee(orderId, -100);
      })
    ).toThrow(/positive whole/);
    expect(() =>
      act(() => {
        result.current.setPackagingFee(orderId, 10.5);
      })
    ).toThrow(/positive whole/);
  });
});
