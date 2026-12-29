import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { usePos } from './usePos';

async function setup() {
  const view = renderHook(() => usePos());
  await waitFor(() => expect(view.result.current.hydrated).toBe(true));
  return view;
}

describe('usePos workspace operations', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('creates a dine-in order, adds configured items and sends it to kitchen', async () => {
    const { result } = await setup();
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({
        channel: 'dineIn',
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
      result.current.closeOrder(orderId, {
        discountAmount: 0,
        payments: [{ method: 'card', amount: 37_800 }],
      });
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
    let orderId = '';
    act(() => {
      orderId = result.current.createOrder({ channel: 'takeaway' });
    });
    act(() => {
      result.current.addLine(orderId, 'menu-flan', 1, []);
    });
    expect(() =>
      result.current.closeOrder(orderId, {
        discountAmount: 0,
        payments: [{ method: 'cash', amount: 30_000 }],
      })
    ).toThrow('before payment');

    act(() => result.current.sendOrder(orderId));
    const lineId = result.current.data.orders.find(
      (order) => order.id === orderId
    )!.lines[0].id;
    act(() => result.current.advanceLine(orderId, lineId));
    act(() => result.current.advanceLine(orderId, lineId));
    expect(() =>
      result.current.closeOrder(orderId, {
        discountAmount: 0,
        payments: [{ method: 'cash', amount: 30_000 }],
      })
    ).toThrow('before payment');

    act(() => result.current.advanceLine(orderId, lineId));
    expect(() =>
      result.current.closeOrder(orderId, {
        discountAmount: 0,
        payments: [{ method: 'cash', amount: 1 }],
      })
    ).toThrow('Payment is short');
  });

  it('merges orders and releases the source table', async () => {
    const { result } = await setup();
    let first = '';
    let second = '';
    act(() => {
      first = result.current.createOrder({
        channel: 'dineIn',
        tableId: 'table-a1',
      });
    });
    act(() => {
      second = result.current.createOrder({
        channel: 'dineIn',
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
