'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  applyIngredientUsage,
  calculateOrderTotals,
  canCancelLine,
  deriveOrderStatus,
  derivePurchaseOrderStatus,
  refundAmountForLines,
  refundableQuantity,
  isWorkspaceData,
  LOYALTY_POINT_VALUE,
  loyaltyPointsForTotal,
  loyaltyPointsEarned,
  makeId,
  nextLineStatus,
  applicablePromotions,
  parseOnlineOrderPayload,
  serviceChargeRateForChannel,
  stockShortages,
  usageMovements,
  validateMenuItemDraft,
  validateModifierGroupDraft,
  validateOrder,
  validatePurchaseOrderDraft,
  weightedAverageCost,
  priceForChannel,
  customerTabBalance,
} from './pos';
import { createSeedWorkspace } from './seed';
import type {
  CashEvent,
  PriceChange,
  ProductionRecipe,
  Category,
  Customer,
  Promotion,
  RestaurantProfile,
  ServiceChargeByChannel,
  StaffMember,
  StaffRole,
  Tip,
  WaitlistEntry,
  OnlineInboxOrder,
  DiningTable,
  KitchenStation,
  LineStatus,
  MenuItem,
  ModifierGroup,
  RecipeLine,
  ModifierOption,
  Order,
  OrderChannel,
  Payment,
  PaymentMethod,
  PurchaseOrder,
  Refund,
  Reservation,
  StockMovement,
  Supplier,
  WorkspaceData,
  TimeClockEntry,
} from './types';

const STORAGE_KEY = 'open-pos.workspace.v1';

export interface CreateOrderInput {
  channel: OrderChannel;
  tableId?: string;
  customerId?: string;
  source?: string;
  staffId?: string;
  deliveryAddress?: string;
  deliveryPhone?: string;
}

export interface CloseOrderInput {
  discountAmount: number;
  payments: Array<{ method: PaymentMethod; amount: number }>;
}

export interface PosState {
  hydrated: boolean;
  hydrationError: string | null;
  corruptedPayload: string | null;
  recoverWorkspace: () => void;
  clearHydrationError: () => void;
  data: WorkspaceData;
  createOrder: (input: CreateOrderInput) => string;
  dispatchDelivery: (orderId: string, driverName: string) => void;
  markDelivered: (orderId: string) => void;
  addLine: (
    orderId: string,
    menuItemId: string,
    quantity: number,
    modifierIds?: string[],
    note?: string,
    held?: boolean,
    course?: number
  ) => void;
  fireHeldLines: (orderId: string, course?: number) => void;
  updateLineQuantity: (
    orderId: string,
    lineId: string,
    quantity: number
  ) => void;
  removeLine: (orderId: string, lineId: string) => void;
  sendOrder: (orderId: string) => void;
  advanceLine: (orderId: string, lineId: string) => void;
  cancelLine: (orderId: string, lineId: string, reason?: string) => void;
  closeOrder: (orderId: string, discountAmount: number) => void;
  addPayment: (orderId: string, method: PaymentMethod, amount: number) => void;
  addTip: (orderId: string, amount: number, method: PaymentMethod) => void;
  toggleStaffMeal: (orderId: string) => void;
  adjustLoyaltyPoints: (
    customerId: string,
    delta: number,
    reason: string
  ) => void;
  mergeCustomers: (sourceId: string, targetId: string) => void;
  recordFeedback: (orderId: string, rating: number, note?: string) => void;
  setPackagingFee: (orderId: string, amount: number | undefined) => void;
  addShiftPlan: (input: {
    staffId: string;
    date: string;
    startTime: string;
    endTime: string;
    note?: string;
  }) => void;
  removeShiftPlan: (planId: string) => void;
  correctTimePunch: (
    entryId: string,
    clockInAt: string,
    clockOutAt?: string
  ) => void;
  updateCustomer: (
    customerId: string,
    patch: Partial<Pick<Customer, 'name' | 'phone' | 'note' | 'creditLimit'>>
  ) => void;
  cloneMenuItem: (itemId: string) => string;
  upsertProductionRecipe: (
    input: Omit<ProductionRecipe, 'id'> & { id?: string }
  ) => void;
  removeProductionRecipe: (recipeId: string) => void;
  produceBatch: (recipeId: string, batches: number) => void;
  issueGiftCard: (amount: number, note?: string) => string;
  redeemGiftCard: (orderId: string, cardId: string, amount: number) => void;
  setDeliveryZone: (orderId: string, zoneId: string | null) => void;
  upsertDeliveryZone: (zone: { id?: string; name: string; fee: number }) => void;
  removeDeliveryZone: (zoneId: string) => void;
  settleCustomerTab: (
    customerId: string,
    amount: number,
    method: PaymentMethod,
    note?: string
  ) => void;
  removeTip: (orderId: string, tipId: string) => void;
  addToWaitlist: (input: {
    customerName: string;
    phone: string;
    partySize: number;
    note: string;
    quotedMinutes?: number;
  }) => void;
  seatWaitlistEntry: (entryId: string, tableId: string) => string;
  cancelWaitlistEntry: (entryId: string) => void;
  addPointsPayment: (orderId: string, points: number) => void;
  recordTransfer: (input: {
    ingredientId: string;
    direction: 'in' | 'out';
    quantity: number;
    location: string;
    note: string;
  }) => void;
  removePayment: (orderId: string, paymentId: string) => void;
  setLineDiscount: (orderId: string, lineId: string, amount: number) => void;
  updateServiceChargeConfig: (input: {
    defaultRate: number;
    byChannel: ServiceChargeByChannel;
  }) => void;
  createStaff: (input: { name: string; role: StaffRole; pin: string }) => string;
  toggleStaff: (staffId: string) => void;
  createPromotion: (input: {
    name: string;
    kind:
      | 'percent'
      | 'amount'
      | 'bxgy'
      | 'bundle'
      | 'categoryPercent'
      | 'cheapestFree'
      | 'secondCheapestFree';
    value: number;
    channel?: OrderChannel;
    availableFrom?: string;
    availableTo?: string;
    targetSku?: string;
    buyQuantity?: number;
    getQuantity?: number;
    bundleSkus?: string[];
    targetCategoryId?: string;
  }) => string;
  togglePromotion: (promotionId: string) => void;
  cancelOrder: (orderId: string, reason?: string) => void;
  mergeOrders: (sourceOrderId: string, targetOrderId: string) => void;
  splitLines: (orderId: string, lineIds: string[]) => string;
  duplicateOrder: (orderId: string) => string;
  moveTablePosition: (tableId: string, posX: number, posY: number) => void;
  moveOrderLines: (
    sourceOrderId: string,
    lineIds: string[],
    targetOrderId?: string
  ) => string;
  toggleOrderRush: (orderId: string) => void;
  updateOrderDetails: (
    orderId: string,
    patch: { guestCount?: number | null; note?: string }
  ) => void;
  transferOrder: (orderId: string, tableId: string) => void;
  openShift: (cashier: string, openingCash: number) => void;
  closeShift: (
    shiftId: string,
    closingCash: number,
    cashCounts?: { denomination: number; count: number }[],
    handoverNote?: string
  ) => void;
  updateRestaurantProfile: (
    patch: Partial<
      Pick<
        RestaurantProfile,
        | 'name'
        | 'address'
        | 'phone'
        | 'receiptFooter'
        | 'blindClose'
        | 'discountApprovalThreshold'
      >
    >
  ) => void;
  receiveStock: (
    ingredientId: string,
    quantity: number,
    unitCost: number,
    note: string,
    expiryDate?: string
  ) => void;
  createCustomer: (input: {
    name: string;
    phone: string;
    note: string;
  }) => string;
  createCategory: (name: string) => string;
  createMenuItem: (input: {
    name: string;
    sku: string;
    categoryId: string;
    station: KitchenStation;
    price: number;
    vatRate: number;
    modifierGroupIds: string[];
    recipe: RecipeLine[];
  }) => string;
  toggleSoldOut: (itemId: string) => void;
  updateMenuItem: (
    itemId: string,
    patch: Partial<
      Pick<
        MenuItem,
        | 'name'
        | 'price'
        | 'vatRate'
        | 'station'
        | 'categoryId'
        | 'active'
        | 'availableFrom'
        | 'availableTo'
        | 'soldOut'
        | 'targetPrepMinutes'
        | 'channelPrices'
        | 'availableDays'
        | 'allergens'
      >
    >
  ) => void;
  createTable: (input: {
    label: string;
    area: string;
    capacity: number;
  }) => string;
  createSupplier: (input: {
    name: string;
    phone: string;
    note: string;
  }) => string;
  toggleSupplier: (supplierId: string) => void;
  createPurchaseOrder: (input: {
    supplierId: string;
    lines: Array<{ ingredientId: string; quantity: number; unitCost: number }>;
    note: string;
  }) => string;
  sendPurchaseOrder: (purchaseOrderId: string) => void;
  receivePurchaseOrder: (
    purchaseOrderId: string,
    receipts: Array<{ ingredientId: string; quantity: number }>
  ) => void;
  cancelPurchaseOrder: (purchaseOrderId: string) => void;
  recordCashEvent: (input: {
    shiftId: string;
    type: 'payIn' | 'payOut' | 'noSale';
    amount: number;
    note: string;
  }) => void;
  refundOrder: (input: {
    orderId: string;
    lines: Array<{ lineId: string; quantity: number }>;
    method: PaymentMethod;
    note: string;
    reason?: string;
  }) => void;
  recordWaste: (
    ingredientId: string,
    quantity: number,
    note: string,
    reason?: string
  ) => void;
  updateIngredient: (
    ingredientId: string,
    patch: { supplierId?: string }
  ) => void;
  draftLowStockPos: () => number;
  createModifierGroup: (input: {
    name: string;
    minSelections: number;
    maxSelections: number;
    options: Array<{ name: string; priceDelta: number }>;
  }) => string;
  addModifierOption: (
    groupId: string,
    input: { name: string; priceDelta: number }
  ) => void;
  bumpReadyLines: (station?: KitchenStation) => number;
  setOrderServiceCharge: (orderId: string, rate: number) => void;
  countStock: (
    ingredientId: string,
    countedQuantity: number,
    note: string
  ) => void;
  recordStocktake: (
    entries: Array<{ ingredientId: string; counted: number }>,
    note: string
  ) => number;
  importOnlineOrder: (json: string) => string;
  acceptOnlineOrder: (inboxId: string) => string;
  rejectOnlineOrder: (inboxId: string, reason?: string) => void;
  createReservation: (input: Omit<Reservation, 'id' | 'status' | 'createdAt'>) => string;
  seatReservation: (reservationId: string) => string;
  cancelReservation: (reservationId: string) => void;
  markNoShow: (reservationId: string) => void;
  clockIn: (staffId: string) => void;
  clockOut: (staffId: string) => void;
  exportWorkspace: () => string;
  importWorkspace: (json: string) => void;
  resetWorkspace: () => void;
}

function parseWorkspace(json: string): WorkspaceData {
  const value: unknown = JSON.parse(json);
  if (!isWorkspaceData(value)) {
    throw new Error('This file is not a valid Open POS workspace export.');
  }
  return value;
}

function activeOrder(order: Order): boolean {
  return order.status !== 'completed' && order.status !== 'cancelled';
}

function findOrder(data: WorkspaceData, orderId: string): Order {
  const order = data.orders.find((candidate) => candidate.id === orderId);
  if (!order) throw new Error('Order not found.');
  return order;
}

function requireActiveOrder(data: WorkspaceData, orderId: string): Order {
  const order = findOrder(data, orderId);
  if (!activeOrder(order))
    throw new Error(`${order.number} is already closed.`);
  return order;
}

function modifierOptions(
  data: WorkspaceData,
  menuItemId: string,
  modifierIds: string[]
): ModifierOption[] {
  const item = data.menuItems.find((candidate) => candidate.id === menuItemId);
  if (!item) throw new Error('Menu item not found.');
  const groups = data.modifierGroups.filter((group) =>
    item.modifierGroupIds.includes(group.id)
  );
  const allOptions = groups.flatMap((group) =>
    group.options.map((option) => ({ ...option, groupId: group.id }))
  );
  const selected = modifierIds.map((id) => {
    const option = allOptions.find((candidate) => candidate.id === id);
    if (!option)
      throw new Error(`Modifier ${id} is not available for ${item.name}.`);
    return option;
  });
  for (const group of groups) {
    const count = selected.filter(
      (option) => option.groupId === group.id
    ).length;
    if (count < group.minSelections || count > group.maxSelections) {
      throw new Error(
        `${group.name} requires ${group.minSelections} to ${group.maxSelections} selection(s).`
      );
    }
  }
  return selected.map(({ id, name, priceDelta }) => ({ id, name, priceDelta }));
}

function syncTables(data: WorkspaceData): WorkspaceData['tables'] {
  return data.tables.map((table) => {
    const order = data.orders.find(
      (candidate) =>
        candidate.id === table.activeOrderId && activeOrder(candidate)
    );
    if (!order) {
      return {
        ...table,
        activeOrderId: undefined,
        status: table.status === 'cleaning' ? 'cleaning' : 'available',
      };
    }
    return {
      ...table,
      status:
        order.status === 'ready' || order.status === 'served'
          ? 'billed'
          : 'ordering',
    };
  });
}

function nextOrderNumber(data: WorkspaceData): string {
  const numeric = data.orders
    .map((order) => Number(order.number.replace(/\D/g, '')))
    .filter((value) => Number.isFinite(value));
  return `POS-${String(Math.max(1025, ...numeric) + 1).padStart(4, '0')}`;
}

export function usePos(): PosState {
  const [hydrated, setHydrated] = useState(false);
  const [hydrationError, setHydrationError] = useState<string | null>(null);
  const [corruptedPayload, setCorruptedPayload] = useState<string | null>(null);
  const [data, setData] = useState<WorkspaceData>(() => createSeedWorkspace());

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          setData(parseWorkspace(stored));
        } catch {
          setCorruptedPayload(stored);
          setHydrationError(
            'The saved workspace could not be read. It may be corrupted or exported by an incompatible version.'
          );
        }
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || hydrationError) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, hydrated, hydrationError]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        setData(parseWorkspace(event.newValue));
      } catch {}
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const createOrder = useCallback(
    (input: CreateOrderInput) => {
      if (input.channel === 'dineIn' && !input.tableId) {
        throw new Error('Dine-in orders require a table.');
      }
      if (
        input.channel === 'delivery' &&
        !(input.deliveryAddress ?? '').trim()
      ) {
        throw new Error('Delivery orders require an address.');
      }
      const table = data.tables.find(
        (candidate) => candidate.id === input.tableId
      );
      if (input.tableId && !table) throw new Error('Table not found.');
      if (table?.activeOrderId) {
        const existing = data.orders.find(
          (order) => order.id === table.activeOrderId
        );
        if (existing && activeOrder(existing)) {
          throw new Error(`${table.label} already has an active order.`);
        }
      }
      const id = makeId('order');
      const order: Order = {
        id,
        number: nextOrderNumber(data),
        channel: input.channel,
        tableId: input.tableId,
        customerId: input.customerId,
        status: 'open',
        lines: [],
        discountAmount: 0,
        serviceChargeRate: serviceChargeRateForChannel(
          data.restaurant,
          input.channel
        ),
        payments: [],
        openedAt: new Date().toISOString(),
        source: input.source,
        staffId: input.staffId,
        deliveryAddress:
          input.channel === 'delivery'
            ? input.deliveryAddress?.trim()
            : undefined,
        deliveryPhone:
          input.channel === 'delivery'
            ? input.deliveryPhone?.trim() || undefined
            : undefined,
      };
      setData((current) => {
        const next = {
          ...current,
          orders: [order, ...current.orders],
          tables: current.tables.map((candidate) =>
            candidate.id === input.tableId
              ? { ...candidate, status: 'seated' as const, activeOrderId: id }
              : candidate
          ),
        };
        return { ...next, tables: syncTables(next) };
      });
      return id;
    },
    [data]
  );

  const addLine = useCallback(
    (
      orderId: string,
      menuItemId: string,
      quantity: number,
      modifierIds: string[] = [],
      note = '',
      held = false,
      course?: number
    ) => {
      if (course !== undefined && (!Number.isInteger(course) || course < 1 || course > 5)) {
        throw new Error('Course must be between 1 and 5.');
      }
      const order = requireActiveOrder(data, orderId);
      const item = data.menuItems.find(
        (candidate) => candidate.id === menuItemId
      );
      if (!item) throw new Error('Menu item not found.');
      if (!item.active) throw new Error(`${item.name} is inactive.`);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error('Quantity must be positive.');
      }
      const modifiers = modifierOptions(data, menuItemId, modifierIds);
      const line = {
        id: makeId('line'),
        menuItemId,
        sku: item.sku,
        categoryId: item.categoryId,
        name: item.name,
        station: item.station,
        quantity,
        unitPrice: priceForChannel(item, order.channel),
        vatRate: item.vatRate,
        modifiers,
        note,
        status: 'queued' as const,
        held: held || undefined,
        course,
      };
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === order.id
            ? { ...candidate, lines: [...candidate.lines, line] }
            : candidate
        ),
      }));
    },
    [data]
  );

  const updateLineQuantity = useCallback(
    (orderId: string, lineId: string, quantity: number) => {
      const order = requireActiveOrder(data, orderId);
      const line = order.lines.find((candidate) => candidate.id === lineId);
      if (!line) throw new Error('Order line not found.');
      if (line.status !== 'queued') {
        throw new Error(
          'Only queued items can be changed. Add a correction line instead.'
        );
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error('Quantity must be positive.');
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? {
                ...candidate,
                lines: candidate.lines.map((item) =>
                  item.id === lineId ? { ...item, quantity } : item
                ),
              }
            : candidate
        ),
      }));
    },
    [data]
  );

  const removeLine = useCallback(
    (orderId: string, lineId: string) => {
      const order = requireActiveOrder(data, orderId);
      const line = order.lines.find((candidate) => candidate.id === lineId);
      if (!line) throw new Error('Order line not found.');
      if (!canCancelLine(line.status)) {
        throw new Error('Kitchen has already started this item.');
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? {
                ...candidate,
                lines: candidate.lines.filter((item) => item.id !== lineId),
              }
            : candidate
        ),
      }));
    },
    [data]
  );

  const fireHeldLines = useCallback(
    (orderId: string, course?: number) => {
      const order = requireActiveOrder(data, orderId);
      if (
        !order.lines.some(
          (line) =>
            line.status === 'queued' &&
            line.held &&
            (course === undefined || line.course === course)
        )
      ) {
        throw new Error(
          course === undefined
            ? 'There are no held items to fire.'
            : `No held items in course ${course}.`
        );
      }
      if (course !== undefined && (!Number.isInteger(course) || course < 1 || course > 5)) {
        throw new Error('Course must be between 1 and 5.');
      }
      const errors = validateOrder(order, data.menuItems);
      if (errors.length > 0) throw new Error(errors.join(' '));
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((candidate) => {
            if (candidate.id !== orderId) return candidate;
            const moved = {
              ...candidate,
              lines: candidate.lines.map((line) =>
                line.status === 'queued' &&
                line.held &&
                (course === undefined || line.course === course)
                  ? {
                      ...line,
                      held: undefined,
                      status: 'sent' as LineStatus,
                      sentAt: line.sentAt ?? new Date().toISOString(),
                    }
                  : line
              ),
            };
            return { ...moved, status: deriveOrderStatus(moved) };
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const sendOrder = useCallback(
    (orderId: string) => {
      const order = requireActiveOrder(data, orderId);
      if (
        !order.lines.some((line) => line.status === 'queued' && !line.held)
      ) {
        throw new Error('There are no queued items to send.');
      }
      const errors = validateOrder(order, data.menuItems);
      if (errors.length > 0) throw new Error(errors.join(' '));
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((candidate) => {
            if (candidate.id !== orderId) return candidate;
            const moved = {
              ...candidate,
              lines: candidate.lines.map((line) =>
                line.status === 'queued' && !line.held
                  ? {
                      ...line,
                      status: 'sent' as LineStatus,
                      sentAt: line.sentAt ?? new Date().toISOString(),
                    }
                  : line
              ),
            };
            return { ...moved, status: deriveOrderStatus(moved) };
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const advanceLine = useCallback(
    (orderId: string, lineId: string) => {
      const order = requireActiveOrder(data, orderId);
      const line = order.lines.find((candidate) => candidate.id === lineId);
      if (!line) throw new Error('Order line not found.');
      const nextStatus = nextLineStatus(line.status);
      if (!nextStatus) throw new Error('This item cannot move forward.');
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((candidate) => {
            if (candidate.id !== orderId) return candidate;
            const moved = {
              ...candidate,
              lines: candidate.lines.map((item) =>
                item.id === lineId
                  ? {
                      ...item,
                      status: nextStatus,
                      sentAt:
                        nextStatus === 'sent'
                          ? (item.sentAt ?? new Date().toISOString())
                          : item.sentAt,
                      readyAt:
                        nextStatus === 'ready'
                          ? (item.readyAt ?? new Date().toISOString())
                          : item.readyAt,
                    }
                  : item
              ),
            };
            return { ...moved, status: deriveOrderStatus(moved) };
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const cancelLine = useCallback(
    (orderId: string, lineId: string, reason?: string) => {
      const order = requireActiveOrder(data, orderId);
      const line = order.lines.find((candidate) => candidate.id === lineId);
      if (!line) throw new Error('Order line not found.');
      if (!canCancelLine(line.status)) {
        throw new Error('Only queued or sent items can be cancelled.');
      }
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((candidate) => {
            if (candidate.id !== orderId) return candidate;
            const moved = {
              ...candidate,
              lines: candidate.lines.map((item) =>
                item.id === lineId
                  ? {
                      ...item,
                      status: 'cancelled' as const,
                      cancelReason: reason?.trim() || undefined,
                    }
                  : item
              ),
            };
            return { ...moved, status: deriveOrderStatus(moved) };
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const addPayment = useCallback(
    (orderId: string, method: PaymentMethod, amount: number) => {
      requireActiveOrder(data, orderId);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Payment amount must be positive.');
      }
      if (method === 'giftCard') {
        throw new Error('Use gift-card redemption so the card balance is debited.');
      }
      if (method === 'onAccount') {
        const order = data.orders.find((candidate) => candidate.id === orderId);
        if (!order?.customerId) {
          throw new Error(
            'On-account payments require a customer on the check.'
          );
        }
        const customer = data.customers.find(
          (candidate) => candidate.id === order.customerId
        );
        if (!customer) {
          throw new Error('The check customer is no longer in the directory.');
        }
        if (customer.creditLimit !== undefined && customer.creditLimit > 0) {
          const outstanding = customerTabBalance(
            data.orders,
            data.tabSettlements ?? [],
            customer.id
          );
          if (outstanding + amount > customer.creditLimit) {
            throw new Error(
              `Credit limit exceeded: ${customer.name} owes ${outstanding} of a ${customer.creditLimit} limit.`
            );
          }
        }
      }
      const payment: Payment = {
        id: makeId('pay'),
        method,
        amount: Math.round(amount),
        tenderedAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, payments: [...candidate.payments, payment] }
            : candidate
        ),
      }));
    },
    [data]
  );

  const toggleStaffMeal = useCallback(
    (orderId: string) => {
      requireActiveOrder(data, orderId);
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, staffMeal: !candidate.staffMeal }
            : candidate
        ),
      }));
    },
    [data]
  );

  const adjustLoyaltyPoints = useCallback(
    (customerId: string, delta: number, reason: string) => {
      const customer = data.customers.find(
        (candidate) => candidate.id === customerId
      );
      if (!customer) throw new Error('Customer not found.');
      if (!Number.isInteger(delta) || delta === 0) {
        throw new Error('Adjustments must be non-zero whole points.');
      }
      if (!reason.trim()) {
        throw new Error('A reason is required for point adjustments.');
      }
      if (customer.points + delta < 0) {
        throw new Error(
          `Adjustment would take ${customer.name} below zero points.`
        );
      }
      setData((current) => ({
        ...current,
        customers: current.customers.map((candidate) =>
          candidate.id === customerId
            ? { ...candidate, points: candidate.points + delta }
            : candidate
        ),
      }));
    },
    [data.customers]
  );

  const mergeCustomers = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) {
        throw new Error('Cannot merge a customer into itself.');
      }
      const source = data.customers.find(
        (candidate) => candidate.id === sourceId
      );
      const target = data.customers.find(
        (candidate) => candidate.id === targetId
      );
      if (!source) throw new Error('Source customer not found.');
      if (!target) throw new Error('Target customer not found.');
      setData((current) => ({
        ...current,
        customers: current.customers
          .filter((candidate) => candidate.id !== sourceId)
          .map((candidate) =>
            candidate.id === targetId
              ? {
                  ...candidate,
                  points: candidate.points + source.points,
                  visits: candidate.visits + source.visits,
                  totalSpend: candidate.totalSpend + source.totalSpend,
                  favoriteItemIds: [
                    ...new Set([
                      ...candidate.favoriteItemIds,
                      ...source.favoriteItemIds,
                    ]),
                  ],
                  note: [candidate.note, source.note]
                    .filter((note) => note.trim())
                    .join(' | '),
                }
              : candidate
          ),
        orders: current.orders.map((order) =>
          order.customerId === sourceId
            ? { ...order, customerId: targetId }
            : order
        ),
      }));
    },
    [data.customers]
  );

  const recordFeedback = useCallback(
    (orderId: string, rating: number, note?: string) => {
      const order = data.orders.find((candidate) => candidate.id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.status !== 'completed') {
        throw new Error('Feedback can only be recorded on completed orders.');
      }
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new Error('Rating must be a whole number between 1 and 5.');
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, rating, feedbackNote: note?.trim() || undefined }
            : candidate
        ),
      }));
    },
    [data.orders]
  );

  const setPackagingFee = useCallback(
    (orderId: string, amount: number | undefined) => {
      const order = data.orders.find((candidate) => candidate.id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.status === 'completed' || order.status === 'cancelled') {
        throw new Error('Cannot change the packaging fee on a closed check.');
      }
      if (
        amount !== undefined &&
        (!Number.isInteger(amount) || amount < 0 || amount > 1_000_000)
      ) {
        throw new Error('Packaging fee must be a positive whole đồng amount.');
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, packagingFee: amount || undefined }
            : candidate
        ),
      }));
    },
    [data.orders]
  );

  const addShiftPlan = useCallback(
    (input: {
      staffId: string;
      date: string;
      startTime: string;
      endTime: string;
      note?: string;
    }) => {
      if (!data.staff?.some((member) => member.id === input.staffId)) {
        throw new Error('Choose a staff member.');
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
        throw new Error('Date must be YYYY-MM-DD.');
      }
      if (
        !/^\d{2}:\d{2}$/.test(input.startTime) ||
        !/^\d{2}:\d{2}$/.test(input.endTime)
      ) {
        throw new Error('Times must be HH:MM.');
      }
      if (input.endTime <= input.startTime) {
        throw new Error('End time must be after start time.');
      }
      setData((current) => ({
        ...current,
        shiftPlans: [
          ...(current.shiftPlans ?? []),
          {
            id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            staffId: input.staffId,
            date: input.date,
            startTime: input.startTime,
            endTime: input.endTime,
            note: input.note?.trim() || undefined,
          },
        ],
      }));
    },
    [data.staff]
  );

  const removeShiftPlan = useCallback((planId: string) => {
    setData((current) => ({
      ...current,
      shiftPlans: (current.shiftPlans ?? []).filter(
        (plan) => plan.id !== planId
      ),
    }));
  }, []);

  const correctTimePunch = useCallback(
    (entryId: string, clockInAt: string, clockOutAt?: string) => {
      const entry = (data.timeClock ?? []).find(
        (candidate) => candidate.id === entryId
      );
      if (!entry) throw new Error('Time-clock entry not found.');
      const inTime = new Date(clockInAt).getTime();
      if (!Number.isFinite(inTime)) throw new Error('Clock-in time is invalid.');
      if (clockOutAt) {
        const outTime = new Date(clockOutAt).getTime();
        if (!Number.isFinite(outTime)) {
          throw new Error('Clock-out time is invalid.');
        }
        if (outTime <= inTime) {
          throw new Error('Clock-out must be after clock-in.');
        }
        if (outTime - inTime > 18 * 60 * 60 * 1000) {
          throw new Error('A single punch cannot span more than 18 hours.');
        }
      }
      setData((current) => ({
        ...current,
        timeClock: (current.timeClock ?? []).map((candidate) =>
          candidate.id === entryId
            ? {
                ...candidate,
                clockInAt: new Date(clockInAt).toISOString(),
                clockOutAt: clockOutAt
                  ? new Date(clockOutAt).toISOString()
                  : undefined,
              }
            : candidate
        ),
      }));
    },
    [data.timeClock]
  );

  const updateCustomer = useCallback(
    (
      customerId: string,
      patch: Partial<Pick<Customer, 'name' | 'phone' | 'note' | 'creditLimit'>>
    ) => {
      if (!data.customers.some((candidate) => candidate.id === customerId)) {
        throw new Error('Customer not found.');
      }
      if (patch.name !== undefined && !patch.name.trim()) {
        throw new Error('Customer name is required.');
      }
      if (
        patch.creditLimit !== undefined &&
        patch.creditLimit !== null &&
        (!Number.isInteger(patch.creditLimit) || patch.creditLimit < 0)
      ) {
        throw new Error('Credit limits must be non-negative integer đồng.');
      }
      setData((current) => ({
        ...current,
        customers: current.customers.map((candidate) =>
          candidate.id === customerId
            ? {
                ...candidate,
                ...(patch.name !== undefined
                  ? { name: patch.name.trim() }
                  : {}),
                ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
                ...(patch.note !== undefined ? { note: patch.note } : {}),
                ...(patch.creditLimit !== undefined
                  ? {
                      creditLimit:
                        patch.creditLimit && patch.creditLimit > 0
                          ? patch.creditLimit
                          : undefined,
                    }
                  : {}),
              }
            : candidate
        ),
      }));
    },
    [data.customers]
  );

  const cloneMenuItem = useCallback(
    (itemId: string) => {
      const source = data.menuItems.find((item) => item.id === itemId);
      if (!source) throw new Error('Menu item not found.');
      const clone = {
        ...source,
        id: makeId('menu'),
        name: `${source.name} (copy)`,
        sku: `${source.sku}-COPY`,
        soldOut: false,
      };
      if (
        data.menuItems.some(
          (item) => item.sku.toUpperCase() === clone.sku.toUpperCase()
        )
      ) {
        throw new Error(`${clone.sku} already exists — rename it first.`);
      }
      setData((current) => ({
        ...current,
        menuItems: [...current.menuItems, clone],
      }));
      return clone.id;
    },
    [data.menuItems]
  );

  const upsertProductionRecipe = useCallback(
    (input: Omit<ProductionRecipe, 'id'> & { id?: string }) => {
      if (!input.name.trim()) throw new Error('Recipe name is required.');
      if (!Number.isFinite(input.outputQuantity) || input.outputQuantity <= 0) {
        throw new Error('Output quantity must be positive.');
      }
      if (input.inputs.length === 0) {
        throw new Error('A production recipe needs at least one input.');
      }
      for (const inputLine of input.inputs) {
        if (!Number.isFinite(inputLine.quantity) || inputLine.quantity <= 0) {
          throw new Error('Input quantities must be positive.');
        }
        if (!data.ingredients.some((item) => item.id === inputLine.ingredientId)) {
          throw new Error('Production input references an unknown ingredient.');
        }
        if (inputLine.ingredientId === input.outputIngredientId) {
          throw new Error('A recipe cannot consume its own output.');
        }
      }
      if (!data.ingredients.some((item) => item.id === input.outputIngredientId)) {
        throw new Error('Output ingredient not found.');
      }
      setData((current) => {
        const recipes = current.productionRecipes ?? [];
        if (input.id) {
          if (!recipes.some((candidate) => candidate.id === input.id)) {
            throw new Error('Production recipe not found.');
          }
          return {
            ...current,
            productionRecipes: recipes.map((candidate) =>
              candidate.id === input.id
                ? { ...input, id: input.id, name: input.name.trim() }
                : candidate
            ),
          };
        }
        return {
          ...current,
          productionRecipes: [
            ...recipes,
            { ...input, id: makeId('recipe'), name: input.name.trim() },
          ],
        };
      });
    },
    [data.ingredients]
  );

  const removeProductionRecipe = useCallback((recipeId: string) => {
    setData((current) => ({
      ...current,
      productionRecipes: (current.productionRecipes ?? []).filter(
        (candidate) => candidate.id !== recipeId
      ),
    }));
  }, []);

  const produceBatch = useCallback(
    (recipeId: string, batches: number) => {
      const recipe = (data.productionRecipes ?? []).find(
        (candidate) => candidate.id === recipeId
      );
      if (!recipe) throw new Error('Production recipe not found.');
      if (!Number.isInteger(batches) || batches <= 0 || batches > 100) {
        throw new Error('Batches must be a whole number between 1 and 100.');
      }
      for (const inputLine of recipe.inputs) {
        const ingredient = data.ingredients.find(
          (item) => item.id === inputLine.ingredientId
        )!;
        const needed = inputLine.quantity * batches;
        if (needed > ingredient.onHand) {
          throw new Error(
            `Not enough ${ingredient.name}: need ${needed} ${ingredient.unit}, have ${ingredient.onHand}.`
          );
        }
      }
      const reference = `PRD-${Date.now().toString(36).toUpperCase()}`;
      const now = new Date().toISOString();
      setData((current) => {
        const movements: StockMovement[] = [];
        for (const inputLine of recipe.inputs) {
          movements.push({
            id: makeId('move'),
            ingredientId: inputLine.ingredientId,
            type: 'usage',
            quantity: inputLine.quantity * batches,
            reference,
            note: `Batch production: ${recipe.name} × ${batches}`,
            createdAt: now,
          });
        }
        movements.push({
          id: makeId('move'),
          ingredientId: recipe.outputIngredientId,
          type: 'adjustment',
          quantity: recipe.outputQuantity * batches,
          reference,
          note: `Batch production yield: ${recipe.name} × ${batches}`,
          createdAt: now,
        });
        return {
          ...current,
          ingredients: current.ingredients.map((item) => {
            const inputLine = recipe.inputs.find(
              (entry) => entry.ingredientId === item.id
            );
            if (inputLine) {
              return {
                ...item,
                onHand: item.onHand - inputLine.quantity * batches,
              };
            }
            if (item.id === recipe.outputIngredientId) {
              return {
                ...item,
                onHand: item.onHand + recipe.outputQuantity * batches,
              };
            }
            return item;
          }),
          stockMovements: [...movements, ...current.stockMovements],
        };
      });
    },
    [data.productionRecipes, data.ingredients]
  );

  const issueGiftCard = useCallback(
    (amount: number, note?: string) => {
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error('Gift cards must be issued with a positive integer balance.');
      }
      if (amount > 100_000_000) {
        throw new Error('Gift card balances are capped at 100.000.000 ₫.');
      }
      const code = `GC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const card = {
        id: makeId('gift'),
        code,
        initialBalance: amount,
        balance: amount,
        issuedAt: new Date().toISOString(),
        ...(note?.trim() ? { note: note.trim() } : {}),
      };
      setData((current) => ({
        ...current,
        giftCards: [...(current.giftCards ?? []), card],
      }));
      return code;
    },
    []
  );

  const redeemGiftCard = useCallback(
    (orderId: string, cardId: string, amount: number) => {
      requireActiveOrder(data, orderId);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Redemption amount must be positive.');
      }
      const card = (data.giftCards ?? []).find(
        (candidate) => candidate.id === cardId
      );
      if (!card) throw new Error('Gift card not found.');
      if (card.balance <= 0) throw new Error('This gift card is empty.');
      if (amount > card.balance) {
        throw new Error(
          `Redemption exceeds the card balance of ${card.balance}.`
        );
        }
      const payment: Payment = {
        id: makeId('pay'),
        method: 'giftCard',
        amount: Math.round(amount),
        tenderedAt: new Date().toISOString(),
        giftCardId: cardId,
      };
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, payments: [...candidate.payments, payment] }
            : candidate
        ),
        giftCards: (current.giftCards ?? []).map((candidate) =>
          candidate.id === cardId
            ? { ...candidate, balance: candidate.balance - Math.round(amount) }
            : candidate
        ),
      }));
    },
    [data]
  );

  const setDeliveryZone = useCallback(
    (orderId: string, zoneId: string | null) => {
      requireActiveOrder(data, orderId);
      const order = data.orders.find((candidate) => candidate.id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.channel !== 'delivery') {
        throw new Error('Delivery zones only apply to delivery orders.');
      }
      if (zoneId !== null) {
        const zone = (data.restaurant.deliveryZones ?? []).find(
          (candidate) => candidate.id === zoneId
        );
        if (!zone) throw new Error('Unknown delivery zone.');
        if (!Number.isInteger(zone.fee) || zone.fee < 0) {
          throw new Error('Zone fees must be non-negative integer đồng.');
        }
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) => {
          if (candidate.id !== orderId) return candidate;
          if (zoneId === null) {
            return {
              ...candidate,
              deliveryZoneId: undefined,
              deliveryFee: undefined,
            };
          }
          const zone = (current.restaurant.deliveryZones ?? []).find(
            (entry) => entry.id === zoneId
          )!;
          return {
            ...candidate,
            deliveryZoneId: zoneId,
            deliveryFee: zone.fee,
          };
        }),
      }));
    },
    [data]
  );

  const upsertDeliveryZone = useCallback(
    (zone: { id?: string; name: string; fee: number }) => {
      if (!zone.name.trim()) throw new Error('Zone name is required.');
      if (!Number.isInteger(zone.fee) || zone.fee < 0) {
        throw new Error('Zone fees must be non-negative integer đồng.');
      }
      if (zone.name.length > 60) throw new Error('Zone names are limited to 60 characters.');
      setData((current) => {
        const zones = current.restaurant.deliveryZones ?? [];
        if (zone.id) {
          if (!zones.some((candidate) => candidate.id === zone.id)) {
            throw new Error('Unknown delivery zone.');
          }
          return {
            ...current,
            restaurant: {
              ...current.restaurant,
              deliveryZones: zones.map((candidate) =>
                candidate.id === zone.id
                  ? { ...candidate, name: zone.name.trim(), fee: zone.fee }
                  : candidate
              ),
            },
          };
        }
        return {
          ...current,
          restaurant: {
            ...current.restaurant,
            deliveryZones: [
              ...zones,
              { id: makeId('zone'), name: zone.name.trim(), fee: zone.fee },
            ],
          },
        };
      });
    },
    []
  );

  const removeDeliveryZone = useCallback((zoneId: string) => {
    setData((current) => ({
      ...current,
      restaurant: {
        ...current.restaurant,
        deliveryZones: (current.restaurant.deliveryZones ?? []).filter(
          (candidate) => candidate.id !== zoneId
        ),
      },
    }));
  }, []);

  const settleCustomerTab = useCallback(
    (customerId: string, amount: number, method: PaymentMethod, note?: string) => {
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Settlement amount must be positive.');
      }
      if (method === 'onAccount' || method === 'loyaltyPoints') {
        throw new Error('Tabs can only be settled in cash, card, transfer or e-wallet.');
      }
      const customer = data.customers.find(
        (candidate) => candidate.id === customerId
      );
      if (!customer) throw new Error('Customer not found.');
      const outstanding = customerTabBalance(
        data.orders,
        data.tabSettlements ?? [],
        customerId
      );
      if (amount > outstanding) {
        throw new Error(
          `Settlement exceeds the outstanding balance of ${outstanding}.`
        );
      }
      const settlement = {
        id: makeId('settle'),
        customerId,
        amount: Math.round(amount),
        method,
        settledAt: new Date().toISOString(),
        ...(note?.trim() ? { note: note.trim() } : {}),
      };
      setData((current) => ({
        ...current,
        tabSettlements: [...(current.tabSettlements ?? []), settlement],
      }));
    },
    [data]
  );

  const addTip = useCallback(
    (orderId: string, amount: number, method: PaymentMethod) => {
      requireActiveOrder(data, orderId);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Tip amount must be positive.');
      }
      if (method === 'loyaltyPoints') {
        throw new Error('Tips cannot be paid with loyalty points.');
      }
      const tip: Tip = {
        id: makeId('tip'),
        amount: Math.round(amount),
        method,
        tenderedAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, tips: [...(candidate.tips ?? []), tip] }
            : candidate
        ),
      }));
    },
    [data]
  );

  const removeTip = useCallback((orderId: string, tipId: string) => {
    setData((current) => ({
      ...current,
      orders: current.orders.map((candidate) => {
        if (candidate.id !== orderId) return candidate;
        if (candidate.status !== 'open') return candidate;
        return {
          ...candidate,
          tips: (candidate.tips ?? []).filter((tip) => tip.id !== tipId),
        };
      }),
    }));
  }, []);

  const addToWaitlist = useCallback(
    (input: {
      customerName: string;
      phone: string;
      partySize: number;
      note: string;
      quotedMinutes?: number;
    }) => {
      if (!input.customerName.trim()) {
        throw new Error('Customer name is required.');
      }
      if (!Number.isInteger(input.partySize) || input.partySize <= 0) {
        throw new Error('Party size must be a positive whole number.');
      }
      if (input.quotedMinutes !== undefined && input.quotedMinutes < 0) {
        throw new Error('Quoted wait cannot be negative.');
      }
      const entry: WaitlistEntry = {
        id: makeId('wait'),
        customerName: input.customerName.trim(),
        phone: input.phone.trim(),
        partySize: input.partySize,
        note: input.note.trim(),
        quotedMinutes: input.quotedMinutes,
        status: 'waiting',
        addedAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        waitlist: [entry, ...(current.waitlist ?? [])],
      }));
    },
    []
  );

  const cancelWaitlistEntry = useCallback((entryId: string) => {
    setData((current) => ({
      ...current,
      waitlist: (current.waitlist ?? []).map((entry) =>
        entry.id === entryId && entry.status === 'waiting'
          ? { ...entry, status: 'cancelled' as const }
          : entry
      ),
    }));
  }, []);

  const addPointsPayment = useCallback(
    (orderId: string, points: number) => {
      const order = requireActiveOrder(data, orderId);
      if (!Number.isInteger(points) || points <= 0) {
        throw new Error('Points must be a positive whole number.');
      }
      const customer = data.customers.find(
        (candidate) => candidate.id === order.customerId
      );
      if (!customer) {
        throw new Error('Attach a customer to the check before redeeming points.');
      }
      const alreadyRedeemed = order.payments
        .filter((payment) => payment.method === 'loyaltyPoints')
        .reduce((sum, payment) => sum + (payment.points ?? 0), 0);
      if (points > customer.points - alreadyRedeemed) {
        throw new Error(
          `${customer.name} only has ${customer.points - alreadyRedeemed} point(s) available.`
        );
      }
      const amount = points * LOYALTY_POINT_VALUE;
      const totals = calculateOrderTotals(
        order,
        applicablePromotions(data.promotions ?? [], order.channel, new Date())
      );
      if (amount > Math.max(0, totals.balance)) {
        throw new Error('Points cannot exceed the remaining balance.');
      }
      const payment: Payment = {
        id: makeId('payment'),
        method: 'loyaltyPoints',
        amount,
        tenderedAt: new Date().toISOString(),
        points,
      };
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, payments: [...candidate.payments, payment] }
            : candidate
        ),
      }));
    },
    [data]
  );

  const recordTransfer = useCallback(
    (input: {
      ingredientId: string;
      direction: 'in' | 'out';
      quantity: number;
      location: string;
      note: string;
    }) => {
      const ingredient = data.ingredients.find(
        (candidate) => candidate.id === input.ingredientId
      );
      if (!ingredient) throw new Error('Ingredient not found.');
      if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
        throw new Error('Transfer quantity must be positive.');
      }
      if (!input.location.trim()) {
        throw new Error('Name the other location or branch.');
      }
      if (input.direction === 'out' && input.quantity > ingredient.onHand) {
        throw new Error(
          `Only ${ingredient.onHand} ${ingredient.unit} on hand — cannot transfer out ${input.quantity}.`
        );
      }
      const movement: StockMovement = {
        id: makeId('move'),
        ingredientId: input.ingredientId,
        type: input.direction === 'out' ? 'transferOut' : 'transferIn',
        quantity: input.quantity,
        reference: input.location.trim(),
        note: input.note.trim(),
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((candidate) =>
          candidate.id === input.ingredientId
            ? {
                ...candidate,
                onHand:
                  input.direction === 'out'
                    ? candidate.onHand - input.quantity
                    : candidate.onHand + input.quantity,
              }
            : candidate
        ),
        stockMovements: [movement, ...current.stockMovements],
      }));
    },
    [data.ingredients]
  );

  const removePayment = useCallback(
    (orderId: string, paymentId: string) => {
      requireActiveOrder(data, orderId);
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? {
                ...candidate,
                payments: candidate.payments.filter(
                  (payment) => payment.id !== paymentId
                ),
              }
            : candidate
        ),
      }));
    },
    [data]
  );

  const setLineDiscount = useCallback(
    (orderId: string, lineId: string, amount: number) => {
      const order = requireActiveOrder(data, orderId);
      const line = order.lines.find((candidate) => candidate.id === lineId);
      if (!line) throw new Error('Line not found.');
      if (line.status === 'cancelled') {
        throw new Error('Cannot discount a cancelled line.');
      }
      if (order.payments.length > 0) {
        throw new Error('Cannot change discounts after payment.');
      }
      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error('Discount cannot be negative.');
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? {
                ...candidate,
                lines: candidate.lines.map((item) =>
                  item.id === lineId
                    ? { ...item, discountAmount: Math.round(amount) }
                    : item
                ),
              }
            : candidate
        ),
      }));
    },
    [data]
  );

  const updateServiceChargeConfig = useCallback(
    (input: { defaultRate: number; byChannel: ServiceChargeByChannel }) => {
      const valid = (rate: number) =>
        Number.isFinite(rate) && rate >= 0 && rate <= 1;
      if (!valid(input.defaultRate)) {
        throw new Error('Default service charge must be between 0% and 100%.');
      }
      for (const rate of Object.values(input.byChannel)) {
        if (rate !== undefined && !valid(rate)) {
          throw new Error(
            'Channel service charge rates must be between 0% and 100%.'
          );
        }
      }
      setData((current) => ({
        ...current,
        restaurant: {
          ...current.restaurant,
          serviceChargeRate: input.defaultRate,
          serviceChargeByChannel: input.byChannel,
        },
      }));
    },
    []
  );

  const createStaff = useCallback(
    (input: { name: string; role: StaffRole; pin: string }) => {
      if (!input.name.trim()) throw new Error('Staff name is required.');
      if (!/^\d{4}$/.test(input.pin)) {
        throw new Error('PIN must be exactly 4 digits.');
      }
      const member: StaffMember = {
        id: makeId('staff'),
        name: input.name.trim(),
        role: input.role,
        pin: input.pin,
        active: true,
      };
      setData((current) => ({
        ...current,
        staff: [...(current.staff ?? []), member],
      }));
      return member.id;
    },
    []
  );

  const toggleStaff = useCallback((staffId: string) => {
    setData((current) => ({
      ...current,
      staff: (current.staff ?? []).map((candidate) =>
        candidate.id === staffId
          ? { ...candidate, active: !candidate.active }
          : candidate
      ),
    }));
  }, []);

  const createPromotion = useCallback(
    (input: {
      name: string;
      kind:
      | 'percent'
      | 'amount'
      | 'bxgy'
      | 'bundle'
      | 'categoryPercent'
      | 'cheapestFree'
      | 'secondCheapestFree';
      value: number;
      channel?: OrderChannel;
      availableFrom?: string;
      availableTo?: string;
      targetSku?: string;
      buyQuantity?: number;
      getQuantity?: number;
      bundleSkus?: string[];
      targetCategoryId?: string;
    }) => {
      if (!input.name.trim()) throw new Error('Promotion name is required.');
      if (input.kind === 'bundle') {
        const skus = (input.bundleSkus ?? []).map((sku) => sku.toUpperCase());
        if (skus.length < 2) {
          throw new Error('Bundle promotions need at least two items.');
        }
        for (const sku of skus) {
          if (!data.menuItems.some((item) => item.sku === sku)) {
            throw new Error(`Unknown item SKU ${sku}.`);
          }
        }
        if (!Number.isFinite(input.value) || input.value < 0) {
          throw new Error('Bundle price cannot be negative.');
        }
      } else if (input.kind === 'bxgy') {
        if (!input.targetSku?.trim()) {
          throw new Error('Buy-X-get-Y promotions need a target item.');
        }
        if (
          !data.menuItems.some(
            (item) => item.sku === input.targetSku!.trim().toUpperCase()
          )
        ) {
          throw new Error(`Unknown item SKU ${input.targetSku}.`);
        }
        if (!input.buyQuantity || input.buyQuantity <= 0) {
          throw new Error('Buy quantity must be positive.');
        }
        if (!input.getQuantity || input.getQuantity <= 0) {
          throw new Error('Free quantity must be positive.');
        }
      } else if (input.kind === 'categoryPercent') {
        if (!input.targetCategoryId) {
          throw new Error('Category promotions need a target category.');
        }
        if (
          !data.categories.some(
            (category) => category.id === input.targetCategoryId
          )
        ) {
          throw new Error('Unknown category.');
        }
        if (
          !Number.isFinite(input.value) ||
          input.value <= 0 ||
          input.value > 100
        ) {
          throw new Error('Category percent must be between 1 and 100.');
        }
      } else if (
        input.kind === 'cheapestFree' ||
        input.kind === 'secondCheapestFree'
      ) {
        if (!input.buyQuantity || input.buyQuantity <= 0) {
          throw new Error('Buy quantity must be positive.');
        }
        if (
          input.targetCategoryId &&
          !data.categories.some(
            (category) => category.id === input.targetCategoryId
          )
        ) {
          throw new Error('Unknown category.');
        }
      } else if (!Number.isFinite(input.value) || input.value <= 0) {
        throw new Error('Promotion value must be positive.');
      }
      if (input.kind === 'percent' && input.value > 100) {
        throw new Error('Percent promotions cannot exceed 100%.');
      }
      const timeOk = (value?: string) =>
        !value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
      if (!timeOk(input.availableFrom) || !timeOk(input.availableTo)) {
        throw new Error('Promotion times must use HH:mm 24-hour format.');
      }
      const promotion: Promotion = {
        id: makeId('promo'),
        name: input.name.trim(),
        kind: input.kind,
        value: input.value,
        channel: input.channel,
        active: true,
        availableFrom: input.availableFrom || undefined,
        availableTo: input.availableTo || undefined,
        targetSku:
          input.kind === 'bxgy'
            ? input.targetSku!.trim().toUpperCase()
            : undefined,
        getQuantity: input.kind === 'bxgy' ? input.getQuantity : undefined,
        bundleSkus:
          input.kind === 'bundle'
            ? (input.bundleSkus ?? []).map((sku) => sku.toUpperCase())
            : undefined,
        targetCategoryId:
          input.kind === 'categoryPercent' ||
          input.kind === 'cheapestFree' ||
          input.kind === 'secondCheapestFree'
            ? input.targetCategoryId || undefined
            : undefined,
        buyQuantity:
          input.kind === 'bxgy' ||
          input.kind === 'cheapestFree' ||
          input.kind === 'secondCheapestFree'
            ? input.buyQuantity
            : undefined,
      };
      setData((current) => ({
        ...current,
        promotions: [...(current.promotions ?? []), promotion],
      }));
      return promotion.id;
    },
    [data.menuItems, data.categories]
  );

  const togglePromotion = useCallback((promotionId: string) => {
    setData((current) => ({
      ...current,
      promotions: (current.promotions ?? []).map((candidate) =>
        candidate.id === promotionId
          ? { ...candidate, active: !candidate.active }
          : candidate
      ),
    }));
  }, []);

  const dispatchDelivery = useCallback(
    (orderId: string, driverName: string) => {
      const order = data.orders.find((candidate) => candidate.id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.channel !== 'delivery') {
        throw new Error('Only delivery orders can be dispatched.');
      }
      if (!activeOrder(order)) {
        throw new Error('Order is no longer active.');
      }
      if (!driverName.trim()) throw new Error('Driver name is required.');
      if (order.dispatchedAt) {
        throw new Error('Order is already dispatched.');
      }
      const dispatchedAt = new Date().toISOString();
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, driverName: driverName.trim(), dispatchedAt }
            : candidate
        ),
      }));
    },
    [data.orders]
  );

  const markDelivered = useCallback(
    (orderId: string) => {
      const order = data.orders.find((candidate) => candidate.id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.channel !== 'delivery') {
        throw new Error('Only delivery orders can be delivered.');
      }
      if (!order.dispatchedAt) {
        throw new Error('Order must be dispatched before delivery.');
      }
      if (order.deliveredAt) {
        throw new Error('Order is already delivered.');
      }
      const deliveredAt = new Date().toISOString();
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId ? { ...candidate, deliveredAt } : candidate
        ),
      }));
    },
    [data.orders]
  );

  const closeOrder = useCallback(
    (orderId: string, discountAmount: number) => {
      const order = requireActiveOrder(data, orderId);
      const errors = validateOrder(
        { ...order, discountAmount },
        data.menuItems
      );
      if (errors.length > 0) throw new Error(errors.join(' '));
      const unresolved = order.lines.filter((line) =>
        ['queued', 'sent', 'preparing', 'ready'].includes(line.status)
      );
      if (unresolved.length > 0) {
        throw new Error(
          'Send, prepare, serve or cancel every item before payment.'
        );
      }
      if (order.payments.length === 0) {
        throw new Error('Add at least one payment.');
      }
      const livePromotions = applicablePromotions(
        data.promotions ?? [],
        order.channel,
        new Date()
      );
      const candidate: Order = {
        ...order,
        discountAmount,
      };
      const totals = calculateOrderTotals(candidate, livePromotions);
      if (totals.paid < totals.total) {
        throw new Error(
          `Payment is short by ${(totals.total - totals.paid).toLocaleString('vi-VN')} ₫.`
        );
      }
      const shortages = stockShortages(
        data.ingredients,
        candidate,
        data.menuItems
      );
      if (shortages.length > 0) {
        const names = shortages
          .map((shortage) => {
            const ingredient = data.ingredients.find(
              (item) => item.id === shortage.ingredientId
            );
            return `${ingredient?.name ?? shortage.ingredientId} (${shortage.available}/${shortage.required})`;
          })
          .join(', ');
        throw new Error(`Insufficient stock: ${names}.`);
      }
      const closedAt = new Date().toISOString();
      const completed: Order = {
        ...candidate,
        appliedPromotions: totals.appliedPromotions,
        status: 'completed',
        closedAt,
      };
      setData((current) => {
        const movements = usageMovements(
          completed,
          current.menuItems,
          closedAt
        );
        const next: WorkspaceData = {
          ...current,
          ingredients: applyIngredientUsage(
            current.ingredients,
            completed,
            current.menuItems
          ),
          stockMovements: [...movements, ...current.stockMovements],
          orders: current.orders.map((item) =>
            item.id === orderId ? completed : item
          ),
          customers: current.customers.map((customer): Customer => {
            if (customer.id !== completed.customerId) return customer;
            const totalSpend = customer.totalSpend + totals.total;
            const pointsSpent = completed.payments
              .filter((payment) => payment.method === 'loyaltyPoints')
              .reduce((sum, payment) => sum + (payment.points ?? 0), 0);
            return {
              ...customer,
              visits: customer.visits + 1,
              totalSpend,
              points: Math.max(
                0,
                customer.points +
                  loyaltyPointsEarned(totals.total, customer.tier) -
                  pointsSpent
              ),
              tier:
                totalSpend >= 3_000_000
                  ? 'vip'
                  : totalSpend >= 1_000_000
                    ? 'regular'
                    : 'new',
            };
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const cancelOrder = useCallback(
    (orderId: string, reason?: string) => {
      const order = requireActiveOrder(data, orderId);
      const started = order.lines.some((line) =>
        ['preparing', 'ready', 'served'].includes(line.status)
      );
      if (started) {
        throw new Error(
          'Kitchen has already started this order; cancel individual lines instead.'
        );
      }
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((candidate) =>
            candidate.id === orderId
              ? {
                  ...candidate,
                  status: 'cancelled' as const,
                  cancelReason: reason?.trim() || undefined,
                  closedAt: new Date().toISOString(),
                  lines: candidate.lines.map((line) =>
                    line.status === 'cancelled'
                      ? line
                      : {
                          ...line,
                          status: 'cancelled' as const,
                          cancelReason: line.cancelReason ?? (reason?.trim() || undefined),
                        }
                  ),
                }
              : candidate
          ),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const duplicateOrder = useCallback(
    (orderId: string) => {
      const source = data.orders.find((candidate) => candidate.id === orderId);
      if (!source) throw new Error('Order not found.');
      const lines = source.lines.filter((line) => line.status !== 'cancelled');
      if (lines.length === 0) {
        throw new Error('Nothing to repeat — the order has no active lines.');
      }
      for (const line of lines) {
        const item = data.menuItems.find(
          (candidate) => candidate.id === line.menuItemId
        );
        if (!item || !item.active) {
          throw new Error(`${line.name} is no longer on the menu.`);
        }
      }
      const id = createOrder({
        channel: source.channel,
        tableId: source.tableId,
        customerId: source.customerId,
        source: `Repeat of ${source.number}`,
      });
      setData((current) => ({
        ...current,
        orders: current.orders.map((order) => {
          if (order.id !== id) return order;
          return {
            ...order,
            lines: lines.map((line) => ({
              ...line,
              id: makeId('line'),
              status: 'queued' as const,
              sentAt: undefined,
              readyAt: undefined,
              discountAmount: 0,
              cancelReason: undefined,
            })),
          };
        }),
      }));
      return id;
    },
    [createOrder, data.orders, data.menuItems]
  );

  const splitLines = useCallback(
    (orderId: string, lineIds: string[]) => {
      const order = requireActiveOrder(data, orderId);
      if (lineIds.length === 0) {
        throw new Error('Select at least one line to split.');
      }
      const movable = order.lines.filter(
        (line) => lineIds.includes(line.id) && line.status !== 'cancelled'
      );
      if (movable.length !== lineIds.length) {
        throw new Error('Some selected lines cannot move.');
      }
      const remaining = order.lines.filter((line) => !lineIds.includes(line.id));
      if (remaining.filter((line) => line.status !== 'cancelled').length === 0) {
        throw new Error('Cannot split every line — the check would be empty.');
      }
      if (order.payments.length > 0) {
        throw new Error('Remove recorded payments before splitting the check.');
      }
      const id = makeId('order');
      const newOrder: Order = {
        id,
        number: nextOrderNumber(data),
        channel: order.channel,
        customerId: order.customerId,
        status: 'open',
        lines: movable,
        discountAmount: 0,
        serviceChargeRate: order.serviceChargeRate,
        payments: [],
        staffId: order.staffId,
        openedAt: new Date().toISOString(),
        source: order.source,
      };
      setData((current) => {
        const next = {
          ...current,
          orders: [
            newOrder,
            ...current.orders.map((candidate) =>
              candidate.id === orderId
                ? { ...candidate, lines: remaining }
                : candidate
            ),
          ],
        };
        return { ...next, tables: syncTables(next) };
      });
      return id;
    },
    [data]
  );

  const moveTablePosition = useCallback(
    (tableId: string, posX: number, posY: number) => {
      setData((current) => ({
        ...current,
        tables: current.tables.map((table) =>
          table.id === tableId
            ? {
                ...table,
                posX: Math.min(Math.max(0, posX), 100),
                posY: Math.min(Math.max(0, posY), 100),
              }
            : table
        ),
      }));
    },
    []
  );

  const mergeOrders = useCallback(
    (sourceOrderId: string, targetOrderId: string) => {
      const source = requireActiveOrder(data, sourceOrderId);
      const target = requireActiveOrder(data, targetOrderId);
      if (source.id === target.id)
        throw new Error('Choose two different orders.');
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((candidate) => {
            if (candidate.id === source.id) {
              return {
                ...candidate,
                status: 'cancelled' as const,
                closedAt: new Date().toISOString(),
                note: undefined,
              };
            }
            if (candidate.id === target.id) {
              const merged = {
                ...candidate,
                lines: [...candidate.lines, ...source.lines],
              };
              return { ...merged, status: deriveOrderStatus(merged) };
            }
            return candidate;
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const updateOrderDetails = useCallback(
    (orderId: string, patch: { guestCount?: number | null; note?: string }) => {
      requireActiveOrder(data, orderId);
      if (patch.guestCount !== undefined && patch.guestCount !== null) {
        if (
          !Number.isInteger(patch.guestCount) ||
          patch.guestCount < 1 ||
          patch.guestCount > 100
        ) {
          throw new Error('Guest count must be between 1 and 100.');
        }
      }
      if (patch.note !== undefined && patch.note.length > 200) {
        throw new Error('Order notes are limited to 200 characters.');
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? {
                ...candidate,
                ...(patch.guestCount !== undefined
                  ? { guestCount: patch.guestCount ?? undefined }
                  : {}),
                ...(patch.note !== undefined
                  ? { note: patch.note.trim() || undefined }
                  : {}),
              }
            : candidate
        ),
      }));
    },
    [data]
  );

  const toggleOrderRush = useCallback(
    (orderId: string) => {
      requireActiveOrder(data, orderId);
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, rush: candidate.rush ? undefined : true }
            : candidate
        ),
      }));
    },
    [data]
  );

  const moveOrderLines = useCallback(
    (
      sourceOrderId: string,
      lineIds: string[],
      targetOrderId?: string
    ): string => {
      const source = requireActiveOrder(data, sourceOrderId);
      if (lineIds.length === 0) {
        throw new Error('Select at least one line to move.');
      }
      const unique = [...new Set(lineIds)];
      const moving = source.lines.filter((line) => unique.includes(line.id));
      if (moving.length !== unique.length) {
        throw new Error('Some lines are not on this check.');
      }
      if (moving.some((line) => line.status === 'cancelled')) {
        throw new Error('Cancelled lines cannot be moved.');
      }
      if (moving.length === source.lines.length) {
        throw new Error(
          'Move would empty the check — transfer or close it instead.'
        );
      }
      if (source.payments.length > 0) {
        throw new Error('Split checks before recording payments.');
      }
      if (targetOrderId === sourceOrderId) {
        throw new Error('Choose a different target check.');
      }
      const target = targetOrderId
        ? requireActiveOrder(data, targetOrderId)
        : undefined;
      if (target) {
        if (target.payments.length > 0) {
          throw new Error('Cannot move lines onto a check with payments.');
        }
        if (target.channel !== source.channel) {
          throw new Error('Checks must share the same channel.');
        }
      }
      const newOrderId = target ? target.id : makeId('order');
      setData((current) => {
        const freshSource = current.orders.find(
          (candidate) => candidate.id === sourceOrderId
        );
        if (!freshSource) return current;
        const movedLines = freshSource.lines.filter((line) =>
          unique.includes(line.id)
        );
        const remaining = freshSource.lines.filter(
          (line) => !unique.includes(line.id)
        );
        const orders = current.orders.map((candidate) => {
          if (candidate.id === sourceOrderId) {
            const updated = { ...candidate, lines: remaining };
            return { ...updated, status: deriveOrderStatus(updated) };
          }
          if (target && candidate.id === target.id) {
            const updated = {
              ...candidate,
              lines: [...candidate.lines, ...movedLines],
            };
            return { ...updated, status: deriveOrderStatus(updated) };
          }
          return candidate;
        });
        if (!target) {
          const created: Order = {
            id: newOrderId,
            number: nextOrderNumber(current),
            channel: freshSource.channel,
            tableId: freshSource.tableId,
            customerId: freshSource.customerId,
            status: 'open',
            lines: movedLines,
            discountAmount: 0,
            serviceChargeRate: freshSource.serviceChargeRate,
            payments: [],
            openedAt: new Date().toISOString(),
            source: `Split from ${freshSource.number}`,
            staffId: freshSource.staffId,
            deliveryAddress: freshSource.deliveryAddress,
            deliveryPhone: freshSource.deliveryPhone,
          };
          const withStatus = {
            ...created,
            status: deriveOrderStatus(created),
          };
          orders.push(withStatus);
        }
        const next = { ...current, orders };
        return { ...next, tables: syncTables(next) };
      });
      return newOrderId;
    },
    [data]
  );

  const transferOrder = useCallback(
    (orderId: string, tableId: string) => {
      requireActiveOrder(data, orderId);
      const table = data.tables.find((candidate) => candidate.id === tableId);
      if (!table) throw new Error('Table not found.');
      if (table.activeOrderId && table.activeOrderId !== orderId) {
        throw new Error(`${table.label} is occupied.`);
      }
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((candidate) =>
            candidate.id === orderId ? { ...candidate, tableId } : candidate
          ),
          tables: current.tables.map((candidate) => {
            if (candidate.id === tableId)
              return { ...candidate, activeOrderId: orderId };
            if (candidate.activeOrderId === orderId) {
              return { ...candidate, activeOrderId: undefined };
            }
            return candidate;
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
    },
    [data]
  );

  const openShift = useCallback(
    (cashier: string, openingCash: number) => {
      if (!cashier.trim()) throw new Error('Cashier name is required.');
      if (openingCash < 0) throw new Error('Opening cash cannot be negative.');
      if (data.shifts.some((shift) => shift.status === 'open')) {
        throw new Error('Close the current shift before opening another.');
      }
      const shift = {
        id: makeId('shift'),
        label: `Shift ${data.shifts.length + 1}`,
        cashier: cashier.trim(),
        openedAt: new Date().toISOString(),
        openingCash,
        status: 'open' as const,
      };
      setData((current) => ({
        ...current,
        shifts: [shift, ...current.shifts],
      }));
    },
    [data.shifts]
  );

  const closeShift = useCallback(
    (
      shiftId: string,
      closingCash: number,
      cashCounts?: { denomination: number; count: number }[],
      handoverNote?: string
    ) => {
      const shift = data.shifts.find((candidate) => candidate.id === shiftId);
      if (!shift) throw new Error('Shift not found.');
      if (shift.status !== 'open') throw new Error('Shift is already closed.');
      if (!Number.isFinite(closingCash) || closingCash < 0)
        throw new Error('Closing cash cannot be negative.');
      if (handoverNote !== undefined && handoverNote.length > 500) {
        throw new Error('Handover notes are limited to 500 characters.');
      }
      if (cashCounts) {
        const countedTotal = cashCounts.reduce(
          (sum, entry) => sum + entry.denomination * entry.count,
          0
        );
        if (countedTotal !== closingCash)
          throw new Error('Denomination count does not match closing cash.');
      }
      setData((current) => ({
        ...current,
        shifts: current.shifts.map((candidate) =>
          candidate.id === shiftId
            ? {
                ...candidate,
                status: 'closed' as const,
                closingCash,
                closedAt: new Date().toISOString(),
                ...(cashCounts ? { cashCounts } : {}),
                ...(handoverNote?.trim()
                  ? { handoverNote: handoverNote.trim() }
                  : {}),
              }
            : candidate
        ),
      }));
    },
    [data.shifts]
  );

  const updateRestaurantProfile = useCallback(
    (
      patch: Partial<
        Pick<
          RestaurantProfile,
          | 'name'
          | 'address'
          | 'phone'
          | 'receiptFooter'
          | 'blindClose'
          | 'discountApprovalThreshold'
        >
      >
    ) => {
      if (patch.name !== undefined && !patch.name.trim())
        throw new Error('Restaurant name is required.');
      setData((current) => ({
        ...current,
        restaurant: {
          ...current.restaurant,
          ...patch,
          ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        },
      }));
    },
    []
  );

  const receiveStock = useCallback(
    (
      ingredientId: string,
      quantity: number,
      unitCost: number,
      note: string,
      expiryDate?: string
    ) => {
      if (
        !data.ingredients.some((ingredient) => ingredient.id === ingredientId)
      ) {
        throw new Error('Ingredient not found.');
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error('Received quantity must be positive.');
      }
      if (unitCost < 0) throw new Error('Unit cost cannot be negative.');
      if (expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
        throw new Error('Expiry date must use YYYY-MM-DD format.');
      }
      const movement: StockMovement = {
        id: makeId('move'),
        ingredientId,
        type: 'purchase',
        quantity,
        unitCost,
        reference: `GRN-${Date.now().toString(36).toUpperCase()}`,
        note,
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((ingredient) =>
          ingredient.id === ingredientId
            ? {
                ...ingredient,
                onHand: ingredient.onHand + quantity,
                unitCost,
                expiryDate:
                  expiryDate &&
                  (!ingredient.expiryDate || expiryDate < ingredient.expiryDate)
                    ? expiryDate
                    : ingredient.expiryDate,
              }
            : ingredient
        ),
        stockMovements: [movement, ...current.stockMovements],
      }));
    },
    [data.ingredients]
  );

  const createCustomer = useCallback(
    (input: { name: string; phone: string; note: string }) => {
      if (!input.name.trim()) throw new Error('Customer name is required.');
      const customer: Customer = {
        id: makeId('customer'),
        name: input.name.trim(),
        phone: input.phone.trim(),
        tier: 'new',
        points: 0,
        visits: 0,
        totalSpend: 0,
        favoriteItemIds: [],
        note: input.note.trim(),
      };
      setData((current) => ({
        ...current,
        customers: [customer, ...current.customers],
      }));
      return customer.id;
    },
    []
  );

  const createCategory = useCallback((name: string) => {
    if (!name.trim()) throw new Error('Category name is required.');
    const category: Category = {
      id: makeId('cat'),
      name: name.trim(),
      sortOrder: Date.now() % 100000,
    };
    setData((current) => ({
      ...current,
      categories: [...current.categories, category],
    }));
    return category.id;
  }, []);

  const createMenuItem = useCallback(
    (input: {
      name: string;
      sku: string;
      categoryId: string;
      station: KitchenStation;
      price: number;
      vatRate: number;
      modifierGroupIds: string[];
      recipe: RecipeLine[];
    }) => {
      const errors = validateMenuItemDraft(input, data.menuItems);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const item: MenuItem = {
        id: makeId('menu'),
        sku: input.sku.trim().toUpperCase(),
        name: input.name.trim(),
        categoryId: input.categoryId,
        station: input.station,
        price: Math.round(input.price),
        vatRate: input.vatRate,
        active: true,
        modifierGroupIds: input.modifierGroupIds,
        recipe: input.recipe,
      };
      setData((current) => ({
        ...current,
        menuItems: [...current.menuItems, item],
      }));
      return item.id;
    },
    [data.menuItems]
  );

  const toggleSoldOut = useCallback((itemId: string) => {
    setData((current) => ({
      ...current,
      menuItems: current.menuItems.map((item) =>
        item.id === itemId ? { ...item, soldOut: !item.soldOut } : item
      ),
    }));
  }, []);

  const updateMenuItem = useCallback(
    (
      itemId: string,
      patch: Partial<
        Pick<
          MenuItem,
          | 'name'
          | 'price'
          | 'vatRate'
          | 'station'
          | 'categoryId'
          | 'active'
          | 'availableFrom'
          | 'availableTo'
          | 'soldOut'
          | 'targetPrepMinutes'
          | 'channelPrices'
          | 'availableDays'
          | 'allergens'
        >
      >
    ) => {
      const timeOk = (value?: string) =>
        value === undefined ||
        value === '' ||
        /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
      if (!timeOk(patch.availableFrom) || !timeOk(patch.availableTo)) {
        throw new Error('Availability times must use HH:mm 24-hour format.');
      }
      if (
        patch.targetPrepMinutes !== undefined &&
        patch.targetPrepMinutes <= 0
      ) {
        throw new Error('Target prep time must be positive.');
      }
      if (patch.channelPrices) {
        for (const value of Object.values(patch.channelPrices)) {
          if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
            throw new Error('Channel prices cannot be negative.');
          }
        }
      }
      if (
        patch.availableDays &&
        patch.availableDays.some(
          (day) => !Number.isInteger(day) || day < 0 || day > 6
        )
      ) {
        throw new Error('Available days must be integers between 0 and 6.');
      }
      if (!data.menuItems.some((item) => item.id === itemId)) {
        throw new Error('Menu item not found.');
      }
      if (patch.price !== undefined && patch.price < 0) {
        throw new Error('Price cannot be negative.');
      }
      if (
        patch.vatRate !== undefined &&
        (patch.vatRate < 0 || patch.vatRate > 1)
      ) {
        throw new Error('VAT rate must be between 0% and 100%.');
      }
      if (patch.name !== undefined && !patch.name.trim()) {
        throw new Error('Item name is required.');
      }
      if (patch.allergens !== undefined) {
        if (patch.allergens.length > 8) {
          throw new Error('Items can carry at most 8 allergen tags.');
        }
        for (const tag of patch.allergens) {
          if (!/^[a-z][a-z0-9-]{0,23}$/.test(tag)) {
            throw new Error(
              'Allergen tags must be short lowercase labels (e.g. peanut, shellfish).'
            );
          }
        }
      }
      setData((current) => {
        const before = current.menuItems.find((item) => item.id === itemId);
        const priceChanged =
          before &&
          patch.price !== undefined &&
          Math.round(patch.price) !== before.price;
        const audit: PriceChange | null = priceChanged
          ? {
              id: makeId('price'),
              menuItemId: itemId,
              itemName: patch.name?.trim() ?? before!.name,
              oldPrice: before!.price,
              newPrice: Math.round(patch.price!),
              changedAt: new Date().toISOString(),
            }
          : null;
        return {
          ...current,
          menuItems: current.menuItems.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  ...patch,
                  name: patch.name?.trim() ?? item.name,
                  price:
                    patch.price !== undefined
                      ? Math.round(patch.price)
                      : item.price,
                }
              : item
          ),
          ...(audit
            ? { priceHistory: [audit, ...(current.priceHistory ?? [])] }
            : {}),
        };
      });
    },
    [data.menuItems]
  );

  const createTable = useCallback(
    (input: { label: string; area: string; capacity: number }) => {
      if (!input.label.trim()) throw new Error('Table label is required.');
      if (input.capacity <= 0) throw new Error('Capacity must be positive.');
      if (
        data.tables.some(
          (table) =>
            table.label.toLowerCase() === input.label.trim().toLowerCase()
        )
      ) {
        throw new Error(`Table ${input.label} already exists.`);
      }
      const table: DiningTable = {
        id: makeId('table'),
        label: input.label.trim(),
        area: input.area.trim() || 'Main',
        capacity: input.capacity,
        status: 'available',
      };
      setData((current) => ({
        ...current,
        tables: [...current.tables, table],
      }));
      return table.id;
    },
    [data.tables]
  );

  const createSupplier = useCallback(
    (input: { name: string; phone: string; note: string }) => {
      if (!input.name.trim()) throw new Error('Supplier name is required.');
      const supplier: Supplier = {
        id: makeId('supplier'),
        name: input.name.trim(),
        phone: input.phone.trim(),
        note: input.note.trim(),
        active: true,
      };
      setData((current) => ({
        ...current,
        suppliers: [supplier, ...(current.suppliers ?? [])],
      }));
      return supplier.id;
    },
    []
  );

  const toggleSupplier = useCallback((supplierId: string) => {
    setData((current) => ({
      ...current,
      suppliers: (current.suppliers ?? []).map((supplier) =>
        supplier.id === supplierId
          ? { ...supplier, active: !supplier.active }
          : supplier
      ),
    }));
  }, []);

  const createPurchaseOrder = useCallback(
    (input: {
      supplierId: string;
      lines: Array<{ ingredientId: string; quantity: number; unitCost: number }>;
      note: string;
    }) => {
      const errors = validatePurchaseOrderDraft({
        supplierId: input.supplierId,
        lines: input.lines,
        suppliers: data.suppliers ?? [],
        ingredients: data.ingredients,
      });
      if (errors.length > 0) throw new Error(errors.join(' '));
      const numeric = (data.purchaseOrders ?? [])
        .map((po) => Number(po.number.replace(/^PO-/, '')))
        .filter((value) => Number.isFinite(value));
      const nextNumber = (numeric.length === 0 ? 0 : Math.max(...numeric)) + 1;
      const purchaseOrder: PurchaseOrder = {
        id: makeId('po'),
        number: `PO-${nextNumber.toString().padStart(4, '0')}`,
        supplierId: input.supplierId,
        status: 'draft',
        lines: input.lines.map((line) => ({
          ingredientId: line.ingredientId,
          quantity: line.quantity,
          unitCost: line.unitCost,
          receivedQuantity: 0,
        })),
        note: input.note.trim(),
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        purchaseOrders: [purchaseOrder, ...(current.purchaseOrders ?? [])],
      }));
      return purchaseOrder.id;
    },
    [data.suppliers, data.ingredients, data.purchaseOrders]
  );

  const sendPurchaseOrder = useCallback((purchaseOrderId: string) => {
    setData((current) => ({
      ...current,
      purchaseOrders: (current.purchaseOrders ?? []).map((po) => {
        if (po.id !== purchaseOrderId) return po;
        if (po.status !== 'draft') return po;
        return {
          ...po,
          status: 'ordered',
          orderedAt: new Date().toISOString(),
        };
      }),
    }));
  }, []);

  const receivePurchaseOrder = useCallback(
    (
      purchaseOrderId: string,
      receipts: Array<{ ingredientId: string; quantity: number }>
    ) => {
      const po = (data.purchaseOrders ?? []).find(
        (candidate) => candidate.id === purchaseOrderId
      );
      if (!po) throw new Error('Purchase order not found.');
      if (po.status === 'draft') {
        throw new Error('Send the purchase order before receiving.');
      }
      if (po.status === 'received' || po.status === 'cancelled') {
        throw new Error('This purchase order is already closed.');
      }
      const now = new Date().toISOString();
      const movements: StockMovement[] = [];
      const deltas = new Map<string, { quantity: number; unitCost: number }>();
      for (const receipt of receipts) {
        const line = po.lines.find(
          (candidate) => candidate.ingredientId === receipt.ingredientId
        );
        if (!line) throw new Error('Receipt references an unknown line.');
        const ingredient = data.ingredients.find(
          (candidate) => candidate.id === receipt.ingredientId
        );
        if (!ingredient) throw new Error('Ingredient not found.');
        if (!Number.isFinite(receipt.quantity) || receipt.quantity < 0) {
          throw new Error(`${ingredient.name}: quantity cannot be negative.`);
        }
        const outstanding = line.quantity - line.receivedQuantity;
        if (receipt.quantity > outstanding) {
          throw new Error(
            `${ingredient.name}: cannot receive more than the outstanding ${outstanding} ${ingredient.unit}.`
          );
        }
        if (receipt.quantity === 0) continue;
        deltas.set(line.ingredientId, {
          quantity: receipt.quantity,
          unitCost: line.unitCost,
        });
      }
      if (deltas.size === 0) {
        throw new Error('Enter a quantity for at least one line.');
      }
      setData((current) => {
        for (const [ingredientId, delta] of deltas) {
          const ingredient = current.ingredients.find(
            (candidate) => candidate.id === ingredientId
          );
          if (!ingredient) continue;
          movements.push({
            id: makeId('move'),
            ingredientId,
            type: 'purchase',
            quantity: delta.quantity,
            unitCost: delta.unitCost,
            reference: po.number,
            note: `Received against ${po.number}`,
            createdAt: now,
          });
        }
        const nextIngredients = current.ingredients.map((ingredient) => {
          const delta = deltas.get(ingredient.id);
          if (!delta) return ingredient;
          return {
            ...ingredient,
            onHand: ingredient.onHand + delta.quantity,
            unitCost: weightedAverageCost(
              ingredient.onHand,
              ingredient.unitCost,
              delta.quantity,
              delta.unitCost
            ),
          };
        });
        const nextPos = (current.purchaseOrders ?? []).map((candidate) => {
          if (candidate.id !== purchaseOrderId) return candidate;
          const updated = {
            ...candidate,
            lines: candidate.lines.map((line) => {
              const delta = deltas.get(line.ingredientId);
              if (!delta) return line;
              return {
                ...line,
                receivedQuantity: line.receivedQuantity + delta.quantity,
              };
            }),
          };
          const status = derivePurchaseOrderStatus({ ...updated, orderedAt: updated.orderedAt ?? now });
          return {
            ...updated,
            status,
            receivedAt: status === 'received' ? now : candidate.receivedAt,
          };
        });
        return {
          ...current,
          ingredients: nextIngredients,
          purchaseOrders: nextPos,
          stockMovements: [...movements.reverse(), ...current.stockMovements],
        };
      });
    },
    [data.purchaseOrders, data.ingredients]
  );

  const cancelPurchaseOrder = useCallback((purchaseOrderId: string) => {
    setData((current) => {
      const po = (current.purchaseOrders ?? []).find(
        (candidate) => candidate.id === purchaseOrderId
      );
      if (!po) return current;
      if (po.lines.some((line) => line.receivedQuantity > 0)) {
        throw new Error('Cannot cancel after partial receiving.');
      }
      return {
        ...current,
        purchaseOrders: (current.purchaseOrders ?? []).map((candidate) =>
          candidate.id === purchaseOrderId
            ? { ...candidate, status: 'cancelled' as const }
            : candidate
        ),
      };
    });
  }, []);

  const recordCashEvent = useCallback(
    (input: {
      shiftId: string;
      type: 'payIn' | 'payOut' | 'noSale';
      amount: number;
      note: string;
    }) => {
      const shift = data.shifts.find((candidate) => candidate.id === input.shiftId);
      if (!shift) throw new Error('Shift not found.');
      if (shift.status !== 'open') {
        throw new Error('Cash events can only be recorded on an open shift.');
      }
      if (input.type === 'noSale') {
        if (!input.note.trim()) {
          throw new Error('A reason is required for no-sale drawer opens.');
        }
      } else if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Amount must be positive.');
      }
      const event: CashEvent = {
        id: makeId('cash'),
        shiftId: input.shiftId,
        type: input.type,
        amount: input.type === 'noSale' ? 0 : Math.round(input.amount),
        note: input.note.trim(),
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        cashEvents: [event, ...(current.cashEvents ?? [])],
      }));
    },
    [data.shifts]
  );

  const refundOrder = useCallback(
    (input: {
      orderId: string;
      lines: Array<{ lineId: string; quantity: number }>;
      method: PaymentMethod;
      note: string;
      reason?: string;
    }) => {
      const order = data.orders.find(
        (candidate) => candidate.id === input.orderId
      );
      if (!order) throw new Error('Order not found.');
      if (order.status !== 'completed') {
        throw new Error('Only completed orders can be refunded.');
      }
      if (!input.reason?.trim()) {
        throw new Error('A refund reason is required.');
      }
      const requested = input.lines.filter((entry) => entry.quantity > 0);
      if (requested.length === 0) {
        throw new Error('Choose at least one line to refund.');
      }
      for (const entry of requested) {
        const line = order.lines.find(
          (candidate) => candidate.id === entry.lineId
        );
        if (!line) throw new Error('Refund references an unknown line.');
        if (!Number.isInteger(entry.quantity) || entry.quantity <= 0) {
          throw new Error(`${line.name}: refund quantity must be a positive whole number.`);
        }
        const refundable = refundableQuantity(line, order);
        if (entry.quantity > refundable) {
          throw new Error(
            `${line.name}: only ${refundable} unit(s) remain refundable.`
          );
        }
      }
      const amount = refundAmountForLines(order, requested);
      if (amount <= 0) throw new Error('Nothing payable remains to refund.');
      const now = new Date().toISOString();
      const refund: Refund = {
        id: makeId('refund'),
        lines: requested.map((entry) => ({
          lineId: entry.lineId,
          quantity: entry.quantity,
          amount: 0,
        })),
        method: input.method,
        amount,
        note: input.note.trim(),
        createdAt: now,
        reason: input.reason?.trim(),
      };
      const payment: Payment = {
        id: makeId('payment'),
        method: input.method,
        amount: -amount,
        tenderedAt: now,
      };
      setData((current) => {
        const movements: StockMovement[] = [];
        const usage = new Map<string, number>();
        for (const entry of requested) {
          const line = order.lines.find(
            (candidate) => candidate.id === entry.lineId
          );
          if (!line) continue;
          const menuItem = current.menuItems.find(
            (candidate) => candidate.id === line.menuItemId
          );
          for (const recipeLine of menuItem?.recipe ?? []) {
            usage.set(
              recipeLine.ingredientId,
              (usage.get(recipeLine.ingredientId) ?? 0) +
                recipeLine.quantity * entry.quantity
            );
          }
        }
        const nextIngredients = current.ingredients.map((ingredient) => {
          const restock = usage.get(ingredient.id);
          if (!restock) return ingredient;
          movements.push({
            id: makeId('move'),
            ingredientId: ingredient.id,
            type: 'adjustment',
            quantity: restock,
            reference: order.number,
            note: `Refund restock from ${order.number}`,
            createdAt: now,
          });
          return { ...ingredient, onHand: ingredient.onHand + restock };
        });
        const nextOrders = current.orders.map((candidate) => {
          if (candidate.id !== input.orderId) return candidate;
          return {
            ...candidate,
            refunds: [...(candidate.refunds ?? []), refund],
            payments: [...candidate.payments, payment],
          };
        });
        const pointsLost = loyaltyPointsForTotal(amount);
        const nextCustomers = current.customers.map((customer) => {
          if (customer.id !== order.customerId) return customer;
          return {
            ...customer,
            totalSpend: Math.max(0, customer.totalSpend - amount),
            points: Math.max(0, customer.points - pointsLost),
          };
        });
        return {
          ...current,
          orders: nextOrders,
          customers: nextCustomers,
          ingredients: nextIngredients,
          stockMovements: [...movements.reverse(), ...current.stockMovements],
        };
      });
    },
    [data.orders]
  );

  const recordWaste = useCallback(
    (ingredientId: string, quantity: number, note: string, reason?: string) => {
      const ingredient = data.ingredients.find(
        (item) => item.id === ingredientId
      );
      if (!ingredient) throw new Error('Ingredient not found.');
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error('Waste quantity must be positive.');
      }
      if (quantity > ingredient.onHand) {
        throw new Error(
          `Cannot waste ${quantity} ${ingredient.unit}; only ${ingredient.onHand} on hand.`
        );
      }
      const movement: StockMovement = {
        id: makeId('move'),
        ingredientId,
        type: 'waste',
        quantity,
        reference: `WST-${Date.now().toString(36).toUpperCase()}`,
        note,
        createdAt: new Date().toISOString(),
        reason: reason?.trim() || undefined,
      };
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((item) =>
          item.id === ingredientId
            ? { ...item, onHand: item.onHand - quantity }
            : item
        ),
        stockMovements: [movement, ...current.stockMovements],
      }));
    },
    [data.ingredients]
  );

  const countStock = useCallback(
    (ingredientId: string, countedQuantity: number, note: string) => {
      const ingredient = data.ingredients.find(
        (item) => item.id === ingredientId
      );
      if (!ingredient) throw new Error('Ingredient not found.');
      if (!Number.isFinite(countedQuantity) || countedQuantity < 0) {
        throw new Error('Counted quantity cannot be negative.');
      }
      const delta = countedQuantity - ingredient.onHand;
      if (delta === 0) throw new Error('Counted quantity matches stock.');
      const movement: StockMovement = {
        id: makeId('move'),
        ingredientId,
        type: 'adjustment',
        quantity: Math.abs(delta),
        reference: `CNT-${Date.now().toString(36).toUpperCase()}`,
        note: `${note}${note ? ' · ' : ''}${delta > 0 ? '+' : ''}${delta} ${ingredient.unit}`,
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((item) =>
          item.id === ingredientId ? { ...item, onHand: countedQuantity } : item
        ),
        stockMovements: [movement, ...current.stockMovements],
      }));
    },
    [data.ingredients]
  );

  const recordStocktake = useCallback(
    (
      entries: Array<{ ingredientId: string; counted: number }>,
      note: string
    ) => {
      const reference = `STK-${Date.now().toString(36).toUpperCase()}`;
      const variances: Array<{
        ingredientId: string;
        counted: number;
        delta: number;
        unit: string;
      }> = [];
      for (const entry of entries) {
        const ingredient = data.ingredients.find(
          (item) => item.id === entry.ingredientId
        );
        if (!ingredient) {
          throw new Error(`Ingredient not found: ${entry.ingredientId}.`);
        }
        if (!Number.isFinite(entry.counted) || entry.counted < 0) {
          throw new Error(
            `Counted quantity for ${ingredient.name} cannot be negative.`
          );
        }
        const delta = entry.counted - ingredient.onHand;
        if (delta !== 0) {
          variances.push({
            ingredientId: entry.ingredientId,
            counted: entry.counted,
            delta,
            unit: ingredient.unit,
          });
        }
      }
      if (variances.length === 0) {
        throw new Error('No variances — every count matches system stock.');
      }
      const countedMap = new Map(
        variances.map((variance) => [variance.ingredientId, variance.counted])
      );
      const movements: StockMovement[] = variances.map((variance) => ({
        id: makeId('move'),
        ingredientId: variance.ingredientId,
        type: 'adjustment',
        quantity: Math.abs(variance.delta),
        reference,
        note: `Stocktake${note ? ` · ${note}` : ''} · ${
          variance.delta > 0 ? '+' : ''
        }${variance.delta} ${variance.unit}`,
        createdAt: new Date().toISOString(),
      }));
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((item) =>
          countedMap.has(item.id)
            ? { ...item, onHand: countedMap.get(item.id)! }
            : item
        ),
        stockMovements: [...movements, ...current.stockMovements],
      }));
      return variances.length;
    },
    [data.ingredients]
  );

  const updateIngredient = useCallback(
    (ingredientId: string, patch: { supplierId?: string }) => {
      const ingredient = data.ingredients.find(
        (item) => item.id === ingredientId
      );
      if (!ingredient) throw new Error('Ingredient not found.');
      if (
        patch.supplierId &&
        !(data.suppliers ?? []).some(
          (supplier) => supplier.id === patch.supplierId
        )
      ) {
        throw new Error('Supplier not found.');
      }
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((item) =>
          item.id === ingredientId ? { ...item, ...patch } : item
        ),
      }));
    },
    [data.ingredients, data.suppliers]
  );

  const draftLowStockPos = useCallback(() => {
    const low = data.ingredients.filter(
      (ingredient) =>
        ingredient.supplierId && ingredient.onHand <= ingredient.reorderPoint
    );
    if (low.length === 0) {
      throw new Error(
        'No low-stock ingredients with a preferred supplier. Set supplier links in Inventory first.'
      );
    }
    const groups = new Map<string, typeof low>();
    for (const ingredient of low) {
      if (
        !(data.suppliers ?? []).some(
          (supplier) =>
            supplier.id === ingredient.supplierId && supplier.active
        )
      ) {
        continue;
      }
      const group = groups.get(ingredient.supplierId!) ?? [];
      group.push(ingredient);
      groups.set(ingredient.supplierId!, group);
    }
    if (groups.size === 0) {
      throw new Error(
        'Low-stock ingredients have no active preferred supplier.'
      );
    }
    const numeric = (data.purchaseOrders ?? [])
      .map((po) => Number(po.number.replace(/^PO-/, '')))
      .filter((value) => Number.isFinite(value));
    let nextNumber = (numeric.length === 0 ? 0 : Math.max(...numeric)) + 1;
    const created: PurchaseOrder[] = [];
    for (const [supplierId, ingredients] of groups) {
      const order: PurchaseOrder = {
        id: makeId('po'),
        number: `PO-${nextNumber.toString().padStart(4, '0')}`,
        supplierId,
        status: 'draft',
        lines: ingredients.map((ingredient) => ({
          ingredientId: ingredient.id,
          quantity: Math.max(
            ingredient.reorderPoint * 2 - ingredient.onHand,
            ingredient.reorderPoint
          ),
          unitCost: ingredient.unitCost,
          receivedQuantity: 0,
        })),
        note: 'Auto-drafted from low stock',
        createdAt: new Date().toISOString(),
      };
      nextNumber += 1;
      created.push(order);
    }
    setData((current) => ({
      ...current,
      purchaseOrders: [...created, ...(current.purchaseOrders ?? [])],
    }));
    return created.length;
  }, [data]);

  const clockIn = useCallback(
    (staffId: string) => {
      const member = (data.staff ?? []).find(
        (candidate) => candidate.id === staffId
      );
      if (!member) throw new Error('Staff member not found.');
      if (!member.active) throw new Error('Inactive staff cannot clock in.');
      const entries = data.timeClock ?? [];
      if (
        entries.some(
          (entry) => entry.staffId === staffId && !entry.clockOutAt
        )
      ) {
        throw new Error(`${member.name} is already clocked in.`);
      }
      const entry: TimeClockEntry = {
        id: makeId('clock'),
        staffId,
        clockInAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        timeClock: [entry, ...(current.timeClock ?? [])],
      }));
    },
    [data.staff, data.timeClock]
  );

  const clockOut = useCallback(
    (staffId: string) => {
      const entries = data.timeClock ?? [];
      const open = entries.find(
        (entry) => entry.staffId === staffId && !entry.clockOutAt
      );
      if (!open) throw new Error('Not clocked in.');
      const clockOutAt = new Date().toISOString();
      setData((current) => ({
        ...current,
        timeClock: (current.timeClock ?? []).map((entry) =>
          entry.id === open.id ? { ...entry, clockOutAt } : entry
        ),
      }));
    },
    [data.timeClock]
  );

  const createModifierGroup = useCallback(
    (input: {
      name: string;
      minSelections: number;
      maxSelections: number;
      options: Array<{ name: string; priceDelta: number }>;
    }) => {
      const errors = validateModifierGroupDraft(input);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const group: ModifierGroup = {
        id: makeId('mod'),
        name: input.name.trim(),
        minSelections: input.minSelections,
        maxSelections: input.maxSelections,
        options: input.options
          .filter((option) => option.name.trim())
          .map((option) => ({
            id: makeId('opt'),
            name: option.name.trim(),
            priceDelta: Math.round(option.priceDelta),
          })),
      };
      setData((current) => ({
        ...current,
        modifierGroups: [...current.modifierGroups, group],
      }));
      return group.id;
    },
    []
  );

  const addModifierOption = useCallback(
    (groupId: string, input: { name: string; priceDelta: number }) => {
      const group = data.modifierGroups.find(
        (candidate) => candidate.id === groupId
      );
      if (!group) throw new Error('Modifier group not found.');
      if (!input.name.trim()) throw new Error('Option name is required.');
      if (input.priceDelta < 0) {
        throw new Error('Price delta cannot be negative.');
      }
      setData((current) => ({
        ...current,
        modifierGroups: current.modifierGroups.map((candidate) =>
          candidate.id === groupId
            ? {
                ...candidate,
                options: [
                  ...candidate.options,
                  {
                    id: makeId('opt'),
                    name: input.name.trim(),
                    priceDelta: Math.round(input.priceDelta),
                  },
                ],
              }
            : candidate
        ),
      }));
    },
    [data.modifierGroups]
  );

  const bumpReadyLines = useCallback(
    (station?: KitchenStation) => {
      const bumped = data.orders.reduce(
        (count, order) =>
          order.status === 'completed' || order.status === 'cancelled'
            ? count
            : count +
              order.lines.filter(
                (line) =>
                  line.status === 'ready' &&
                  (!station || line.station === station)
              ).length,
        0
      );
      if (bumped === 0) throw new Error('No ready items to bump.');
      setData((current) => {
        const next = {
          ...current,
          orders: current.orders.map((order) => {
            if (order.status === 'completed' || order.status === 'cancelled') {
              return order;
            }
            const moved = {
              ...order,
              lines: order.lines.map((line) => {
                if (
                  line.status === 'ready' &&
                  (!station || line.station === station)
                ) {
                  return { ...line, status: 'served' as const };
                }
                return line;
              }),
            };
            return { ...moved, status: deriveOrderStatus(moved) };
          }),
        };
        return { ...next, tables: syncTables(next) };
      });
      return bumped;
    },
    [data.orders]
  );

  const setOrderServiceCharge = useCallback(
    (orderId: string, rate: number) => {
      const order = requireActiveOrder(data, orderId);
      if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
        throw new Error('Service charge must be between 0% and 100%.');
      }
      if (order.payments.length > 0) {
        throw new Error('Cannot change service charge after payment.');
      }
      setData((current) => ({
        ...current,
        orders: current.orders.map((candidate) =>
          candidate.id === orderId
            ? { ...candidate, serviceChargeRate: rate }
            : candidate
        ),
      }));
    },
    [data]
  );

  const importOnlineOrder = useCallback((json: string) => {
    const payload = parseOnlineOrderPayload(json);
    const entry: OnlineInboxOrder = {
      id: makeId('inbox'),
      channel: payload.channel,
      source: payload.source,
      customerName: payload.customerName,
      note: payload.note ?? '',
      lines: payload.lines,
      status: 'pending',
      receivedAt: new Date().toISOString(),
    };
    setData((current) => ({
      ...current,
      onlineInbox: [entry, ...(current.onlineInbox ?? [])],
    }));
    return entry.id;
  }, []);

  const acceptOnlineOrder = useCallback(
    (inboxId: string) => {
      const entry = (data.onlineInbox ?? []).find(
        (candidate) => candidate.id === inboxId
      );
      if (!entry) throw new Error('Online order not found.');
      if (entry.status !== 'pending') {
        throw new Error('Only pending online orders can be accepted.');
      }
      const lines = entry.lines.map((line) => {
        const item = data.menuItems.find(
          (candidate) => candidate.sku === line.sku.toUpperCase()
        );
        if (!item) throw new Error(`Unknown SKU ${line.sku} in online order.`);
        if (!item.active) {
          throw new Error(`${item.name} is inactive and cannot be ordered.`);
        }
        return { item, quantity: line.quantity, note: line.note };
      });
      const id = makeId('order');
      const now = new Date().toISOString();
      const order: Order = {
        id,
        number: nextOrderNumber(data),
        channel: entry.channel,
        status: 'open',
        lines: lines.map(({ item, quantity, note }) => ({
          id: makeId('line'),
          menuItemId: item.id,
          sku: item.sku,
          categoryId: item.categoryId,
          name: item.name,
          quantity,
          unitPrice: priceForChannel(item, entry.channel),
          vatRate: item.vatRate,
          modifiers: [],
          note: note ?? '',
          status: 'queued' as const,
          station: item.station,
        })),
        discountAmount: 0,
        serviceChargeRate: serviceChargeRateForChannel(
          data.restaurant,
          entry.channel
        ),
        payments: [],
        openedAt: now,
        source: `${entry.source}: ${entry.customerName || 'Online guest'}`,
      };
      setData((current) => ({
        ...current,
        orders: [order, ...current.orders],
        onlineInbox: (current.onlineInbox ?? []).map((candidate) =>
          candidate.id === inboxId
            ? { ...candidate, status: 'accepted' as const }
            : candidate
        ),
      }));
      return id;
    },
    [data]
  );

  const rejectOnlineOrder = useCallback((inboxId: string, reason?: string) => {
    setData((current) => ({
      ...current,
      onlineInbox: (current.onlineInbox ?? []).map((candidate) =>
        candidate.id === inboxId
          ? {
              ...candidate,
              status: 'rejected' as const,
              rejectionReason: reason?.trim() || undefined,
            }
          : candidate
      ),
    }));
  }, []);

  const createReservation = useCallback(
    (input: Omit<Reservation, 'id' | 'status' | 'createdAt'>) => {
      if (!input.customerName.trim())
        throw new Error('Customer name is required.');
      if (input.partySize <= 0) throw new Error('Party size must be positive.');
      if (
        input.depositAmount !== undefined &&
        (!Number.isFinite(input.depositAmount) || input.depositAmount < 0)
      ) {
        throw new Error('Deposit cannot be negative.');
      }
      const reservation: Reservation = {
        ...input,
        id: makeId('res'),
        status: 'booked',
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        reservations: [reservation, ...current.reservations],
      }));
      return reservation.id;
    },
    []
  );

  const seatReservation = useCallback(
    (reservationId: string) => {
      const reservation = data.reservations.find(
        (candidate) => candidate.id === reservationId
      );
      if (!reservation) throw new Error('Reservation not found.');
      if (reservation.status !== 'booked') {
        throw new Error('Only booked reservations can be seated.');
      }
      if (!reservation.tableId)
        throw new Error('Assign a table before seating.');
      const orderId = createOrder({
        channel: 'dineIn',
        tableId: reservation.tableId,
        source: `Reservation: ${reservation.customerName}`,
      });
      setData((current) => ({
        ...current,
        orders: current.orders.map((order) => {
          if (
            order.id !== orderId ||
            !reservation.depositAmount ||
            reservation.depositAmount <= 0
          ) {
            return order;
          }
          const payment: Payment = {
            id: makeId('payment'),
            method: reservation.depositMethod ?? 'cash',
            amount: reservation.depositAmount,
            tenderedAt: new Date().toISOString(),
          };
          return { ...order, payments: [payment] };
        }),
        reservations: current.reservations.map((candidate) =>
          candidate.id === reservationId
            ? { ...candidate, status: 'seated' as const }
            : candidate
        ),
      }));
      return orderId;
    },
    [createOrder, data.reservations]
  );

  const seatWaitlistEntry = useCallback(
    (entryId: string, tableId: string) => {
      const entry = (data.waitlist ?? []).find(
        (candidate) => candidate.id === entryId
      );
      if (!entry) throw new Error('Waitlist entry not found.');
      if (entry.status !== 'waiting') {
        throw new Error('Only waiting parties can be seated.');
      }
      const table = data.tables.find((candidate) => candidate.id === tableId);
      if (!table) throw new Error('Table not found.');
      if (table.capacity < entry.partySize) {
        throw new Error(`Table ${table.label} seats ${table.capacity} — party of ${entry.partySize} does not fit.`);
      }
      const orderId = createOrder({
        channel: 'dineIn',
        tableId,
        source: `Waitlist: ${entry.customerName}`,
      });
      setData((current) => ({
        ...current,
        waitlist: (current.waitlist ?? []).map((candidate) =>
          candidate.id === entryId
            ? {
                ...candidate,
                status: 'seated' as const,
                seatedAt: new Date().toISOString(),
                tableId,
              }
            : candidate
        ),
      }));
      return orderId;
    },
    [createOrder, data.waitlist, data.tables]
  );

  const markNoShow = useCallback(
    (reservationId: string) => {
      const reservation = data.reservations.find(
        (candidate) => candidate.id === reservationId
      );
      if (!reservation) throw new Error('Reservation not found.');
      if (reservation.status !== 'booked') {
        throw new Error('Only booked reservations can be marked no-show.');
      }
      setData((current) => ({
        ...current,
        reservations: current.reservations.map((candidate) =>
          candidate.id === reservationId
            ? { ...candidate, status: 'noShow' as const }
            : candidate
        ),
      }));
    },
    [data.reservations]
  );

  const cancelReservation = useCallback((reservationId: string) => {
    setData((current) => ({
      ...current,
      reservations: current.reservations.map((candidate) =>
        candidate.id === reservationId
          ? { ...candidate, status: 'cancelled' as const }
          : candidate
      ),
    }));
  }, []);

  const recoverWorkspace = useCallback(() => {
    setData(createSeedWorkspace());
    window.localStorage.removeItem(STORAGE_KEY);
    setHydrationError(null);
    setCorruptedPayload(null);
  }, []);

  const clearHydrationError = useCallback(() => {
    setHydrationError(null);
    setCorruptedPayload(null);
  }, []);

  const exportWorkspace = useCallback(
    () => JSON.stringify(data, null, 2),
    [data]
  );

  const importWorkspace = useCallback((json: string) => {
    setData(parseWorkspace(json));
  }, []);

  const resetWorkspace = useCallback(() => {
    setData(createSeedWorkspace());
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  return {
    hydrated,
    hydrationError,
    corruptedPayload,
    recoverWorkspace,
    clearHydrationError,
    data,
    createOrder,
    dispatchDelivery,
    markDelivered,
    addLine,
    updateLineQuantity,
    removeLine,
    sendOrder,
    advanceLine,
    cancelLine,
    closeOrder,
    addPayment,
    addTip,
    toggleStaffMeal,
    adjustLoyaltyPoints,
    mergeCustomers,
    recordFeedback,
    setPackagingFee,
    addShiftPlan,
    removeShiftPlan,
    correctTimePunch,
    updateCustomer,
    cloneMenuItem,
    upsertProductionRecipe,
    removeProductionRecipe,
    produceBatch,
    issueGiftCard,
    redeemGiftCard,
    setDeliveryZone,
    upsertDeliveryZone,
    removeDeliveryZone,
    settleCustomerTab,
    removeTip,
    addToWaitlist,
    seatWaitlistEntry,
    cancelWaitlistEntry,
    removePayment,
    setLineDiscount,
    updateServiceChargeConfig,
    createStaff,
    toggleStaff,
    createPromotion,
    togglePromotion,
    cancelOrder,
    mergeOrders,
    moveOrderLines,
    toggleOrderRush,
    updateOrderDetails,
    transferOrder,
    openShift,
    closeShift,
    updateRestaurantProfile,
    receiveStock,
    createSupplier,
    toggleSupplier,
    createPurchaseOrder,
    sendPurchaseOrder,
    receivePurchaseOrder,
    cancelPurchaseOrder,
    recordCashEvent,
    refundOrder,
    fireHeldLines,
    addPointsPayment,
    recordTransfer,
    splitLines,
    duplicateOrder,
    moveTablePosition,
    createCustomer,
    createCategory,
    createMenuItem,
    updateMenuItem,
    toggleSoldOut,
    createTable,
    recordWaste,
    updateIngredient,
    draftLowStockPos,
    countStock,
    recordStocktake,
    createModifierGroup,
    addModifierOption,
    bumpReadyLines,
    setOrderServiceCharge,
    importOnlineOrder,
    acceptOnlineOrder,
    rejectOnlineOrder,
    createReservation,
    seatReservation,
    cancelReservation,
    markNoShow,
    clockIn,
    clockOut,
    exportWorkspace,
    importWorkspace,
    resetWorkspace,
  };
}
