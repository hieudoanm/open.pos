import type {
  CashEvent,
  Ingredient,
  KitchenStation,
  LineStatus,
  MenuItem,
  OnlineInboxOrder,
  Order,
  OrderChannel,
  OrderLine,
  Promotion,
  OrderTotals,
  Payment,
  PaymentMethod,
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseOrderStatus,
  Reservation,
  Shift,
  StockMovement,
  Supplier,
  StockShortage,
  StaffMember,
  WorkspaceData,
  TimeClockEntry,
} from './types';

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatVnd(value: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(value))} ₫`;
}

export function calculateLineAmount(line: OrderLine): number {
  const modifiers = line.modifiers.reduce(
    (sum, modifier) => sum + modifier.priceDelta,
    0
  );
  return Math.max(0, line.quantity * (line.unitPrice + modifiers));
}

export function lineDiscount(line: OrderLine): number {
  return Math.min(
    Math.max(0, line.discountAmount ?? 0),
    calculateLineAmount(line)
  );
}

export function calculateOrderTotals(
  order: Order,
  promotions: Promotion[] = []
): OrderTotals {
  const activeLines = order.lines.filter((line) => line.status !== 'cancelled');
  const subtotal = activeLines.reduce(
    (sum, line) => sum + calculateLineAmount(line),
    0
  );
  const lineDiscounts = activeLines.reduce(
    (sum, line) => sum + lineDiscount(line),
    0
  );
  const netAfterLine = activeLines.map(
    (line) => calculateLineAmount(line) - lineDiscount(line)
  );
  const netTotal = netAfterLine.reduce((sum, value) => sum + value, 0);
  const orderDiscount = Math.min(
    Math.max(0, order.discountAmount),
    Math.max(0, netTotal)
  );
  const appliedPromotions =
    order.appliedPromotions && order.appliedPromotions.length > 0
      ? order.appliedPromotions
      : (() => {
          let base = Math.max(0, netTotal - orderDiscount);
          const computed: Array<{ id: string; name: string; amount: number }> =
            [];
          for (const promotion of promotions) {
            if (base <= 0) break;
            let raw: number;
            if (promotion.kind === 'percent') {
              raw = Math.round((base * promotion.value) / 100);
            } else if (promotion.kind === 'amount') {
              raw = Math.round(promotion.value);
            } else if (promotion.kind === 'bundle') {
              const skus = (promotion.bundleSkus ?? []).map((sku) =>
                sku.toUpperCase()
              );
              if (skus.length < 2) continue;
              let sets = Number.POSITIVE_INFINITY;
              let normalSum = 0;
              for (const sku of skus) {
                const matching = activeLines.filter(
                  (line) => (line.sku ?? '').toUpperCase() === sku
                );
                const quantity = matching.reduce(
                  (sum, line) => sum + line.quantity,
                  0
                );
                sets = Math.min(sets, quantity);
                normalSum +=
                  matching.length === 0
                    ? 0
                    : Math.min(...matching.map((line) => line.unitPrice));
              }
              if (!Number.isFinite(sets) || sets <= 0) continue;
              const savingPerSet = normalSum - promotion.value;
              if (savingPerSet <= 0) continue;
              raw = sets * savingPerSet;
            } else if (promotion.kind === 'categoryPercent') {
              const categoryId = promotion.targetCategoryId;
              if (!categoryId) continue;
              const eligible = netAfterLine.reduce(
                (sum, net, index) =>
                  activeLines[index].categoryId === categoryId
                    ? sum + net
                    : sum,
                0
              );
              if (eligible <= 0) continue;
              raw = Math.round((eligible * promotion.value) / 100);
            } else if (promotion.kind === 'cheapestFree') {
              const buy = promotion.buyQuantity ?? 0;
              if (buy <= 0) continue;
              const eligible = activeLines.filter(
                (line) =>
                  !promotion.targetCategoryId ||
                  line.categoryId === promotion.targetCategoryId
              );
              const units = eligible.reduce(
                (sum, line) => sum + line.quantity,
                0
              );
              const freeUnits = Math.floor(units / (buy + 1));
              if (freeUnits === 0 || eligible.length === 0) continue;
              const cheapest = Math.min(
                ...eligible.map((line) => line.unitPrice)
              );
              raw = freeUnits * cheapest;
            } else if (promotion.kind === 'secondCheapestFree') {
              const buy = promotion.buyQuantity ?? 0;
              if (buy <= 0) continue;
              const eligible = activeLines.filter(
                (line) =>
                  !promotion.targetCategoryId ||
                  line.categoryId === promotion.targetCategoryId
              );
              const units = eligible.reduce(
                (sum, line) => sum + line.quantity,
                0
              );
              const freeUnits = Math.floor(units / (buy + 1));
              if (freeUnits === 0 || eligible.length === 0) continue;
              const prices = eligible
                .flatMap((line) =>
                  Array.from({ length: line.quantity }, () => line.unitPrice)
                )
                .sort((a, b) => a - b);
              raw = prices
                .slice(freeUnits, freeUnits * 2)
                .reduce((sum, price) => sum + price, 0);
            } else {
              const target = promotion.targetSku?.toUpperCase();
              const buy = promotion.buyQuantity ?? 0;
              const get = promotion.getQuantity ?? 0;
              if (!target || buy <= 0 || get <= 0) continue;
              const matching = activeLines.filter((line) => {
                const sku = line.sku ?? '';
                return sku.toUpperCase() === target;
              });
              const quantity = matching.reduce(
                (sum, line) => sum + line.quantity,
                0
              );
              const freeUnits =
                Math.floor(quantity / (buy + get)) * get;
              if (freeUnits === 0 || matching.length === 0) continue;
              const cheapest = Math.min(
                ...matching.map((line) => line.unitPrice)
              );
              raw = freeUnits * cheapest;
            }
            const amount = Math.min(Math.max(0, raw), base);
            if (amount > 0) {
              computed.push({
                id: promotion.id,
                name: promotion.name,
                amount,
              });
              base -= amount;
            }
          }
          return computed;
        })();
  const promotionDiscount = appliedPromotions.reduce(
    (sum, promotion) => sum + promotion.amount,
    0
  );
  const orderLevelDiscount = orderDiscount + promotionDiscount;
  const discount = lineDiscounts + orderLevelDiscount;
  const serviceCharge = Math.round(
    (subtotal - discount) * order.serviceChargeRate
  );
  const vat = activeLines.reduce((sum, line, index) => {
    const net = netAfterLine[index];
    const discounted =
      netTotal === 0 ? net : net - (orderLevelDiscount * net) / netTotal;
    return sum + Math.round(discounted * line.vatRate);
  }, 0);
  const total =
    subtotal -
    discount +
    serviceCharge +
    vat +
    (order.deliveryFee ?? 0) +
    (order.packagingFee ?? 0);
  const paid = order.payments.reduce((sum, payment) => sum + payment.amount, 0);
  return {
    subtotal,
    discount,
    promotionDiscount,
    appliedPromotions,
    serviceCharge,
    vat,
    total,
    paid,
    balance: total - paid,
  };
}

export function validateOrder(order: Order, menuItems: MenuItem[]): string[] {
  const errors: string[] = [];
  const activeLines = order.lines.filter((line) => line.status !== 'cancelled');
  if (activeLines.length === 0)
    errors.push('An order needs at least one item.');
  if (order.discountAmount < 0) errors.push('Discount cannot be negative.');
  if (order.serviceChargeRate < 0 || order.serviceChargeRate > 1) {
    errors.push('Service charge must be between 0% and 100%.');
  }
  for (const line of activeLines) {
    const item = menuItems.find(
      (candidate) => candidate.id === line.menuItemId
    );
    if (!item) {
      errors.push(`${line.name} is no longer in the menu.`);
      continue;
    }
    if (!item.active) errors.push(`${item.name} is inactive.`);
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      errors.push(`${item.name} quantity must be positive.`);
    }
    if (line.unitPrice < 0)
      errors.push(`${item.name} price cannot be negative.`);
  }
  const totals = calculateOrderTotals(order);
  if (order.discountAmount > totals.subtotal) {
    errors.push('Discount cannot exceed the order subtotal.');
  }
  return errors;
}

export function usageForOrder(
  order: Order,
  menuItems: MenuItem[]
): Record<string, number> {
  const usage: Record<string, number> = {};
  for (const line of order.lines) {
    if (line.status === 'cancelled') continue;
    const item = menuItems.find(
      (candidate) => candidate.id === line.menuItemId
    );
    if (!item) continue;
    for (const recipeLine of item.recipe) {
      usage[recipeLine.ingredientId] =
        (usage[recipeLine.ingredientId] ?? 0) +
        recipeLine.quantity * line.quantity;
    }
  }
  return usage;
}

export function stockShortages(
  ingredients: Ingredient[],
  order: Order,
  menuItems: MenuItem[]
): StockShortage[] {
  const usage = usageForOrder(order, menuItems);
  return Object.entries(usage).flatMap(([ingredientId, required]) => {
    const ingredient = ingredients.find(
      (candidate) => candidate.id === ingredientId
    );
    const available = ingredient?.onHand ?? 0;
    return available < required ? [{ ingredientId, required, available }] : [];
  });
}

export function applyIngredientUsage(
  ingredients: Ingredient[],
  order: Order,
  menuItems: MenuItem[]
): Ingredient[] {
  const usage = usageForOrder(order, menuItems);
  return ingredients.map((ingredient) => ({
    ...ingredient,
    onHand: Math.max(0, ingredient.onHand - (usage[ingredient.id] ?? 0)),
  }));
}

export function usageMovements(
  order: Order,
  menuItems: MenuItem[],
  createdAt: string
): StockMovement[] {
  const usage = usageForOrder(order, menuItems);
  return Object.entries(usage).map(([ingredientId, quantity]) => ({
    id: makeId('move'),
    ingredientId,
    type: 'usage',
    quantity,
    reference: order.number,
    note: `Consumed by ${order.number}`,
    createdAt,
  }));
}

const NEXT_LINE_STATUS: Partial<Record<LineStatus, LineStatus>> = {
  queued: 'sent',
  sent: 'preparing',
  preparing: 'ready',
  ready: 'served',
};

export function nextLineStatus(status: LineStatus): LineStatus | null {
  return NEXT_LINE_STATUS[status] ?? null;
}

export function canCancelLine(status: LineStatus): boolean {
  return status === 'queued' || status === 'sent';
}

export function deriveOrderStatus(order: Order): Order['status'] {
  if (order.status === 'completed' || order.status === 'cancelled') {
    return order.status;
  }
  const lines = order.lines.filter((line) => line.status !== 'cancelled');
  if (lines.length === 0) return 'open';
  if (lines.every((line) => line.status === 'queued')) return 'open';
  if (lines.every((line) => line.status === 'served')) return 'served';
  if (
    lines.every((line) => line.status === 'ready' || line.status === 'served')
  ) {
    return 'ready';
  }
  if (lines.some((line) => line.status === 'preparing')) return 'preparing';
  return 'sent';
}

export function openKitchenLines(
  orders: Order[]
): Array<{ order: Order; line: OrderLine }> {
  return orders
    .filter((order) => !['completed', 'cancelled'].includes(order.status))
    .flatMap((order) =>
      order.lines
        .filter((line) => ['sent', 'preparing', 'ready'].includes(line.status))
        .map((line) => ({ order, line }))
    );
}

export function kitchenLoadByStation(
  orders: Order[]
): Record<KitchenStation, number> {
  const load: Record<KitchenStation, number> = {
    hotKitchen: 0,
    coldKitchen: 0,
    bar: 0,
    pass: 0,
  };
  for (const item of openKitchenLines(orders)) {
    if (item.line.status !== 'ready')
      load[item.line.station] += item.line.quantity;
  }
  return load;
}

export function paymentTotals(orders: Order[]): Record<PaymentMethod, number> {
  const totals: Record<PaymentMethod, number> = {
    cash: 0,
    card: 0,
    bankTransfer: 0,
    eWallet: 0,
    loyaltyPoints: 0,
    onAccount: 0,
    giftCard: 0,
  };
  for (const order of orders) {
    for (const payment of order.payments) {
      totals[payment.method] += payment.amount;
    }
  }
  return totals;
}

export function completedOrdersInShift(orders: Order[], shift: Shift): Order[] {
  const opened = new Date(shift.openedAt).getTime();
  const closed = shift.closedAt
    ? new Date(shift.closedAt).getTime()
    : Number.POSITIVE_INFINITY;
  return orders.filter((order) => {
    if (order.status !== 'completed' || !order.closedAt) return false;
    const at = new Date(order.closedAt).getTime();
    return at >= opened && at <= closed;
  });
}

export function shiftMetrics(
  orders: Order[],
  shift: Shift,
  cashEvents: CashEvent[] = []
) {
  const completed = completedOrdersInShift(orders, shift);
  const totals = completed.map((order) => calculateOrderTotals(order));
  const grossSales = totals.reduce((sum, total) => sum + total.subtotal, 0);
  const netSales = totals.reduce((sum, total) => sum + total.total, 0);
  const payments = paymentTotals(completed);
  const events = cashEvents.filter((event) => event.shiftId === shift.id);
  const payIns = events
    .filter((event) => event.type === 'payIn')
    .reduce((sum, event) => sum + event.amount, 0);
  const payOuts = events
    .filter((event) => event.type === 'payOut')
    .reduce((sum, event) => sum + event.amount, 0);
  const noSaleCount = events.filter((event) => event.type === 'noSale').length;
  const refunds = completed.reduce(
    (sum, order) =>
      sum + (order.refunds ?? []).reduce((acc, refund) => acc + refund.amount, 0),
    0
  );
  const tipsTotal = completed.reduce(
    (sum, order) =>
      sum + (order.tips ?? []).reduce((acc, tip) => acc + tip.amount, 0),
    0
  );
  const cashTips = completed.reduce(
    (sum, order) =>
      sum +
      (order.tips ?? [])
        .filter((tip) => tip.method === 'cash')
        .reduce((acc, tip) => acc + tip.amount, 0),
    0
  );
  return {
    orderCount: completed.length,
    grossSales,
    netSales,
    refunds,
    noSaleCount,
    payIns,
    payOuts,
    tipsTotal,
    averageTicket:
      completed.length === 0 ? 0 : Math.round(netSales / completed.length),
    payments,
    expectedCash: shift.openingCash + payments.cash + payIns - payOuts + cashTips,
  };
}

export function refundedQuantity(line: OrderLine, order: Order): number {
  return (order.refunds ?? [])
    .flatMap((refund) => refund.lines)
    .filter((refundLine) => refundLine.lineId === line.id)
    .reduce((sum, refundLine) => sum + refundLine.quantity, 0);
}

export function refundableQuantity(line: OrderLine, order: Order): number {
  if (line.status === 'cancelled') return 0;
  return Math.max(0, line.quantity - refundedQuantity(line, order));
}

export function refundAmountForLines(
  order: Order,
  lineQuantities: Array<{ lineId: string; quantity: number }>
): number {
  const totals = calculateOrderTotals(order);
  const activeLines = order.lines.filter(
    (line) => line.status !== 'cancelled'
  );
  const netSum = activeLines.reduce(
    (sum, line) => sum + calculateLineAmount(line) - lineDiscount(line),
    0
  );
  if (netSum <= 0 || totals.total <= 0) return 0;
  let amount = 0;
  for (const entry of lineQuantities) {
    const line = activeLines.find((candidate) => candidate.id === entry.lineId);
    if (!line || entry.quantity <= 0) continue;
    const lineNet = calculateLineAmount(line) - lineDiscount(line);
    const share = lineNet / netSum;
    amount += (totals.total * share * entry.quantity) / line.quantity;
  }
  return Math.round(amount);
}

export function salesByChannel(
  orders: Order[]
): Array<{ channel: Order['channel']; total: number; count: number }> {
  const rows = new Map<Order['channel'], { total: number; count: number }>();
  for (const order of orders.filter(
    (candidate) => candidate.status === 'completed'
  )) {
    const row = rows.get(order.channel) ?? { total: 0, count: 0 };
    row.total += calculateOrderTotals(order).total;
    row.count += 1;
    rows.set(order.channel, row);
  }
  return Array.from(rows.entries()).map(([channel, row]) => ({
    channel,
    ...row,
  }));
}

export function salesByCategory(
  orders: Order[],
  menuItems: MenuItem[]
): Array<{ categoryId: string; total: number; quantity: number }> {
  const itemById = new Map(menuItems.map((item) => [item.id, item]));
  const rows = new Map<string, { total: number; quantity: number }>();
  for (const order of orders.filter(
    (candidate) => candidate.status === 'completed'
  )) {
    for (const line of order.lines) {
      if (line.status === 'cancelled') continue;
      const item = itemById.get(line.menuItemId);
      if (!item) continue;
      const row = rows.get(item.categoryId) ?? { total: 0, quantity: 0 };
      row.total += calculateLineAmount(line);
      row.quantity += line.quantity;
      rows.set(item.categoryId, row);
    }
  }
  return Array.from(rows.entries()).map(([categoryId, row]) => ({
    categoryId,
    ...row,
  }));
}

export function topMenuItems(
  orders: Order[]
): Array<{ name: string; quantity: number; total: number }> {
  const rows = new Map<string, { quantity: number; total: number }>();
  for (const order of orders.filter(
    (candidate) => candidate.status === 'completed'
  )) {
    for (const line of order.lines) {
      if (line.status === 'cancelled') continue;
      const row = rows.get(line.name) ?? { quantity: 0, total: 0 };
      row.quantity += line.quantity;
      row.total += calculateLineAmount(line);
      rows.set(line.name, row);
    }
  }
  return Array.from(rows.entries())
    .map(([name, row]) => ({ name, ...row }))
    .sort((a, b) => b.quantity - a.quantity);
}

export function lowStockIngredients(ingredients: Ingredient[]): Ingredient[] {
  return ingredients.filter(
    (ingredient) => ingredient.onHand <= ingredient.reorderPoint
  );
}

export function loyaltyPointsForTotal(total: number): number {
  return Math.floor(total / 100_000);
}

/** Earn-rate multiplier by loyalty tier — rewarding regulars accelerates. */
export function loyaltyMultiplierForTier(
  tier: 'new' | 'regular' | 'vip'
): number {
  if (tier === 'vip') return 1.5;
  if (tier === 'regular') return 1.25;
  return 1;
}

export function loyaltyPointsEarned(
  total: number,
  tier: 'new' | 'regular' | 'vip'
): number {
  return Math.floor(loyaltyPointsForTotal(total) * loyaltyMultiplierForTier(tier));
}

export const LOYALTY_POINT_VALUE = 10_000;

export function paymentLabel(method: Payment['method']): string {
  return {
    cash: 'Cash',
    card: 'Card',
    bankTransfer: 'Bank transfer',
    eWallet: 'E-wallet',
    loyaltyPoints: 'Loyalty points',
    onAccount: 'On account',
    giftCard: 'Gift card',
  }[method];
}

export function stationLabel(station: KitchenStation): string {
  return {
    hotKitchen: 'Hot kitchen',
    coldKitchen: 'Cold kitchen',
    bar: 'Bar',
    pass: 'Pass',
  }[station];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validatePurchaseOrderDraft(input: {
  supplierId: string;
  lines: Array<{ ingredientId: string; quantity: number; unitCost: number }>;
  suppliers: Supplier[];
  ingredients: Ingredient[];
}): string[] {
  const errors: string[] = [];
  if (!input.suppliers.some((supplier) => supplier.id === input.supplierId)) {
    errors.push('Choose a supplier.');
  }
  if (input.lines.length === 0) errors.push('Add at least one line.');
  const seen = new Set<string>();
  for (const line of input.lines) {
    const ingredient = input.ingredients.find(
      (candidate) => candidate.id === line.ingredientId
    );
    if (!ingredient) {
      errors.push('Every line needs an ingredient.');
      continue;
    }
    if (seen.has(line.ingredientId)) {
      errors.push(`${ingredient.name} appears twice — merge the lines.`);
    }
    seen.add(line.ingredientId);
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      errors.push(`${ingredient.name}: quantity must be positive.`);
    }
    if (!Number.isFinite(line.unitCost) || line.unitCost < 0) {
      errors.push(`${ingredient.name}: unit cost cannot be negative.`);
    }
  }
  return errors;
}

export function derivePurchaseOrderStatus(
  purchaseOrder: PurchaseOrder
): PurchaseOrderStatus {
  if (purchaseOrder.status === 'cancelled') return 'cancelled';
  if (!purchaseOrder.orderedAt) return 'draft';
  const total = purchaseOrder.lines.reduce(
    (sum, line) => sum + line.quantity,
    0
  );
  const received = purchaseOrder.lines.reduce(
    (sum, line) => sum + line.receivedQuantity,
    0
  );
  if (received >= total) return 'received';
  if (received > 0) return 'partiallyReceived';
  return 'ordered';
}

export function purchaseOrderOutstanding(line: PurchaseOrderLine): number {
  return Math.max(0, line.quantity - line.receivedQuantity);
}

export function purchaseOrderValue(purchaseOrder: PurchaseOrder): number {
  return purchaseOrder.lines.reduce(
    (sum, line) => sum + line.quantity * line.unitCost,
    0
  );
}

export function weightedAverageCost(
  onHand: number,
  currentCost: number,
  receivedQuantity: number,
  receivedCost: number
): number {
  if (receivedQuantity <= 0) return currentCost;
  const totalQuantity = onHand + receivedQuantity;
  if (totalQuantity <= 0) return receivedCost;
  return Math.round(
    (onHand * currentCost + receivedQuantity * receivedCost) / totalQuantity
  );
}

export function prepTimeByStation(
  orders: Order[]
): Array<{ station: KitchenStation; averageMinutes: number; count: number }> {
  const buckets = new Map<KitchenStation, { total: number; count: number }>();
  for (const order of orders) {
    for (const line of order.lines) {
      if (!line.sentAt || !line.readyAt) continue;
      const minutes =
        (new Date(line.readyAt).getTime() - new Date(line.sentAt).getTime()) /
        60_000;
      if (minutes < 0) continue;
      const bucket = buckets.get(line.station) ?? { total: 0, count: 0 };
      bucket.total += minutes;
      bucket.count += 1;
      buckets.set(line.station, bucket);
    }
  }
  return (['hotKitchen', 'coldKitchen', 'bar', 'pass'] as const)
    .filter((station) => buckets.has(station))
    .map((station) => {
      const bucket = buckets.get(station)!;
      return {
        station,
        averageMinutes: Math.round((bucket.total / bucket.count) * 10) / 10,
        count: bucket.count,
      };
    });
}

export function kitchenTicketLines(
  order: Order
): Array<{ station: KitchenStation; lines: OrderLine[] }> {
  const stations: KitchenStation[] = ['hotKitchen', 'coldKitchen', 'bar', 'pass'];
  return stations
    .map((station) => ({
      station,
      lines: order.lines.filter(
        (line) =>
          line.station === station &&
          line.status !== 'cancelled' &&
          !line.held
      ),
    }))
    .filter((group) => group.lines.length > 0);
}

export function dailySalesTrend(
  orders: Order[],
  days: number,
  now: Date = new Date()
): Array<{ date: string; total: number; count: number }> {
  const result: Array<{ date: string; total: number; count: number }> = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(now);
    day.setDate(day.getDate() - offset);
    const key = day.toISOString().slice(0, 10);
    result.push({ date: key, total: 0, count: 0 });
  }
  const byDate = new Map(result.map((row) => [row.date, row]));
  for (const order of orders) {
    if (order.status !== 'completed' || !order.closedAt) continue;
    const key = order.closedAt.slice(0, 10);
    const row = byDate.get(key);
    if (!row) continue;
    row.total += calculateOrderTotals(order).total;
    row.count += 1;
  }
  return result;
}

export function lineRecipeCost(
  line: OrderLine,
  menuItems: MenuItem[],
  ingredients: Ingredient[]
): number {
  const item = menuItems.find((candidate) => candidate.id === line.menuItemId);
  if (!item) return 0;
  const unitCost = item.recipe.reduce((sum, recipeLine) => {
    const ingredient = ingredients.find(
      (candidate) => candidate.id === recipeLine.ingredientId
    );
    return sum + (ingredient?.unitCost ?? 0) * recipeLine.quantity;
  }, 0);
  return unitCost * line.quantity;
}

export function orderRecipeCost(
  order: Order,
  menuItems: MenuItem[],
  ingredients: Ingredient[]
): number {
  return order.lines
    .filter((line) => line.status !== 'cancelled')
    .reduce((sum, line) => sum + lineRecipeCost(line, menuItems, ingredients), 0);
}

export interface MarginRow {
  menuItemId: string;
  name: string;
  quantity: number;
  revenue: number;
  cost: number;
  margin: number;
}

export function marginReport(
  orders: Order[],
  menuItems: MenuItem[],
  ingredients: Ingredient[]
): MarginRow[] {
  const rows = new Map<string, MarginRow>();
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    for (const line of order.lines) {
      if (line.status === 'cancelled') continue;
      const revenue =
        calculateLineAmount(line) - lineDiscount(line);
      const cost = lineRecipeCost(line, menuItems, ingredients);
      const row = rows.get(line.menuItemId) ?? {
        menuItemId: line.menuItemId,
        name: line.name,
        quantity: 0,
        revenue: 0,
        cost: 0,
        margin: 0,
      };
      row.quantity += line.quantity;
      row.revenue += revenue;
      row.cost += cost;
      row.margin = row.revenue - row.cost;
      rows.set(line.menuItemId, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.margin - a.margin);
}

export function isWorkspaceData(value: unknown): value is WorkspaceData {
  if (!isRecord(value)) return false;
  return (
    value.schemaVersion === 1 &&
    isRecord(value.restaurant) &&
    Array.isArray(value.categories) &&
    Array.isArray(value.modifierGroups) &&
    Array.isArray(value.menuItems) &&
    Array.isArray(value.ingredients) &&
    Array.isArray(value.tables) &&
    Array.isArray(value.customers) &&
    Array.isArray(value.orders) &&
    Array.isArray(value.shifts) &&
    Array.isArray(value.reservations) &&
    Array.isArray(value.stockMovements)
  );
}

export function changeDue(total: number, paid: number): number {
  return Math.max(0, paid - total);
}

export function lineAgeMinutes(
  line: OrderLine,
  order: Order,
  now: Date
): number {
  const started = line.sentAt ?? order.openedAt;
  return Math.max(
    0,
    Math.floor((now.getTime() - new Date(started).getTime()) / 60_000)
  );
}

export function kitchenAgeClass(
  minutes: number,
  targetMinutes?: number
): 'fresh' | 'aging' | 'late' {
  const agingAt = targetMinutes && targetMinutes > 0 ? targetMinutes : 8;
  const lateAt = targetMinutes && targetMinutes > 0 ? targetMinutes * 1.5 : 15;
  if (minutes >= lateAt) return 'late';
  if (minutes >= agingAt) return 'aging';
  return 'fresh';
}

export function priceForChannel(item: MenuItem, channel: OrderChannel): number {
  return item.channelPrices?.[channel] ?? item.price;
}

export function expiryState(
  expiryDate: string | undefined,
  now: Date = new Date()
): 'expired' | 'expiring' | 'ok' | null {
  if (!expiryDate) return null;
  const expiry = new Date(`${expiryDate}T23:59:59`);
  if (Number.isNaN(expiry.getTime())) return null;
  const days = (expiry.getTime() - now.getTime()) / 86400000;
  if (days < 0) return 'expired';
  if (days <= 7) return 'expiring';
  return 'ok';
}

export function validateMenuItemDraft(
  input: {
    name: string;
    sku: string;
    price: number;
    vatRate: number;
    categoryId: string;
  },
  existing: MenuItem[]
): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('Item name is required.');
  if (!input.sku.trim()) errors.push('SKU is required.');
  if (
    existing.some(
      (item) => item.sku.toLowerCase() === input.sku.trim().toLowerCase()
    )
  ) {
    errors.push(`SKU ${input.sku} already exists.`);
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    errors.push('Price cannot be negative.');
  }
  if (input.vatRate < 0 || input.vatRate > 1) {
    errors.push('VAT rate must be between 0% and 100%.');
  }
  if (!input.categoryId) errors.push('Choose a category.');
  return errors;
}

export function validateModifierGroupDraft(input: {
  name: string;
  minSelections: number;
  maxSelections: number;
  options: Array<{ name: string; priceDelta: number }>;
}): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('Group name is required.');
  if (input.minSelections < 0)
    errors.push('Minimum selections cannot be negative.');
  if (input.maxSelections < 1)
    errors.push('Maximum selections must be at least 1.');
  if (input.minSelections > input.maxSelections) {
    errors.push('Minimum selections cannot exceed maximum.');
  }
  const usable = input.options.filter((option) => option.name.trim());
  if (usable.length === 0) errors.push('Add at least one option.');
  if (usable.length < input.maxSelections) {
    errors.push('Maximum selections cannot exceed the number of options.');
  }
  for (const option of usable) {
    if (option.priceDelta < 0) {
      errors.push(`${option.name} price delta cannot be negative.`);
    }
  }
  return errors;
}

export interface AccountingExportLine {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  vatRate: number;
}

export interface AccountingExportInvoice {
  number: string;
  date: string;
  channel: Order['channel'];
  customerId?: string;
  customerName?: string;
  lines: AccountingExportLine[];
  subtotal: number;
  discount: number;
  serviceCharge: number;
  vat: number;
  total: number;
  payments: Array<{ method: PaymentMethod; amount: number }>;
}

export interface AccountingExport {
  schema: 'open-pos.accounting-export.v1';
  restaurant: string;
  exportedAt: string;
  invoiceCount: number;
  invoices: AccountingExportInvoice[];
  paymentTotals: Record<PaymentMethod, number>;
  grandTotal: number;
}

export function buildAccountingExport(
  data: WorkspaceData,
  exportedAt: string
): AccountingExport {
  const completed = data.orders
    .filter((order) => order.status === 'completed')
    .sort((a, b) => (a.closedAt ?? '').localeCompare(b.closedAt ?? ''));
  const invoices: AccountingExportInvoice[] = completed.map((order) => {
    const totals = calculateOrderTotals(order);
    const customer = data.customers.find(
      (candidate) => candidate.id === order.customerId
    );
    return {
      number: order.number,
      date: order.closedAt ?? order.openedAt,
      channel: order.channel,
      customerId: order.customerId,
      customerName: customer?.name,
      lines: order.lines
        .filter((line) => line.status !== 'cancelled')
        .map((line) => {
          const item = data.menuItems.find(
            (candidate) => candidate.id === line.menuItemId
          );
          return {
            sku: item?.sku ?? line.menuItemId,
            name:
              line.name +
              (line.modifiers.length > 0
                ? ` (${line.modifiers.map((modifier) => modifier.name).join(', ')})`
                : ''),
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            amount: calculateLineAmount(line),
            vatRate: line.vatRate,
          };
        }),
      subtotal: totals.subtotal,
      discount: totals.discount,
      serviceCharge: totals.serviceCharge,
      vat: totals.vat,
      total: totals.total,
      payments: order.payments.map((payment) => ({
        method: payment.method,
        amount: payment.amount,
      })),
    };
  });
  return {
    schema: 'open-pos.accounting-export.v1',
    restaurant: data.restaurant.name,
    exportedAt,
    invoiceCount: invoices.length,
    invoices,
    paymentTotals: paymentTotals(completed),
    grandTotal: invoices.reduce((sum, invoice) => sum + invoice.total, 0),
  };
}

function parseTimeMinutes(value?: string): number | null {
  if (!value) return null;
  const [hours, mins] = value.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null;
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return hours * 60 + mins;
}

export function withinTimeWindow(
  from: string | undefined,
  to: string | undefined,
  date: Date
): boolean {
  if (!from && !to) return true;
  const minutes = date.getHours() * 60 + date.getMinutes();
  const start = parseTimeMinutes(from);
  const end = parseTimeMinutes(to);
  if (start !== null && end !== null) {
    if (start <= end) return minutes >= start && minutes < end;
    return minutes >= start || minutes < end;
  }
  if (start !== null) return minutes >= start;
  if (end !== null) return minutes < end;
  return true;
}

export function isItemAvailableAt(item: MenuItem, date: Date): boolean {
  if (!item.active || item.soldOut) return false;
  if (
    item.availableDays &&
    item.availableDays.length > 0 &&
    !item.availableDays.includes(date.getDay())
  ) {
    return false;
  }
  return withinTimeWindow(item.availableFrom, item.availableTo, date);
}

export function promotionApplies(
  promotion: Promotion,
  channel: OrderChannel,
  date: Date
): boolean {
  if (!promotion.active) return false;
  if (promotion.channel && promotion.channel !== channel) return false;
  return withinTimeWindow(
    promotion.availableFrom,
    promotion.availableTo,
    date
  );
}

export function applicablePromotions(
  promotions: Promotion[],
  channel: OrderChannel,
  date: Date
): Promotion[] {
  return promotions.filter((promotion) =>
    promotionApplies(promotion, channel, date)
  );
}

export interface OnlineOrderPayload {
  channel: 'delivery' | 'webOrder' | 'foodHub';
  source: string;
  customerName: string;
  note?: string;
  lines: Array<{ sku: string; quantity: number; note?: string }>;
}

export function parseOnlineOrderPayload(json: string): OnlineOrderPayload {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON payload.');
  }
  if (!isRecord(value)) throw new Error('Payload must be a JSON object.');
  if (!['delivery', 'webOrder', 'foodHub'].includes(String(value.channel))) {
    throw new Error('Channel must be delivery, webOrder or foodHub.');
  }
  if (!Array.isArray(value.lines) || value.lines.length === 0) {
    throw new Error('Payload needs at least one line.');
  }
  const lines = value.lines.map((line, index) => {
    if (!isRecord(line) || typeof line.sku !== 'string' || !line.sku.trim()) {
      throw new Error(`Line ${index + 1} needs a sku.`);
    }
    const quantity = Number(line.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`Line ${index + 1} quantity must be positive.`);
    }
    return {
      sku: line.sku.trim().toUpperCase(),
      quantity,
      note: typeof line.note === 'string' ? line.note : undefined,
    };
  });
  return {
    channel: value.channel as OnlineOrderPayload['channel'],
    source: typeof value.source === 'string' && value.source.trim()
      ? value.source.trim()
      : 'External',
    customerName:
      typeof value.customerName === 'string' ? value.customerName.trim() : '',
    note: typeof value.note === 'string' ? value.note : '',
    lines,
  };
}

export function serviceChargeRateForChannel(
  restaurant: WorkspaceData['restaurant'],
  channel: OrderChannel
): number {
  const override = restaurant.serviceChargeByChannel?.[channel];
  if (override !== undefined) {
    return Math.min(Math.max(0, override), 1);
  }
  return channel === 'dineIn' ? restaurant.serviceChargeRate : 0;
}

export interface LossReport {
  wasteCost: number;
  voidedValue: number;
  refundAmount: number;
  total: number;
  wasteByIngredient: { ingredientId: string; quantity: number; cost: number }[];
  refundCount: number;
  voidedLineCount: number;
}

export function buildLossReport(data: WorkspaceData): LossReport {
  const wasteMovements = data.stockMovements.filter(
    (movement) => movement.type === 'waste'
  );
  const wasteByIngredient = new Map<string, { quantity: number; cost: number }>();
  for (const movement of wasteMovements) {
    const ingredient = data.ingredients.find(
      (candidate) => candidate.id === movement.ingredientId
    );
    const cost = Math.round(
      Math.abs(movement.quantity) * (ingredient?.unitCost ?? 0)
    );
    const entry = wasteByIngredient.get(movement.ingredientId) ?? {
      quantity: 0,
      cost: 0,
    };
    entry.quantity += Math.abs(movement.quantity);
    entry.cost += cost;
    wasteByIngredient.set(movement.ingredientId, entry);
  }
  const wasteCost = [...wasteByIngredient.values()].reduce(
    (sum, entry) => sum + entry.cost,
    0
  );
  let voidedValue = 0;
  let voidedLineCount = 0;
  let refundAmount = 0;
  let refundCount = 0;
  for (const order of data.orders) {
    if (order.status === 'cancelled') continue;
    for (const line of order.lines) {
      if (line.status === 'cancelled') {
        voidedLineCount += 1;
        voidedValue += Math.max(0, calculateLineAmount(line) - (line.discountAmount ?? 0));
      }
    }
    for (const refund of order.refunds ?? []) {
      refundCount += 1;
      refundAmount += refund.amount;
    }
  }
  return {
    wasteCost,
    voidedValue,
    refundAmount,
    total: wasteCost + voidedValue + refundAmount,
    wasteByIngredient: [...wasteByIngredient.entries()].map(
      ([ingredientId, entry]) => ({ ingredientId, ...entry })
    ),
    refundCount,
    voidedLineCount,
  };
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: (string | number)[][]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}

export function itemsReportCsv(data: WorkspaceData): string {
  const rows = marginReport(data.orders, data.menuItems, data.ingredients);
  return toCsv([
    ['Item', 'SKU', 'Quantity', 'Revenue', 'Cost', 'Margin'],
    ...rows.map((row) => [
      row.name,
      data.menuItems.find((item) => item.id === row.menuItemId)?.sku ?? '',
      row.quantity,
      row.revenue,
      row.cost,
      row.margin,
    ]),
  ]);
}

export function ordersReportCsv(data: WorkspaceData): string {
  return toCsv([
    [
      'Number',
      'Channel',
      'Status',
      'Opened',
      'Closed',
      'Subtotal',
      'Discount',
      'Service charge',
      'VAT',
      'Total',
      'Paid',
    ],
    ...data.orders.map((order) => {
      const totals = calculateOrderTotals(order);
      return [
        order.number,
        order.channel,
        order.status,
        order.openedAt,
        order.closedAt ?? '',
        totals.subtotal,
        totals.discount,
        totals.serviceCharge,
        totals.vat,
        totals.total,
        totals.paid,
      ];
    }),
  ]);
}

export function movementsReportCsv(data: WorkspaceData): string {
  return toCsv([
    ['When', 'Ingredient', 'Type', 'Quantity', 'Reference', 'Note'],
    ...data.stockMovements.map((movement) => [
      movement.createdAt,
      data.ingredients.find(
        (ingredient) => ingredient.id === movement.ingredientId
      )?.name ?? movement.ingredientId,
      movement.type,
      movement.quantity,
      movement.reference,
      movement.note,
    ]),
  ]);
}

export interface TableTurnRow {
  tableId: string;
  turns: number;
  averageMinutes: number;
}

export function tableTurnReport(orders: Order[]): {
  rows: TableTurnRow[];
  overallAverageMinutes: number;
} {
  const byTable = new Map<string, { total: number; count: number }>();
  for (const order of orders) {
    if (order.status !== 'completed' || !order.tableId || !order.closedAt) {
      continue;
    }
    const minutes =
      (new Date(order.closedAt).getTime() -
        new Date(order.openedAt).getTime()) /
      60000;
    if (minutes < 0) continue;
    const entry = byTable.get(order.tableId) ?? { total: 0, count: 0 };
    entry.total += minutes;
    entry.count += 1;
    byTable.set(order.tableId, entry);
  }
  const rows = [...byTable.entries()]
    .map(([tableId, entry]) => ({
      tableId,
      turns: entry.count,
      averageMinutes: Math.round(entry.total / entry.count),
    }))
    .sort((a, b) => b.turns - a.turns);
  const totalMinutes = rows.reduce(
    (sum, row) => sum + row.averageMinutes * row.turns,
    0
  );
  const totalTurns = rows.reduce((sum, row) => sum + row.turns, 0);
  return {
    rows,
    overallAverageMinutes:
      totalTurns === 0 ? 0 : Math.round(totalMinutes / totalTurns),
  };
}

export interface StaffPerformanceRow {
  staffId: string;
  orders: number;
  items: number;
  netSales: number;
}

export function staffPerformance(
  orders: Order[],
  staff: StaffMember[]
): StaffPerformanceRow[] {
  const rows = new Map<string, StaffPerformanceRow>();
  for (const member of staff) {
    rows.set(member.id, { staffId: member.id, orders: 0, items: 0, netSales: 0 });
  }
  for (const order of orders) {
    if (order.status !== 'completed' || !order.staffId) continue;
    const row = rows.get(order.staffId) ?? {
      staffId: order.staffId,
      orders: 0,
      items: 0,
      netSales: 0,
    };
    row.orders += 1;
    row.items += order.lines
      .filter((line) => line.status !== 'cancelled')
      .reduce((sum, line) => sum + line.quantity, 0);
    row.netSales += calculateOrderTotals(order).total;
    rows.set(order.staffId, row);
  }
  return [...rows.values()]
    .filter((row) => row.orders > 0)
    .sort((a, b) => b.netSales - a.netSales);
}

export type PrepTargetRow = {
  station: KitchenStation;
  lines: number;
  avgActualMinutes: number;
  avgTargetMinutes: number | null;
  withinTarget: number;
  overTarget: number;
};

export function prepTargetPerformance(data: WorkspaceData): PrepTargetRow[] {
  const byStation = new Map<
    KitchenStation,
    {
      lines: number;
      totalActual: number;
      totalTarget: number;
      targetCount: number;
      withinTarget: number;
      overTarget: number;
    }
  >();
  for (const order of data.orders) {
    for (const line of order.lines) {
      if (!line.sentAt || !line.readyAt) continue;
      if (line.status !== 'ready' && line.status !== 'served') continue;
      const actual =
        (new Date(line.readyAt).getTime() - new Date(line.sentAt).getTime()) /
        60000;
      if (!Number.isFinite(actual) || actual < 0) continue;
      const target = data.menuItems.find(
        (item) => item.id === line.menuItemId
      )?.targetPrepMinutes;
      const bucket = byStation.get(line.station) ?? {
        lines: 0,
        totalActual: 0,
        totalTarget: 0,
        targetCount: 0,
        withinTarget: 0,
        overTarget: 0,
      };
      bucket.lines += 1;
      bucket.totalActual += actual;
      if (target && target > 0) {
        bucket.totalTarget += target;
        bucket.targetCount += 1;
        if (actual <= target) {
          bucket.withinTarget += 1;
        } else {
          bucket.overTarget += 1;
        }
      }
      byStation.set(line.station, bucket);
    }
  }
  return [...byStation.entries()]
    .map(([station, bucket]) => ({
      station,
      lines: bucket.lines,
      avgActualMinutes:
        bucket.lines === 0 ? 0 : bucket.totalActual / bucket.lines,
      avgTargetMinutes:
        bucket.targetCount === 0
          ? null
          : bucket.totalTarget / bucket.targetCount,
      withinTarget: bucket.withinTarget,
      overTarget: bucket.overTarget,
    }))
    .sort((a, b) => b.lines - a.lines);
}

export type MenuEngineeringClass = 'star' | 'plowhorse' | 'puzzle' | 'dog';

export interface MenuEngineeringRow {
  menuItemId: string;
  name: string;
  quantity: number;
  unitMargin: number;
  popularityShare: number;
  classification: MenuEngineeringClass;
}

export function menuEngineering(
  orders: Order[],
  menuItems: MenuItem[],
  ingredients: Ingredient[]
): MenuEngineeringRow[] {
  const margins = marginReport(orders, menuItems, ingredients).filter(
    (row) => row.quantity > 0
  );
  if (margins.length === 0) return [];
  const totalQuantity = margins.reduce((sum, row) => sum + row.quantity, 0);
  const totalMargin = margins.reduce((sum, row) => sum + row.margin, 0);
  if (totalQuantity === 0) return [];
  const avgUnitMargin = totalMargin / totalQuantity;
  // classic 70% rule: an item is "popular" when its share of units sold
  // reaches 70% of the mean share across the menu
  const popularityThreshold = (1 / margins.length) * 0.7;
  return margins
    .map((row) => {
      const unitMargin = row.margin / row.quantity;
      const popularityShare = row.quantity / totalQuantity;
      const popular = popularityShare >= popularityThreshold;
      const profitable = unitMargin >= avgUnitMargin;
      const classification: MenuEngineeringClass = popular
        ? profitable
          ? 'star'
          : 'plowhorse'
        : profitable
          ? 'puzzle'
          : 'dog';
      return {
        menuItemId: row.menuItemId,
        name: row.name,
        quantity: row.quantity,
        unitMargin,
        popularityShare,
        classification,
      };
    })
    .sort((a, b) => b.quantity - a.quantity);
}

export interface ExpiryValueRow {
  ingredientId: string;
  name: string;
  unit: string;
  onHand: number;
  unitCost: number;
  value: number;
  expiryDate: string;
  daysUntilExpiry: number;
  state: 'expired' | 'critical' | 'warning';
}

export function expiryValueReport(
  data: WorkspaceData,
  now: Date = new Date()
): ExpiryValueRow[] {
  const rows: ExpiryValueRow[] = [];
  for (const ingredient of data.ingredients) {
    if (!ingredient.expiryDate || ingredient.onHand <= 0) continue;
    const expiry = new Date(`${ingredient.expiryDate}T23:59:59`);
    if (Number.isNaN(expiry.getTime())) continue;
    const days = Math.floor(
      (expiry.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
    );
    const state =
      days < 0 ? 'expired' : days <= 7 ? 'critical' : days <= 30 ? 'warning' : null;
    if (!state) continue;
    rows.push({
      ingredientId: ingredient.id,
      name: ingredient.name,
      unit: ingredient.unit,
      onHand: ingredient.onHand,
      unitCost: ingredient.unitCost,
      value: ingredient.onHand * ingredient.unitCost,
      expiryDate: ingredient.expiryDate,
      daysUntilExpiry: days,
      state,
    });
  }
  return rows.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
}

export interface BasketPair {
  itemA: string;
  itemB: string;
  nameA: string;
  nameB: string;
  count: number;
  share: number;
}

export function marketBasket(orders: Order[]): BasketPair[] {
  const baskets: Set<string>[] = [];
  const names = new Map<string, string>();
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    const items = new Set<string>();
    for (const line of order.lines) {
      if (line.status === 'cancelled') continue;
      items.add(line.menuItemId);
      names.set(line.menuItemId, line.name);
    }
    if (items.size >= 2) baskets.push(items);
  }
  const counts = new Map<string, number>();
  for (const basket of baskets) {
    const ids = [...basket].sort();
    for (let a = 0; a < ids.length; a++) {
      for (let b = a + 1; b < ids.length; b++) {
        const key = `${ids[a]}|${ids[b]}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .map(([key, count]) => {
      const [itemA, itemB] = key.split('|');
      return {
        itemA,
        itemB,
        nameA: names.get(itemA) ?? itemA,
        nameB: names.get(itemB) ?? itemB,
        count,
        share: baskets.length === 0 ? 0 : count / baskets.length,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);
}

export type CustomerSegment = 'vip' | 'regular' | 'new' | 'atRisk' | 'lost';

export interface CustomerSegmentRow {
  customerId: string;
  recencyDays: number | null;
  frequency: number;
  spend: number;
  segment: CustomerSegment;
}

export function customerSegments(
  data: WorkspaceData,
  now: Date = new Date()
): CustomerSegmentRow[] {
  const stats = new Map<
    string,
    { last: string; frequency: number; spend: number }
  >();
  for (const order of data.orders) {
    if (order.status !== 'completed' || !order.customerId) continue;
    const closedAt = order.closedAt ?? order.openedAt;
    const row = stats.get(order.customerId) ?? {
      last: closedAt,
      frequency: 0,
      spend: 0,
    };
    row.frequency += 1;
    row.spend += calculateOrderTotals(order).total;
    if (closedAt > row.last) row.last = closedAt;
    stats.set(order.customerId, row);
  }
  return data.customers
    .map((customer) => {
      const stat = stats.get(customer.id);
      const recencyDays = stat
        ? Math.floor(
            (now.getTime() - new Date(stat.last).getTime()) /
              (24 * 60 * 60 * 1000)
          )
        : null;
      const frequency = stat?.frequency ?? 0;
      const spend = stat?.spend ?? 0;
      const segment: CustomerSegment =
        recencyDays === null
          ? 'new'
          : recencyDays > 90
            ? 'lost'
            : recencyDays > 30
              ? 'atRisk'
              : frequency >= 5
                ? 'vip'
                : frequency >= 2
                  ? 'regular'
                  : 'new';
      return {
        customerId: customer.id,
        recencyDays,
        frequency,
        spend,
        segment,
      };
    })
    .sort((a, b) => b.spend - a.spend);
}

export interface SalesHourRow {
  hour: number;
  orders: number;
  netSales: number;
}

export function salesByHour(orders: Order[]): SalesHourRow[] {
  const buckets = new Map<number, { orders: number; netSales: number }>();
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    const stamp = order.closedAt ?? order.openedAt;
    const hour = new Date(stamp).getHours();
    if (!Number.isFinite(hour)) continue;
    const bucket = buckets.get(hour) ?? { orders: 0, netSales: 0 };
    bucket.orders += 1;
    bucket.netSales += calculateOrderTotals(order).total;
    buckets.set(hour, bucket);
  }
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    orders: buckets.get(hour)?.orders ?? 0,
    netSales: buckets.get(hour)?.netSales ?? 0,
  }));
}

export interface WasteReasonRow {
  reason: string;
  movements: number;
  quantity: number;
  cost: number;
}

export function wasteByReason(data: WorkspaceData): WasteReasonRow[] {
  const rows = new Map<string, WasteReasonRow>();
  for (const movement of data.stockMovements) {
    if (movement.type !== 'waste') continue;
    const ingredient = data.ingredients.find(
      (candidate) => candidate.id === movement.ingredientId
    );
    const reason = movement.reason?.trim() || 'Uncategorized';
    const row = rows.get(reason) ?? {
      reason,
      movements: 0,
      quantity: 0,
      cost: 0,
    };
    row.movements += 1;
    row.quantity += movement.quantity;
    row.cost += movement.quantity * (ingredient?.unitCost ?? 0);
    rows.set(reason, row);
  }
  return [...rows.values()].sort((a, b) => b.cost - a.cost);
}

export interface DeliveryPerformanceRow {
  driver: string;
  deliveries: number;
  avgOutMinutes: number;
}

export function deliveryPerformance(orders: Order[]): {
  deliveries: number;
  avgOutMinutes: number;
  perDriver: DeliveryPerformanceRow[];
} {
  const rows = new Map<string, { deliveries: number; totalMinutes: number }>();
  let deliveries = 0;
  let totalMinutes = 0;
  for (const order of orders) {
    if (!order.dispatchedAt || !order.deliveredAt) continue;
    const minutes =
      (new Date(order.deliveredAt).getTime() -
        new Date(order.dispatchedAt).getTime()) /
      60000;
    if (!Number.isFinite(minutes) || minutes < 0) continue;
    deliveries += 1;
    totalMinutes += minutes;
    const driver = order.driverName?.trim() || 'Unassigned';
    const row = rows.get(driver) ?? { deliveries: 0, totalMinutes: 0 };
    row.deliveries += 1;
    row.totalMinutes += minutes;
    rows.set(driver, row);
  }
  return {
    deliveries,
    avgOutMinutes: deliveries === 0 ? 0 : totalMinutes / deliveries,
    perDriver: [...rows.entries()]
      .map(([driver, row]) => ({
        driver,
        deliveries: row.deliveries,
        avgOutMinutes: row.totalMinutes / row.deliveries,
      }))
      .sort((a, b) => b.deliveries - a.deliveries),
  };
}

export interface StaffHoursRow {
  staffId: string;
  entries: number;
  totalMinutes: number;
  openEntry: boolean;
}

export function staffHours(
  entries: TimeClockEntry[],
  since?: string
): StaffHoursRow[] {
  const rows = new Map<string, StaffHoursRow>();
  for (const entry of entries) {
    if (since && entry.clockInAt < since) continue;
    const row = rows.get(entry.staffId) ?? {
      staffId: entry.staffId,
      entries: 0,
      totalMinutes: 0,
      openEntry: false,
    };
    row.entries += 1;
    if (entry.clockOutAt) {
      const minutes =
        (new Date(entry.clockOutAt).getTime() -
          new Date(entry.clockInAt).getTime()) /
        60000;
      if (Number.isFinite(minutes) && minutes > 0) {
        row.totalMinutes += minutes;
      }
    } else {
      row.openEntry = true;
    }
    rows.set(entry.staffId, row);
  }
  return [...rows.values()].sort((a, b) => b.totalMinutes - a.totalMinutes);
}

export interface CostTrendRow {
  ingredientId: string;
  name: string;
  unit: string;
  purchases: number;
  firstCost: number;
  latestCost: number;
  changePercent: number;
}

export function ingredientCostTrends(data: WorkspaceData): CostTrendRow[] {
  const rows: CostTrendRow[] = [];
  for (const ingredient of data.ingredients) {
    const purchases = data.stockMovements
      .filter(
        (movement) =>
          movement.type === 'purchase' &&
          movement.ingredientId === ingredient.id &&
          movement.unitCost !== undefined &&
          movement.unitCost > 0
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (purchases.length < 2) continue;
    const firstCost = purchases[0].unitCost!;
    const latestCost = purchases[purchases.length - 1].unitCost!;
    if (firstCost === latestCost) continue;
    rows.push({
      ingredientId: ingredient.id,
      name: ingredient.name,
      unit: ingredient.unit,
      purchases: purchases.length,
      firstCost,
      latestCost,
      changePercent: ((latestCost - firstCost) / firstCost) * 100,
    });
  }
  return rows.sort(
    (a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)
  );
}

export interface ShiftVarianceRow {
  shiftId: string;
  label: string;
  cashier: string;
  closedAt: string;
  variance: number;
}

export function shiftVarianceTrend(data: WorkspaceData): {
  rows: ShiftVarianceRow[];
  totalVariance: number;
  overCount: number;
  underCount: number;
  exactCount: number;
} {
  const rows: ShiftVarianceRow[] = [];
  for (const shift of data.shifts) {
    if (shift.status !== 'closed' || shift.closingCash == null) continue;
    const metrics = shiftMetrics(data.orders, shift, data.cashEvents ?? []);
    rows.push({
      shiftId: shift.id,
      label: shift.label,
      cashier: shift.cashier,
      closedAt: shift.closedAt ?? '',
      variance: shift.closingCash - metrics.expectedCash,
    });
  }
  rows.sort((a, b) => a.closedAt.localeCompare(b.closedAt));
  return {
    rows,
    totalVariance: rows.reduce((sum, row) => sum + row.variance, 0),
    overCount: rows.filter((row) => row.variance > 0).length,
    underCount: rows.filter((row) => row.variance < 0).length,
    exactCount: rows.filter((row) => row.variance === 0).length,
  };
}

export interface OrderTimelineEvent {
  at: string;
  kind:
    | 'opened'
    | 'sentToKitchen'
    | 'lineReady'
    | 'payment'
    | 'tip'
    | 'refund'
    | 'closed'
    | 'cancelled'
    | 'dispatched'
    | 'delivered';
  label: string;
  detail?: string;
  amount?: number;
}

export function orderTimeline(order: Order): OrderTimelineEvent[] {
  const events: OrderTimelineEvent[] = [
    {
      at: order.openedAt,
      kind: 'opened',
      label: 'Check opened',
      detail: order.source,
    },
  ];
  const sentGroups = new Map<string, { count: number; names: string[] }>();
  for (const line of order.lines) {
    if (!line.sentAt) continue;
    const group = sentGroups.get(line.sentAt) ?? { count: 0, names: [] };
    group.count += line.quantity;
    group.names.push(line.name);
    sentGroups.set(line.sentAt, group);
  }
  for (const [at, group] of sentGroups) {
    events.push({
      at,
      kind: 'sentToKitchen',
      label: `${group.count} item(s) sent to kitchen`,
      detail: group.names.slice(0, 3).join(', ') + (group.names.length > 3 ? '…' : ''),
    });
  }
  for (const line of order.lines) {
    if (line.readyAt) {
      events.push({
        at: line.readyAt,
        kind: 'lineReady',
        label: `${line.name} ready`,
        detail: line.station,
      });
    }
  }
  for (const payment of order.payments) {
    events.push({
      at: payment.tenderedAt,
      kind: 'payment',
      label: `Payment — ${payment.method}`,
      amount: payment.amount,
    });
  }
  for (const tip of order.tips ?? []) {
    events.push({
      at: tip.tenderedAt,
      kind: 'tip',
      label: `Tip — ${tip.method}`,
      amount: tip.amount,
    });
  }
  for (const refund of order.refunds ?? []) {
    events.push({
      at: refund.createdAt,
      kind: 'refund',
      label: `Refund — ${refund.method}`,
      detail: refund.note || undefined,
      amount: -refund.amount,
    });
  }
  if (order.dispatchedAt) {
    events.push({
      at: order.dispatchedAt,
      kind: 'dispatched',
      label: 'Out for delivery',
      detail: order.driverName,
    });
  }
  if (order.deliveredAt) {
    events.push({
      at: order.deliveredAt,
      kind: 'delivered',
      label: 'Delivered',
    });
  }
  if (order.closedAt) {
    events.push({
      at: order.closedAt,
      kind: order.status === 'cancelled' ? 'cancelled' : 'closed',
      label:
        order.status === 'cancelled'
          ? `Cancelled${order.cancelReason ? ` — ${order.cancelReason}` : ''}`
          : 'Check closed',
    });
  }
  return events.sort((a, b) => a.at.localeCompare(b.at));
}

export interface ItemVelocityRow {
  menuItemId: string;
  name: string;
  currentUnits: number;
  previousUnits: number;
  changePercent: number | null;
}

export function itemVelocity(
  orders: Order[],
  now: Date = new Date()
): ItemVelocityRow[] {
  const dayMs = 24 * 60 * 60 * 1000;
  const currentStart = now.getTime() - 7 * dayMs;
  const previousStart = now.getTime() - 14 * dayMs;
  const rows = new Map<string, ItemVelocityRow>();
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    const stamp = new Date(order.closedAt ?? order.openedAt).getTime();
    if (!Number.isFinite(stamp) || stamp < previousStart) continue;
    const current = stamp >= currentStart;
    for (const line of order.lines) {
      if (line.status === 'cancelled') continue;
      const row = rows.get(line.menuItemId) ?? {
        menuItemId: line.menuItemId,
        name: line.name,
        currentUnits: 0,
        previousUnits: 0,
        changePercent: null,
      };
      if (current) {
        row.currentUnits += line.quantity;
      } else {
        row.previousUnits += line.quantity;
      }
      rows.set(line.menuItemId, row);
    }
  }
  return [...rows.values()]
    .filter((row) => row.currentUnits + row.previousUnits > 0)
    .map((row) => ({
      ...row,
      changePercent:
        row.previousUnits === 0
          ? row.currentUnits > 0
            ? null
            : 0
          : ((row.currentUnits - row.previousUnits) / row.previousUnits) * 100,
    }))
    .sort(
      (a, b) =>
        Math.abs(b.changePercent ?? 200) - Math.abs(a.changePercent ?? 200)
    );
}

export interface ModifierRow {
  name: string;
  timesChosen: number;
  units: number;
  upsellTotal: number;
}

/** Aggregates modifier picks across completed orders for upsell analytics. */
export function modifierAnalytics(orders: Order[]): ModifierRow[] {
  const rows = new Map<string, ModifierRow>();
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    for (const line of order.lines) {
      if (line.status === 'cancelled') continue;
      for (const modifier of line.modifiers) {
        const row =
          rows.get(modifier.name) ??
          ({ name: modifier.name, timesChosen: 0, units: 0, upsellTotal: 0 } as ModifierRow);
        row.timesChosen += 1;
        row.units += line.quantity;
        row.upsellTotal += modifier.priceDelta * line.quantity;
        rows.set(modifier.name, row);
      }
    }
  }
  return [...rows.values()].sort((a, b) => b.upsellTotal - a.upsellTotal);
}

export interface ReservationPatternReport {
  byHour: Array<{ hour: number; bookings: number; covers: number }>;
  averagePartySize: number;
  partySizes: Array<{ size: number; count: number }>;
  peakHour: number | null;
}

/** Booking patterns: when parties book for, and how large they are. */
export function reservationPatterns(
  reservations: Reservation[]
): ReservationPatternReport {
  const active = reservations.filter(
    (reservation) => reservation.status !== 'cancelled'
  );
  const hourBuckets = new Map<number, { bookings: number; covers: number }>();
  const sizeBuckets = new Map<number, number>();
  let totalCovers = 0;
  for (const reservation of active) {
    const hour = new Date(reservation.startsAt).getHours();
    const bucket = hourBuckets.get(hour) ?? { bookings: 0, covers: 0 };
    bucket.bookings += 1;
    bucket.covers += reservation.partySize;
    hourBuckets.set(hour, bucket);
    sizeBuckets.set(
      reservation.partySize,
      (sizeBuckets.get(reservation.partySize) ?? 0) + 1
    );
    totalCovers += reservation.partySize;
  }
  const byHour = [...hourBuckets.entries()]
    .map(([hour, bucket]) => ({ hour, ...bucket }))
    .sort((a, b) => a.hour - b.hour);
  let peakHour: number | null = null;
  let peakCovers = 0;
  for (const row of byHour) {
    if (row.covers > peakCovers) {
      peakCovers = row.covers;
      peakHour = row.hour;
    }
  }
  return {
    byHour,
    averagePartySize: active.length ? totalCovers / active.length : 0,
    partySizes: [...sizeBuckets.entries()]
      .map(([size, count]) => ({ size, count }))
      .sort((a, b) => a.size - b.size),
    peakHour,
  };
}

export interface StationLoadRow {
  station: KitchenStation;
  items: number;
  lines: number;
  peakHour: number | null;
  peakItems: number;
}

/** Kitchen load per station: production volume and the peak production hour. */
export function stationLoadReport(
  data: WorkspaceData
): StationLoadRow[] {
  const itemsById = new Map(data.menuItems.map((item) => [item.id, item]));
  const rows = new Map<
    KitchenStation,
    { items: number; lines: number; byHour: Map<number, number> }
  >();
  for (const order of data.orders) {
    if (order.status !== 'completed') continue;
    for (const line of order.lines) {
      if (line.status === 'cancelled') continue;
      const item = itemsById.get(line.menuItemId);
      const station = item?.station;
      if (!station) continue;
      const row =
        rows.get(station) ??
        ({ items: 0, lines: 0, byHour: new Map() } as {
          items: number;
          lines: number;
          byHour: Map<number, number>;
        });
      row.items += line.quantity;
      row.lines += 1;
      const hour = new Date(line.sentAt ?? order.openedAt).getHours();
      row.byHour.set(hour, (row.byHour.get(hour) ?? 0) + line.quantity);
      rows.set(station, row);
    }
  }
  return [...rows.entries()]
    .map(([station, row]) => {
      let peakHour: number | null = null;
      let peakItems = 0;
      for (const [hour, items] of row.byHour.entries()) {
        if (items > peakItems) {
          peakItems = items;
          peakHour = hour;
        }
      }
      return {
        station,
        items: row.items,
        lines: row.lines,
        peakHour,
        peakItems,
      };
    })
    .sort((a, b) => b.items - a.items);
}

export interface StockDepletionRow {
  ingredientId: string;
  name: string;
  unit: string;
  onHand: number;
  dailyUsage: number;
  daysRemaining: number | null;
  reorderPoint: number;
}

/** Days of stock remaining per ingredient from trailing-14-day usage velocity. */
export function stockDepletion(
  data: WorkspaceData,
  now: Date = new Date(),
  windowDays = 14
): StockDepletionRow[] {
  const since = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const usageByIngredient = new Map<string, number>();
  for (const movement of data.stockMovements) {
    if (movement.type !== 'usage') continue;
    if (new Date(movement.createdAt) < since) continue;
    usageByIngredient.set(
      movement.ingredientId,
      (usageByIngredient.get(movement.ingredientId) ?? 0) +
        Math.abs(movement.quantity)
    );
  }
  return data.ingredients
    .map((ingredient) => {
      const usage = usageByIngredient.get(ingredient.id) ?? 0;
      const dailyUsage = usage / windowDays;
      return {
        ingredientId: ingredient.id,
        name: ingredient.name,
        unit: ingredient.unit,
        onHand: ingredient.onHand,
        dailyUsage,
        daysRemaining:
          dailyUsage > 0 ? ingredient.onHand / dailyUsage : null,
        reorderPoint: ingredient.reorderPoint,
      };
    })
    .sort((a, b) => (a.daysRemaining ?? Infinity) - (b.daysRemaining ?? Infinity));
}

export interface UsageVarianceRow {
  ingredientId: string;
  name: string;
  unit: string;
  theoretical: number;
  actualUsage: number;
  waste: number;
  variance: number;
  variancePercent: number | null;
}

/**
 * Theoretical consumption (completed-order recipes) versus recorded usage and
 * waste — the over/under-use control report.
 */
export function usageVariance(data: WorkspaceData): UsageVarianceRow[] {
  const theoreticalByIngredient = new Map<string, number>();
  for (const order of data.orders) {
    if (order.status !== 'completed') continue;
    const usage = usageForOrder(order, data.menuItems);
    for (const [ingredientId, quantity] of Object.entries(usage)) {
      theoreticalByIngredient.set(
        ingredientId,
        (theoreticalByIngredient.get(ingredientId) ?? 0) + quantity
      );
    }
  }
  const actualByIngredient = new Map<string, { usage: number; waste: number }>();
  for (const movement of data.stockMovements) {
    if (movement.type !== 'usage' && movement.type !== 'waste') continue;
    const row = actualByIngredient.get(movement.ingredientId) ?? {
      usage: 0,
      waste: 0,
    };
    if (movement.type === 'usage') row.usage += Math.abs(movement.quantity);
    else row.waste += Math.abs(movement.quantity);
    actualByIngredient.set(movement.ingredientId, row);
  }
  const ingredientIds = new Set([
    ...theoreticalByIngredient.keys(),
    ...actualByIngredient.keys(),
  ]);
  return [...ingredientIds]
    .map((ingredientId) => {
      const ingredient = data.ingredients.find(
        (candidate) => candidate.id === ingredientId
      );
      const theoretical = theoreticalByIngredient.get(ingredientId) ?? 0;
      const actual = actualByIngredient.get(ingredientId) ?? {
        usage: 0,
        waste: 0,
      };
      const variance = actual.usage - theoretical;
      return {
        ingredientId,
        name: ingredient?.name ?? ingredientId,
        unit: ingredient?.unit ?? '',
        theoretical,
        actualUsage: actual.usage,
        waste: actual.waste,
        variance,
        variancePercent:
          theoretical > 0 ? (variance / theoretical) * 100 : null,
      };
    })
    .sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
}

export interface LossControlRow {
  staffId: string | undefined;
  staffName: string;
  voids: number;
  voidValue: number;
  refunds: number;
  refundValue: number;
  discounts: number;
}

/** Loss-control audit per operator: voids, refunds and discounts granted. */
export function lossControlReport(
  orders: Order[],
  staff: StaffMember[] | undefined
): LossControlRow[] {
  const rows = new Map<string, LossControlRow>();
  const nameFor = (staffId: string | undefined) =>
    staff?.find((member) => member.id === staffId)?.name ??
    (staffId ? staffId : 'Unattributed');
  const rowFor = (staffId: string | undefined) => {
    const key = staffId ?? '';
    let row = rows.get(key);
    if (!row) {
      row = {
        staffId,
        staffName: nameFor(staffId),
        voids: 0,
        voidValue: 0,
        refunds: 0,
        refundValue: 0,
        discounts: 0,
      };
      rows.set(key, row);
    }
    return row;
  };
  for (const order of orders) {
    const row = rowFor(order.staffId);
    for (const line of order.lines) {
      if (line.status !== 'cancelled') continue;
      row.voids += 1;
      const lineNet =
        line.quantity *
          (line.unitPrice +
            line.modifiers.reduce((sum, modifier) => sum + modifier.priceDelta, 0)) -
        (line.discountAmount ?? 0);
      row.voidValue += lineNet;
    }
    for (const refund of order.refunds ?? []) {
      row.refunds += 1;
      row.refundValue += refund.amount;
    }
    row.discounts +=
      order.discountAmount +
      order.lines.reduce((sum, line) => sum + (line.discountAmount ?? 0), 0);
  }
  return [...rows.values()]
    .filter(
      (row) => row.voids > 0 || row.refunds > 0 || row.discounts > 0
    )
    .sort((a, b) => b.voidValue + b.refundValue - (a.voidValue + a.refundValue));
}

export interface TipPoolRow {
  staffId: string;
  staffName: string;
  hoursWorked: number;
  share: number;
}

/**
 * Pools tips from completed orders and distributes them proportionally to
 * clocked hours — the classic tip-pooling arrangement.
 */
export function tipPoolReport(
  data: WorkspaceData,
  sinceDays = 7,
  now: Date = new Date()
): { totalTips: number; totalHours: number; rows: TipPoolRow[] } {
  const since = new Date(now.getTime() - sinceDays * 24 * 60 * 60 * 1000);
  let totalTips = 0;
  for (const order of data.orders) {
    if (order.status !== 'completed') continue;
    for (const tip of order.tips ?? []) {
      if (new Date(tip.tenderedAt) < since) continue;
      totalTips += tip.amount;
    }
  }
  const hoursByStaff = new Map<string, number>();
  for (const entry of data.timeClock ?? []) {
    if (!entry.clockOutAt) continue;
    const clockIn = new Date(entry.clockInAt);
    if (clockIn < since) continue;
    const hours =
      (new Date(entry.clockOutAt).getTime() - clockIn.getTime()) / 3600000;
    hoursByStaff.set(
      entry.staffId,
      (hoursByStaff.get(entry.staffId) ?? 0) + hours
    );
  }
  const totalHours = [...hoursByStaff.values()].reduce(
    (sum, hours) => sum + hours,
    0
  );
  const rows: TipPoolRow[] = [...hoursByStaff.entries()]
    .map(([staffId, hoursWorked]) => ({
      staffId,
      staffName:
        data.staff?.find((member) => member.id === staffId)?.name ?? staffId,
      hoursWorked,
      share: totalHours > 0 ? (totalTips * hoursWorked) / totalHours : 0,
    }))
    .sort((a, b) => b.hoursWorked - a.hoursWorked);
  return { totalTips, totalHours, rows };
}

/** Inbox orders whose SKUs all resolve to sellable items — safe to auto-accept. */
export function autoAcceptableInboxOrders(
  data: WorkspaceData
): OnlineInboxOrder[] {
  return (data.onlineInbox ?? []).filter((inboxOrder) => {
    if (inboxOrder.status !== 'pending') return false;
    if (inboxOrder.lines.length === 0) return false;
    return inboxOrder.lines.every((line) => {
      const item = data.menuItems.find(
        (candidate) => candidate.sku.toLowerCase() === line.sku.toLowerCase()
      );
      return item && item.active && isItemAvailableAt(item, new Date());
    });
  });
}

export interface DayDigest {
  netSales: number;
  orderCount: number;
  averageTicket: number;
  itemsSold: number;
  tips: number;
  comparisonNetSales: number;
  comparisonOrderCount: number;
  salesDeltaPercent: number | null;
}

/** Sales digest for a single day, with the prior day as comparison. */
export function dayDigest(
  orders: Order[],
  day: Date = new Date()
): DayDigest {
  const startOfDay = new Date(day);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
  const startOfPrior = new Date(startOfDay.getTime() - 24 * 60 * 60 * 1000);
  const inWindow = (order: Order, start: Date, end: Date) => {
    if (order.status !== 'completed') return false;
    const closed = new Date(order.closedAt ?? order.openedAt);
    return closed >= start && closed < end;
  };
  const summarize = (start: Date, end: Date) => {
    const windowOrders = orders.filter((order) => inWindow(order, start, end));
    let netSales = 0;
    let itemsSold = 0;
    let tips = 0;
    for (const order of windowOrders) {
      const totals = calculateOrderTotals(order);
      netSales += totals.total;
      tips += (order.tips ?? []).reduce((sum, tip) => sum + tip.amount, 0);
      for (const line of order.lines) {
        if (line.status !== 'cancelled') itemsSold += line.quantity;
      }
    }
    return { netSales, orderCount: windowOrders.length, itemsSold, tips };
  };
  const today = summarize(startOfDay, endOfDay);
  const prior = summarize(startOfPrior, startOfDay);
  return {
    netSales: today.netSales,
    orderCount: today.orderCount,
    averageTicket:
      today.orderCount > 0 ? today.netSales / today.orderCount : 0,
    itemsSold: today.itemsSold,
    tips: today.tips,
    comparisonNetSales: prior.netSales,
    comparisonOrderCount: prior.orderCount,
    salesDeltaPercent:
      prior.netSales > 0
        ? ((today.netSales - prior.netSales) / prior.netSales) * 100
        : null,
  };
}

export interface LaborEfficiencyRow {
  staffId: string;
  staffName: string;
  hoursWorked: number;
  netSales: number;
  salesPerHour: number;
  checks: number;
}

/** Net sales per clocked hour per operator — staffing efficiency over 7 days. */
export function laborEfficiency(
  data: WorkspaceData,
  sinceDays = 7,
  now: Date = new Date()
): LaborEfficiencyRow[] {
  const since = new Date(now.getTime() - sinceDays * 24 * 60 * 60 * 1000);
  const hoursByStaff = new Map<string, number>();
  for (const entry of data.timeClock ?? []) {
    if (!entry.clockOutAt) continue;
    if (new Date(entry.clockInAt) < since) continue;
    const hours =
      (new Date(entry.clockOutAt).getTime() -
        new Date(entry.clockInAt).getTime()) /
      3600000;
    hoursByStaff.set(
      entry.staffId,
      (hoursByStaff.get(entry.staffId) ?? 0) + hours
    );
  }
  const salesByStaff = new Map<string, { netSales: number; checks: number }>();
  for (const order of data.orders) {
    if (order.status !== 'completed' || !order.staffId) continue;
    if (new Date(order.closedAt ?? order.openedAt) < since) continue;
    const row = salesByStaff.get(order.staffId) ?? { netSales: 0, checks: 0 };
    row.netSales += calculateOrderTotals(order).total;
    row.checks += 1;
    salesByStaff.set(order.staffId, row);
  }
  const staffIds = new Set([...hoursByStaff.keys(), ...salesByStaff.keys()]);
  return [...staffIds]
    .map((staffId) => {
      const hoursWorked = hoursByStaff.get(staffId) ?? 0;
      const sales = salesByStaff.get(staffId) ?? { netSales: 0, checks: 0 };
      return {
        staffId,
        staffName:
          data.staff?.find((member) => member.id === staffId)?.name ?? staffId,
        hoursWorked,
        netSales: sales.netSales,
        salesPerHour: hoursWorked > 0 ? sales.netSales / hoursWorked : 0,
        checks: sales.checks,
      };
    })
    .sort((a, b) => b.salesPerHour - a.salesPerHour);
}

export interface PrepListRow {
  ingredientId: string;
  name: string;
  unit: string;
  averageDailyUsage: number;
  suggestedPrep: number;
  onHand: number;
  shortfall: number;
}

/**
 * Tomorrow's prep list: average ingredient usage on the same weekday across
 * the trailing 4 weeks, minus what is already on hand.
 */
export function prepList(
  data: WorkspaceData,
  forDate: Date = new Date()
): PrepListRow[] {
  const weekday = forDate.getDay();
  const dayMs = 24 * 60 * 60 * 1000;
  const windowStart = forDate.getTime() - 28 * dayMs;
  let matchingDays = 0;
  const seenDays = new Set<string>();
  const usageByIngredient = new Map<string, number>();
  for (const order of data.orders) {
    if (order.status !== 'completed') continue;
    const closed = new Date(order.closedAt ?? order.openedAt);
    if (closed.getDay() !== weekday) continue;
    if (closed.getTime() < windowStart || closed.getTime() > forDate.getTime())
      continue;
    seenDays.add(closed.toISOString().slice(0, 10));
    const usage = usageForOrder(order, data.menuItems);
    for (const [ingredientId, quantity] of Object.entries(usage)) {
      usageByIngredient.set(
        ingredientId,
        (usageByIngredient.get(ingredientId) ?? 0) + quantity
      );
    }
  }
  matchingDays = Math.max(seenDays.size, 1);
  return [...usageByIngredient.entries()]
    .map(([ingredientId, totalUsage]) => {
      const ingredient = data.ingredients.find(
        (candidate) => candidate.id === ingredientId
      );
      const averageDailyUsage = totalUsage / matchingDays;
      const onHand = ingredient?.onHand ?? 0;
      return {
        ingredientId,
        name: ingredient?.name ?? ingredientId,
        unit: ingredient?.unit ?? '',
        averageDailyUsage,
        suggestedPrep: averageDailyUsage,
        onHand,
        shortfall: Math.max(0, averageDailyUsage - onHand),
      };
    })
    .sort((a, b) => b.averageDailyUsage - a.averageDailyUsage);
}

export interface VatSummaryRow {
  vatRate: number;
  taxableSales: number;
  vatCollected: number;
  units: number;
}

/** VAT breakdown by rate across completed orders — the accounting summary. */
export function vatSummary(orders: Order[]): VatSummaryRow[] {
  const rows = new Map<number, VatSummaryRow>();
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    const totals = calculateOrderTotals(order);
    const orderLevelDiscount = order.discountAmount + totals.promotionDiscount;
    const activeLines = order.lines.filter(
      (line) => line.status !== 'cancelled'
    );
    const netAfterLine = activeLines.map(
      (line) => calculateLineAmount(line) - lineDiscount(line)
    );
    const netTotal = netAfterLine.reduce((sum, net) => sum + net, 0);
    activeLines.forEach((line, index) => {
      const net = netAfterLine[index];
      const discounted =
        netTotal === 0 ? net : net - (orderLevelDiscount * net) / netTotal;
      const rate = line.vatRate;
      const row =
        rows.get(rate) ??
        ({ vatRate: rate, taxableSales: 0, vatCollected: 0, units: 0 } as VatSummaryRow);
      row.taxableSales += discounted;
      row.vatCollected += Math.round(discounted * rate);
      row.units += line.quantity;
      rows.set(rate, row);
    });
  }
  return [...rows.values()].sort((a, b) => b.vatRate - a.vatRate);
}

/** Sales-per-cover across completed dine-in checks with recorded guest counts. */
export function coverAnalytics(orders: Order[]): {
  totalCovers: number;
  netSales: number;
  salesPerCover: number;
  averagePartySize: number;
  checksWithCovers: number;
} {
  let totalCovers = 0;
  let netSales = 0;
  let checksWithCovers = 0;
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    if (!order.guestCount || order.guestCount <= 0) continue;
    checksWithCovers += 1;
    totalCovers += order.guestCount;
    netSales += calculateOrderTotals(order).total;
  }
  return {
    totalCovers,
    netSales,
    salesPerCover: totalCovers > 0 ? netSales / totalCovers : 0,
    averagePartySize: checksWithCovers > 0 ? totalCovers / checksWithCovers : 0,
    checksWithCovers,
  };
}

/** A customer's outstanding house-account balance: on-account payments minus settlements. */
export function customerTabBalance(
  orders: Order[],
  settlements: { customerId: string; amount: number }[],
  customerId: string
): number {
  let charged = 0;
  for (const order of orders) {
    if (order.customerId !== customerId) continue;
    if (order.status === 'cancelled') continue;
    for (const payment of order.payments) {
      if (payment.method === 'onAccount') charged += payment.amount;
    }
  }
  const settled = settlements
    .filter((entry) => entry.customerId === customerId)
    .reduce((sum, entry) => sum + entry.amount, 0);
  return charged - settled;
}

/** Per-customer tab exposure with the age of the oldest unsettled charge. */
export function tabExposureReport(
  orders: Order[],
  settlements: { customerId: string; amount: number }[],
  customers: { id: string; name: string }[],
  now: Date
): {
  customerId: string;
  name: string;
  balance: number;
  oldestChargeAt: string | null;
  ageDays: number;
  chargeCount: number;
}[] {
  const rows = [];
  for (const customer of customers) {
    const balance = customerTabBalance(orders, settlements, customer.id);
    if (balance <= 0) continue;
    const charges: string[] = [];
    let chargeCount = 0;
    for (const order of orders) {
      if (order.customerId !== customer.id) continue;
      if (order.status === 'cancelled') continue;
      for (const payment of order.payments) {
        if (payment.method !== 'onAccount') continue;
        chargeCount += 1;
        charges.push(payment.tenderedAt);
      }
    }
    charges.sort();
    const oldestChargeAt = charges[0] ?? null;
    const ageDays = oldestChargeAt
      ? Math.max(
          0,
          Math.floor(
            (now.getTime() - new Date(oldestChargeAt).getTime()) /
              (24 * 60 * 60 * 1000)
          )
        )
      : 0;
    rows.push({
      customerId: customer.id,
      name: customer.name,
      balance,
      oldestChargeAt,
      ageDays,
      chargeCount,
    });
  }
  rows.sort((a, b) => b.balance - a.balance);
  return rows;
}

/** "All-day" kitchen counts: total open quantity per item per station — the expediter's aggregate view. */
export function kitchenAllDayCounts(
  orders: Order[]
): { station: string; name: string; quantity: number }[] {
  const counts = new Map<string, { station: string; name: string; quantity: number }>();
  for (const order of orders) {
    if (order.status === 'completed' || order.status === 'cancelled') continue;
    for (const line of order.lines) {
      if (line.status === 'cancelled' || line.status === 'served') continue;
      if (line.status === 'queued') continue;
      const key = `${line.station}|${line.name}`;
      const entry = counts.get(key) ?? {
        station: line.station,
        name: line.name,
        quantity: 0,
      };
      entry.quantity += line.quantity;
      counts.set(key, entry);
    }
  }
  return [...counts.values()].sort((a, b) =>
    a.station === b.station
      ? b.quantity - a.quantity
      : a.station.localeCompare(b.station)
  );
}

export const REFUND_REASONS = [
  'customerComplaint',
  'wrongOrder',
  'qualityIssue',
  'overcharge',
  'staffError',
  'other',
] as const;

export function refundReasonLabel(reason: string): string {
  return (
    {
      customerComplaint: 'Customer complaint',
      wrongOrder: 'Wrong order',
      qualityIssue: 'Quality issue',
      overcharge: 'Overcharge',
      staffError: 'Staff error',
      other: 'Other',
    }[reason] ?? reason
  );
}

/** Refund exposure grouped by reason — the loss-control breakdown. */
export function refundsByReason(
  orders: Order[]
): { reason: string; count: number; amount: number }[] {
  const buckets = new Map<string, { count: number; amount: number }>();
  for (const order of orders) {
    for (const refund of order.refunds ?? []) {
      const key = refund.reason?.trim() || 'uncategorized';
      const bucket = buckets.get(key) ?? { count: 0, amount: 0 };
      bucket.count += 1;
      bucket.amount += refund.amount;
      buckets.set(key, bucket);
    }
  }
  return [...buckets.entries()]
    .map(([reason, bucket]) => ({ reason, ...bucket }))
    .sort((a, b) => b.amount - a.amount);
}

/** Occupied minutes for a table's active order. */
export function seatingMinutes(order: Order | undefined, now: Date): number {
  if (!order) return 0;
  return Math.max(
    1,
    Math.round((now.getTime() - new Date(order.openedAt).getTime()) / 60000)
  );
}

/** Severity of an occupied table by elapsed minutes: warning past 60, critical past 90. */
export function seatingSeverity(
  minutes: number
): 'normal' | 'warning' | 'critical' {
  if (minutes > 90) return 'critical';
  if (minutes > 60) return 'warning';
  return 'normal';
}

/** Void exposure grouped by cancel reason — the loss-control breakdown for line voids. */
export function voidsByReason(
  orders: Order[]
): { reason: string; count: number; quantity: number; value: number }[] {
  const buckets = new Map<
    string,
    { count: number; quantity: number; value: number }
  >();
  for (const order of orders) {
    for (const line of order.lines) {
      if (line.status !== 'cancelled') continue;
      const key = line.cancelReason?.trim() || 'uncategorized';
      const bucket = buckets.get(key) ?? { count: 0, quantity: 0, value: 0 };
      bucket.count += 1;
      bucket.quantity += line.quantity;
      bucket.value += calculateLineAmount(line);
      buckets.set(key, bucket);
    }
  }
  return [...buckets.entries()]
    .map(([reason, bucket]) => ({ reason, ...bucket }))
    .sort((a, b) => b.value - a.value);
}

/** Waitlist quote accuracy: actual wait (addedAt → seatedAt) vs quoted minutes. */
export function waitlistQuoteAccuracy(entries: {
  quotedMinutes?: number;
  status: string;
  addedAt: string;
  seatedAt?: string;
}[]): {
  seatedWithQuotes: number;
  averageActualMinutes: number;
  averageQuotedMinutes: number;
  averageOverrun: number;
  withinQuotePercent: number;
} {
  let count = 0;
  let actualSum = 0;
  let quotedSum = 0;
  let within = 0;
  for (const entry of entries) {
    if (entry.status !== 'seated' || !entry.seatedAt) continue;
    if (entry.quotedMinutes === undefined) continue;
    const actual = Math.max(
      0,
      Math.round(
        (new Date(entry.seatedAt).getTime() - new Date(entry.addedAt).getTime()) /
          60000
      )
    );
    count += 1;
    actualSum += actual;
    quotedSum += entry.quotedMinutes;
    if (actual <= entry.quotedMinutes) within += 1;
  }
  return {
    seatedWithQuotes: count,
    averageActualMinutes: count > 0 ? actualSum / count : 0,
    averageQuotedMinutes: count > 0 ? quotedSum / count : 0,
    averageOverrun: count > 0 ? (actualSum - quotedSum) / count : 0,
    withinQuotePercent: count > 0 ? Math.round((within / count) * 100) : 0,
  };
}

/** Last purchase price per supplier for ingredients bought from more than one supplier. */
export function supplierPriceComparison(
  movements: {
    ingredientId: string;
    type: string;
    quantity: number;
    unitCost?: number;
    reference: string;
    createdAt: string;
  }[],
  purchaseOrders: {
    id: string;
    number: string;
    supplierId: string;
    status: string;
  }[],
  ingredients: { id: string; name: string; unit: string }[],
  suppliers: { id: string; name: string }[]
): {
  ingredientId: string;
  name: string;
  unit: string;
  prices: { supplierId: string; supplierName: string; unitCost: number }[];
  spreadPercent: number;
}[] {
  // purchase movements carry the PO number as their reference — map it to the supplier
  const poSupplier = new Map<string, string>();
  for (const po of purchaseOrders) {
    poSupplier.set(po.number, po.supplierId);
    poSupplier.set(po.id, po.supplierId);
  }
  const latest = new Map<string, Map<string, { unitCost: number; at: string }>>();
  for (const movement of movements) {
    if (movement.type !== 'purchase' || movement.unitCost === undefined) continue;
    const supplierId = poSupplier.get(movement.reference);
    if (!supplierId) continue;
    const perIngredient =
      latest.get(movement.ingredientId) ?? new Map<string, { unitCost: number; at: string }>();
    const current = perIngredient.get(supplierId);
    if (!current || movement.createdAt > current.at) {
      perIngredient.set(supplierId, {
        unitCost: movement.unitCost,
        at: movement.createdAt,
      });
    }
    latest.set(movement.ingredientId, perIngredient);
  }
  const rows = [];
  for (const [ingredientId, perSupplier] of latest) {
    if (perSupplier.size < 2) continue;
    const ingredient = ingredients.find((item) => item.id === ingredientId);
    if (!ingredient) continue;
    const prices = [...perSupplier.entries()]
      .map(([supplierId, entry]) => ({
        supplierId,
        supplierName:
          suppliers.find((supplier) => supplier.id === supplierId)?.name ??
          supplierId,
        unitCost: entry.unitCost,
      }))
      .sort((a, b) => a.unitCost - b.unitCost);
    const cheapest = prices[0].unitCost;
    const priciest = prices[prices.length - 1].unitCost;
    rows.push({
      ingredientId,
      name: ingredient.name,
      unit: ingredient.unit,
      prices,
      spreadPercent:
        cheapest > 0 ? Math.round(((priciest - cheapest) / cheapest) * 100) : 0,
    });
  }
  rows.sort((a, b) => b.spreadPercent - a.spreadPercent);
  return rows;
}

/** Aggregator-friendly menu sync payload: items grouped by category with channel pricing. */
export function buildMenuSyncPayload(
  data: {
    restaurant: { name: string };
    categories: { id: string; name: string; sortOrder: number }[];
    menuItems: MenuItem[];
    modifierGroups: {
      id: string;
      name: string;
      minSelections: number;
      maxSelections: number;
      options: { id: string; name: string; priceDelta: number }[];
    }[];
  },
  generatedAt: string
): {
  restaurant: string;
  generatedAt: string;
  categories: {
    id: string;
    name: string;
    items: {
      sku: string;
      name: string;
      price: number;
      vatRate: number;
      available: boolean;
      channelPrices?: Partial<Record<OrderChannel, number>>;
      allergens?: string[];
      modifiers?: {
        name: string;
        required: boolean;
        minSelections: number;
        maxSelections: number;
        options: { name: string; priceDelta: number }[];
      }[];
    }[];
  }[];
} {
  const categories = [...data.categories].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  return {
    restaurant: data.restaurant.name,
    generatedAt,
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      items: data.menuItems
        .filter((item) => item.categoryId === category.id)
        .map((item) => ({
          sku: item.sku,
          name: item.name,
          price: item.price,
          vatRate: item.vatRate,
          available: item.active && !item.soldOut,
          ...(item.channelPrices && Object.keys(item.channelPrices).length > 0
            ? { channelPrices: item.channelPrices }
            : {}),
          ...(item.allergens && item.allergens.length > 0
            ? { allergens: item.allergens }
            : {}),
          ...(item.modifierGroupIds.length > 0
            ? {
                modifiers: item.modifierGroupIds
                  .map((groupId) =>
                    data.modifierGroups.find((group) => group.id === groupId)
                  )
                  .filter((group) => group !== undefined)
                  .map((group) => ({
                    name: group.name,
                    required: group.minSelections > 0,
                    minSelections: group.minSelections,
                    maxSelections: group.maxSelections,
                    options: group.options.map((option) => ({
                      name: option.name,
                      priceDelta: option.priceDelta,
                    })),
                  })),
              }
            : {}),
        })),
    })),
  };
}

/** Staff meal exposure: value of orders flagged as staff meals. */
export function staffMealReport(orders: Order[]): {
  orderCount: number;
  totalValue: number;
  byStaff: { staffId: string; name: string; count: number; value: number }[];
} {
  const meals = orders.filter(
    (order) => order.staffMeal && order.status === 'completed'
  );
  const byStaff = new Map<string, { count: number; value: number }>();
  let totalValue = 0;
  for (const order of meals) {
    const value = calculateOrderTotals(order).total;
    totalValue += value;
    const key = order.staffId ?? 'unattributed';
    const bucket = byStaff.get(key) ?? { count: 0, value: 0 };
    bucket.count += 1;
    bucket.value += value;
    byStaff.set(key, bucket);
  }
  return {
    orderCount: meals.length,
    totalValue,
    byStaff: [...byStaff.entries()]
      .map(([staffId, bucket]) => ({ staffId, name: staffId, ...bucket }))
      .sort((a, b) => b.value - a.value),
  };
}

/** Revenue by dining area — table-assigned dine-in sales grouped by area. */
export function revenueByArea(
  orders: Order[],
  tables: { id: string; area: string }[]
): { area: string; orders: number; revenue: number }[] {
  const areas = new Map<string, { orders: number; revenue: number }>();
  const tableArea = new Map(tables.map((table) => [table.id, table.area]));
  for (const order of orders) {
    if (order.status !== 'completed' || !order.tableId) continue;
    const area = tableArea.get(order.tableId) ?? 'Unassigned';
    const bucket = areas.get(area) ?? { orders: 0, revenue: 0 };
    bucket.orders += 1;
    bucket.revenue += calculateOrderTotals(order).total;
    areas.set(area, bucket);
  }
  return [...areas.entries()]
    .map(([area, bucket]) => ({ area, ...bucket }))
    .sort((a, b) => b.revenue - a.revenue);
}

/** Daily waste cost over the trailing days — the loss trend line. */
export function wasteCostTrend(
  movements: {
    type: string;
    quantity: number;
    unitCost?: number;
    createdAt: string;
    ingredientId: string;
  }[],
  ingredients: { id: string; unitCost?: number; costPerUnit?: number }[],
  days: number,
  now: Date
): { date: string; cost: number; count: number }[] {
  const buckets: { date: string; cost: number; count: number }[] = [];
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setTime(start.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  for (let day = 0; day < days; day += 1) {
    const date = new Date(start.getTime() + day * 24 * 60 * 60 * 1000);
    buckets.push({
      date: date.toISOString().slice(0, 10),
      cost: 0,
      count: 0,
    });
  }
  const bucketIndex = new Map(buckets.map((bucket, index) => [bucket.date, index]));
  for (const movement of movements) {
    if (movement.type !== 'waste') continue;
    const key = movement.createdAt.slice(0, 10);
    const index = bucketIndex.get(key);
    if (index === undefined) continue;
    const ingredient = ingredients.find((item) => item.id === movement.ingredientId);
    const unitCost = movement.unitCost ?? ingredient?.unitCost ?? ingredient?.costPerUnit ?? 0;
    buckets[index].cost += Math.round(movement.quantity * unitCost);
    buckets[index].count += 1;
  }
  return buckets;
}

export interface CashVarianceRow {
  shiftId: string;
  openedAt: string;
  variance: number;
  expectedCash: number;
}

export function cashVarianceHistory(
  shifts: Shift[],
  cashEvents: CashEvent[],
  orders: Order[]
): CashVarianceRow[] {
  const closed = shifts
    .filter(
      (shift) => shift.closedAt && typeof shift.closingCash === 'number'
    )
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
    .slice(0, 10);
  return closed.map((shift) => {
    const metrics = shiftMetrics(orders, shift, cashEvents);
    return {
      shiftId: shift.id,
      openedAt: shift.openedAt,
      variance: (shift.closingCash ?? 0) - metrics.expectedCash,
      expectedCash: metrics.expectedCash,
    };
  });
}

export interface IngredientPriceTrendRow {
  ingredientId: string;
  ingredientName: string;
  unit: string;
  latestCost: number;
  priorAverage: number;
  changePercent: number;
  purchases: number;
}

export function ingredientPriceTrends(
  movements: {
    ingredientId: string;
    type: string;
    quantity: number;
    unitCost?: number;
    createdAt: string;
  }[],
  ingredients: { id: string; name: string; unit: string }[]
): IngredientPriceTrendRow[] {
  const rows: IngredientPriceTrendRow[] = [];
  for (const ingredient of ingredients) {
    const purchases = movements
      .filter(
        (movement) =>
          movement.ingredientId === ingredient.id &&
          movement.type === 'purchase' &&
          movement.unitCost &&
          movement.quantity > 0
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (purchases.length < 2) continue;
    const latest = purchases[0];
    const prior = purchases.slice(1);
    const priorAverage = Math.round(
      prior.reduce((sum, movement) => sum + (movement.unitCost ?? 0), 0) /
        prior.length
    );
    if (priorAverage <= 0) continue;
    const latestCost = latest.unitCost ?? 0;
    rows.push({
      ingredientId: ingredient.id,
      ingredientName: ingredient.name,
      unit: ingredient.unit,
      latestCost,
      priorAverage,
      changePercent: Math.round(
        ((latestCost - priorAverage) / priorAverage) * 100
      ),
      purchases: purchases.length,
    });
  }
  return rows.sort(
    (a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)
  );
}

export function loyaltyLiability(
  customers: { tier: string; points: number }[],
  orders: Order[]
): {
  outstandingPoints: number;
  liabilityValue: number;
  perTier: { tier: string; points: number; members: number }[];
  redeemedCount: number;
  redeemedValue: number;
} {
  const tiers = new Map<string, { points: number; members: number }>();
  let outstanding = 0;
  for (const customer of customers) {
    outstanding += customer.points;
    const row = tiers.get(customer.tier) ?? { points: 0, members: 0 };
    row.points += customer.points;
    row.members += 1;
    tiers.set(customer.tier, row);
  }
  let redeemedCount = 0;
  let redeemedValue = 0;
  for (const order of orders) {
    for (const payment of order.payments ?? []) {
      if (payment.method === 'loyaltyPoints') {
        redeemedCount += 1;
        redeemedValue += payment.amount;
      }
    }
  }
  return {
    outstandingPoints: outstanding,
    liabilityValue: outstanding * 10_000,
    perTier: [...tiers.entries()]
      .map(([tier, row]) => ({ tier, points: row.points, members: row.members }))
      .sort((a, b) => b.points - a.points),
    redeemedCount,
    redeemedValue,
  };
}

export interface ItemPrepTimeRow {
  menuItemId: string;
  name: string;
  station: KitchenStation;
  averageMinutes: number;
  count: number;
}

export function prepTimeByItem(orders: Order[]): ItemPrepTimeRow[] {
  const buckets = new Map<
    string,
    { name: string; station: KitchenStation; total: number; count: number }
  >();
  for (const order of orders) {
    for (const line of order.lines) {
      if (!line.sentAt || !line.readyAt || line.status === 'cancelled') continue;
      const minutes =
        (new Date(line.readyAt).getTime() - new Date(line.sentAt).getTime()) /
        60_000;
      if (minutes < 0) continue;
      const bucket = buckets.get(line.menuItemId) ?? {
        name: line.name,
        station: line.station,
        total: 0,
        count: 0,
      };
      bucket.total += minutes;
      bucket.count += 1;
      buckets.set(line.menuItemId, bucket);
    }
  }
  return [...buckets.entries()]
    .map(([menuItemId, bucket]) => ({
      menuItemId,
      name: bucket.name,
      station: bucket.station,
      averageMinutes: Math.round((bucket.total / bucket.count) * 10) / 10,
      count: bucket.count,
    }))
    .sort((a, b) => b.averageMinutes - a.averageMinutes);
}

export interface InventoryValuationRow {
  ingredientId: string;
  name: string;
  unit: string;
  onHand: number;
  unitCost: number;
  value: number;
}

export function inventoryValuation(
  ingredients: Ingredient[],
  movements: {
    ingredientId: string;
    type: string;
    unitCost?: number;
    createdAt: string;
  }[]
): { rows: InventoryValuationRow[]; totalValue: number } {
  const rows = ingredients.map((ingredient) => {
    const latestPurchase = movements
      .filter(
        (movement) =>
          movement.ingredientId === ingredient.id &&
          movement.type === 'purchase' &&
          movement.unitCost
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const unitCost = latestPurchase?.unitCost ?? ingredient.unitCost ?? 0;
    return {
      ingredientId: ingredient.id,
      name: ingredient.name,
      unit: ingredient.unit,
      onHand: ingredient.onHand,
      unitCost,
      value: Math.round(ingredient.onHand * unitCost),
    };
  });
  rows.sort((a, b) => b.value - a.value);
  return {
    rows,
    totalValue: rows.reduce((sum, row) => sum + row.value, 0),
  };
}

export interface PromoUsageRow {
  promotionId: string;
  name: string;
  timesApplied: number;
  discountValue: number;
}

export function promoUsageReport(orders: Order[]): PromoUsageRow[] {
  const rows = new Map<string, PromoUsageRow>();
  for (const order of orders) {
    if (order.status !== 'completed') continue;
    for (const applied of order.appliedPromotions ?? []) {
      const row = rows.get(applied.id) ?? {
        promotionId: applied.id,
        name: applied.name,
        timesApplied: 0,
        discountValue: 0,
      };
      row.timesApplied += 1;
      row.discountValue += applied.amount;
      rows.set(applied.id, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.discountValue - a.discountValue);
}

export interface ScheduleAdherenceRow {
  staffName: string;
  plannedHours: number;
  actualHours: number;
  varianceHours: number;
}

export function scheduleAdherence(
  plans: {
    staffId: string;
    date: string;
    startTime: string;
    endTime: string;
  }[],
  timeClock: { staffId: string; clockInAt: string; clockOutAt?: string }[],
  staff: { id: string; name: string }[],
  now: Date
): ScheduleAdherenceRow[] {
  const since = new Date(now);
  since.setDate(since.getDate() - 14);
  const sinceKey = since.toISOString().slice(0, 10);
  const rows = new Map<string, { planned: number; actual: number }>();
  const hoursBetween = (start: string, end: string) => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    return Math.max(0, eh * 60 + em - (sh * 60 + sm)) / 60;
  };
  for (const plan of plans) {
    if (plan.date < sinceKey) continue;
    const row = rows.get(plan.staffId) ?? { planned: 0, actual: 0 };
    row.planned += hoursBetween(plan.startTime, plan.endTime);
    rows.set(plan.staffId, row);
  }
  for (const entry of timeClock) {
    if (!entry.clockOutAt) continue;
    const dateKey = entry.clockInAt.slice(0, 10);
    if (dateKey < sinceKey) continue;
    const hours =
      (new Date(entry.clockOutAt).getTime() -
        new Date(entry.clockInAt).getTime()) /
      3_600_000;
    if (hours <= 0) continue;
    const row = rows.get(entry.staffId) ?? { planned: 0, actual: 0 };
    row.actual += hours;
    rows.set(entry.staffId, row);
  }
  return [...rows.entries()]
    .map(([staffId, row]) => ({
      staffName: staff.find((member) => member.id === staffId)?.name ?? staffId,
      plannedHours: Math.round(row.planned * 10) / 10,
      actualHours: Math.round(row.actual * 10) / 10,
      varianceHours: Math.round((row.actual - row.planned) * 10) / 10,
    }))
    .sort((a, b) => Math.abs(b.varianceHours) - Math.abs(a.varianceHours));
}

export function reservationLeadTimes(
  reservations: {
    createdAt?: string;
    startsAt: string;
    status: string;
  }[]
): {
  averageLeadHours: number;
  sameDayPercent: number;
  counted: number;
} {
  let totalHours = 0;
  let counted = 0;
  let sameDay = 0;
  for (const reservation of reservations) {
    if (!reservation.createdAt) continue;
    if (reservation.status === 'cancelled') continue;
    const created = new Date(reservation.createdAt).getTime();
    const starts = new Date(reservation.startsAt).getTime();
    const hours = (starts - created) / 3_600_000;
    if (!Number.isFinite(hours) || hours < 0) continue;
    totalHours += hours;
    counted += 1;
    if (reservation.createdAt.slice(0, 10) === reservation.startsAt.slice(0, 10)) {
      sameDay += 1;
    }
  }
  return {
    averageLeadHours: counted ? Math.round((totalHours / counted) * 10) / 10 : 0,
    sameDayPercent: counted ? Math.round((sameDay / counted) * 100) : 0,
    counted,
  };
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface WeekdaySalesRow {
  weekday: number;
  label: string;
  averageSales: number;
  averageOrders: number;
  weeks: number;
}

export function salesByWeekday(orders: Order[], now: Date): WeekdaySalesRow[] {
  const since = new Date(now);
  since.setDate(since.getDate() - 56);
  since.setHours(0, 0, 0, 0);
  const buckets = new Map<number, Map<string, { sales: number; orders: number }>>();
  for (const order of orders) {
    if (order.status !== 'completed' || !order.closedAt) continue;
    const closed = new Date(order.closedAt);
    if (closed < since) continue;
    const weekday = closed.getDay();
    const dayKey = order.closedAt.slice(0, 10);
    const perDay = buckets.get(weekday) ?? new Map<string, { sales: number; orders: number }>();
    const day = perDay.get(dayKey) ?? { sales: 0, orders: 0 };
    day.sales += calculateOrderTotals(order).total;
    day.orders += 1;
    perDay.set(dayKey, day);
    buckets.set(weekday, perDay);
  }
  const rows: WeekdaySalesRow[] = [];
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const perDay = buckets.get(weekday);
    if (!perDay || perDay.size === 0) continue;
    const days = [...perDay.values()];
    rows.push({
      weekday,
      label: WEEKDAY_NAMES[weekday],
      averageSales: Math.round(
        days.reduce((sum, day) => sum + day.sales, 0) / days.length
      ),
      averageOrders: Math.round(
        (days.reduce((sum, day) => sum + day.orders, 0) / days.length) * 10
      ) / 10,
      weeks: days.length,
    });
  }
  return rows.sort((a, b) => b.averageSales - a.averageSales);
}

export function feedbackSummary(orders: Order[]): {
  averageRating: number;
  count: number;
  distribution: { rating: number; count: number }[];
} {
  const rated = orders.filter(
    (order) => typeof order.rating === 'number' && order.rating >= 1
  );
  if (rated.length === 0) {
    return { averageRating: 0, count: 0, distribution: [] };
  }
  const distribution = [1, 2, 3, 4, 5].map((rating) => ({
    rating,
    count: rated.filter((order) => order.rating === rating).length,
  }));
  return {
    averageRating:
      Math.round(
        (rated.reduce((sum, order) => sum + (order.rating ?? 0), 0) /
          rated.length) *
          10
      ) / 10,
    count: rated.length,
    distribution,
  };
}

export function repeatRevenueReport(orders: Order[]): {
  firstTime: { revenue: number; orders: number };
  repeat: { revenue: number; orders: number };
  unattributed: { revenue: number; orders: number };
  repeatShare: number;
} {
  const completed = orders
    .filter((order) => order.status === 'completed' && order.closedAt)
    .slice()
    .sort((a, b) => (a.closedAt ?? '').localeCompare(b.closedAt ?? ''));
  const seen = new Set<string>();
  const bucket = { revenue: 0, orders: 0 };
  const firstTime = { ...bucket };
  const repeat = { ...bucket };
  const unattributed = { ...bucket };
  for (const order of completed) {
    const revenue = calculateOrderTotals(order).total;
    if (!order.customerId) {
      unattributed.revenue += revenue;
      unattributed.orders += 1;
      continue;
    }
    if (seen.has(order.customerId)) {
      repeat.revenue += revenue;
      repeat.orders += 1;
    } else {
      firstTime.revenue += revenue;
      firstTime.orders += 1;
      seen.add(order.customerId);
    }
  }
  const attributed = firstTime.revenue + repeat.revenue;
  return {
    firstTime,
    repeat,
    unattributed,
    repeatShare: attributed ? Math.round((repeat.revenue / attributed) * 100) : 0,
  };
}
