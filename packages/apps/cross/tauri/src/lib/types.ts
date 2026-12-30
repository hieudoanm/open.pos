export type KitchenStation = 'hotKitchen' | 'coldKitchen' | 'bar' | 'pass';

export type OrderChannel =
  'dineIn' | 'takeaway' | 'delivery' | 'webOrder' | 'foodHub';

export type OrderStatus =
  | 'open'
  | 'sent'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled';

export type LineStatus =
  'queued' | 'sent' | 'preparing' | 'ready' | 'served' | 'cancelled';

export type PaymentMethod =
  | 'cash'
  | 'card'
  | 'bankTransfer'
  | 'eWallet'
  | 'loyaltyPoints'
  | 'onAccount'
  | 'giftCard';

export type TableStatus =
  'available' | 'seated' | 'ordering' | 'billed' | 'cleaning';

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
}

export interface ModifierOption {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  options: ModifierOption[];
}

export interface RecipeLine {
  ingredientId: string;
  quantity: number;
}

export interface MenuItem {
  soldOut?: boolean;
  targetPrepMinutes?: number;
  channelPrices?: Partial<Record<OrderChannel, number>>;
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  station: KitchenStation;
  price: number;
  vatRate: number;
  active: boolean;
  modifierGroupIds: string[];
  recipe: RecipeLine[];
  availableFrom?: string;
  availableTo?: string;
  /** Weekdays (0 = Sunday … 6 = Saturday) the item is sold; empty means every day. */
  availableDays?: number[];
  allergens?: string[];
}

export interface Ingredient {
  id: string;
  sku: string;
  name: string;
  unit: string;
  onHand: number;
  reorderPoint: number;
  unitCost: number;
  expiryDate?: string;
  supplierId?: string;
}

export interface SelectedModifier {
  id: string;
  name: string;
  priceDelta: number;
}

export interface OrderLine {
  id: string;
  menuItemId: string;
  sku?: string;
  categoryId?: string;
  name: string;
  station: KitchenStation;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  modifiers: SelectedModifier[];
  note: string;
  status: LineStatus;
  sentAt?: string;
  readyAt?: string;
  held?: boolean;
  course?: number;
  discountAmount?: number;
  cancelReason?: string;
}

export interface Payment {
  id: string;
  method: PaymentMethod;
  amount: number;
  tipAmount?: number;
  tenderedAt: string;
  points?: number;
  giftCardId?: string;
}

export interface Tip {
  id: string;
  amount: number;
  method: PaymentMethod;
  tenderedAt: string;
}

export interface Order {
  id: string;
  number: string;
  channel: OrderChannel;
  tableId?: string;
  customerId?: string;
  status: OrderStatus;
  lines: OrderLine[];
  discountAmount: number;
  serviceChargeRate: number;
  rush?: boolean;
  staffMeal?: boolean;
  guestCount?: number;
  note?: string;
  deliveryZoneId?: string;
  deliveryFee?: number;
  packagingFee?: number;
  rating?: number;
  feedbackNote?: string;
  deliveryAddress?: string;
  deliveryPhone?: string;
  driverName?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  serviceChargeByChannel?: ServiceChargeByChannel;
  payments: Payment[];
  tips?: Tip[];
  refunds?: Refund[];
  appliedPromotions?: AppliedPromotion[];
  staffId?: string;
  cancelReason?: string;
  openedAt: string;
  closedAt?: string;
  source?: string;
}

export interface DiningTable {
  id: string;
  label: string;
  area: string;
  capacity: number;
  status: TableStatus;
  activeOrderId?: string;
  posX?: number;
  posY?: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  tier: 'new' | 'regular' | 'vip';
  points: number;
  visits: number;
  totalSpend: number;
  favoriteItemIds: string[];
  note: string;
  creditLimit?: number;
}

export interface Shift {
  id: string;
  label: string;
  cashier: string;
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  closingCash?: number;
  cashCounts?: { denomination: number; count: number }[];
  handoverNote?: string;
  status: 'open' | 'closed';
}

export interface Reservation {
  id: string;
  customerName: string;
  phone: string;
  partySize: number;
  startsAt: string;
  tableId?: string;
  status: 'booked' | 'seated' | 'completed' | 'cancelled' | 'noShow';
  note: string;
  createdAt?: string;
  depositAmount?: number;
  depositMethod?: PaymentMethod;
}

export type StockMovementType =
  'purchase' | 'usage' | 'adjustment' | 'waste' | 'transferIn' | 'transferOut';

export interface StockMovement {
  id: string;
  ingredientId: string;
  type: StockMovementType;
  quantity: number;
  unitCost?: number;
  reference: string;
  note: string;
  createdAt: string;
  reason?: string;
}

export interface OnlineInboxLine {
  sku: string;
  quantity: number;
  note?: string;
}

export interface OnlineInboxOrder {
  id: string;
  channel: 'delivery' | 'webOrder' | 'foodHub';
  source: string;
  customerName: string;
  note: string;
  lines: OnlineInboxLine[];
  status: 'pending' | 'accepted' | 'rejected';
  receivedAt: string;
  rejectionReason?: string;
}

export type ServiceChargeByChannel = Partial<Record<OrderChannel, number>>;

export type StaffRole = 'manager' | 'cashier' | 'server' | 'kitchen';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  pin: string;
  active: boolean;
}

export interface TimeClockEntry {
  id: string;
  staffId: string;
  clockInAt: string;
  clockOutAt?: string;
}

export interface ProductionRecipe {
  id: string;
  name: string;
  outputIngredientId: string;
  outputQuantity: number;
  inputs: { ingredientId: string; quantity: number }[];
}

export interface PriceChange {
  id: string;
  menuItemId: string;
  itemName: string;
  oldPrice: number;
  newPrice: number;
  changedAt: string;
  staffId?: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
}

export interface RestaurantProfile {
  name: string;
  address: string;
  phone: string;
  currency: 'VND';
  serviceChargeRate: number;
  serviceChargeByChannel?: ServiceChargeByChannel;
  defaultVatRate: number;
  receiptFooter?: string;
  blindClose?: boolean;
  deliveryZones?: DeliveryZone[];
  discountApprovalThreshold?: number;
}

export interface GiftCard {
  id: string;
  code: string;
  initialBalance: number;
  balance: number;
  issuedAt: string;
  note?: string;
}

export interface TabSettlement {
  id: string;
  customerId: string;
  amount: number;
  method: PaymentMethod;
  settledAt: string;
  note?: string;
}

export interface ShiftPlan {
  id: string;
  staffId: string;
  date: string;
  startTime: string;
  endTime: string;
  note?: string;
}

export interface WorkspaceData {
  schemaVersion: 1;
  restaurant: RestaurantProfile;
  categories: Category[];
  modifierGroups: ModifierGroup[];
  menuItems: MenuItem[];
  ingredients: Ingredient[];
  tables: DiningTable[];
  customers: Customer[];
  orders: Order[];
  shifts: Shift[];
  reservations: Reservation[];
  stockMovements: StockMovement[];
  onlineInbox?: OnlineInboxOrder[];
  promotions?: Promotion[];
  staff?: StaffMember[];
  timeClock?: TimeClockEntry[];
  suppliers?: Supplier[];
  purchaseOrders?: PurchaseOrder[];
  cashEvents?: CashEvent[];
  tabSettlements?: TabSettlement[];
  giftCards?: GiftCard[];
  shiftPlans?: ShiftPlan[];
  priceHistory?: PriceChange[];
  productionRecipes?: ProductionRecipe[];
  waitlist?: WaitlistEntry[];
}

export interface Promotion {
  id: string;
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
  active: boolean;
  availableFrom?: string;
  availableTo?: string;
  targetSku?: string;
  buyQuantity?: number;
  getQuantity?: number;
  bundleSkus?: string[];
  targetCategoryId?: string;
}

export interface WaitlistEntry {
  id: string;
  customerName: string;
  phone: string;
  partySize: number;
  note: string;
  quotedMinutes?: number;
  status: 'waiting' | 'seated' | 'cancelled';
  addedAt: string;
  seatedAt?: string;
  tableId?: string;
}

export interface CashEvent {
  id: string;
  shiftId: string;
  type: 'payIn' | 'payOut' | 'noSale';
  amount: number;
  note: string;
  createdAt: string;
}

export interface RefundLine {
  lineId: string;
  quantity: number;
  amount: number;
}

export interface Refund {
  id: string;
  lines: RefundLine[];
  method: PaymentMethod;
  amount: number;
  note: string;
  createdAt: string;
  reason?: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  note: string;
  active: boolean;
}

export type PurchaseOrderStatus =
  'draft' | 'ordered' | 'partiallyReceived' | 'received' | 'cancelled';

export interface PurchaseOrderLine {
  ingredientId: string;
  quantity: number;
  unitCost: number;
  receivedQuantity: number;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  supplierId: string;
  status: PurchaseOrderStatus;
  lines: PurchaseOrderLine[];
  note: string;
  createdAt: string;
  orderedAt?: string;
  receivedAt?: string;
}

export interface AppliedPromotion {
  id: string;
  name: string;
  amount: number;
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  serviceCharge: number;
  vat: number;
  promotionDiscount: number;
  appliedPromotions: AppliedPromotion[];
  total: number;
  paid: number;
  balance: number;
}

export interface StockShortage {
  ingredientId: string;
  required: number;
  available: number;
}
