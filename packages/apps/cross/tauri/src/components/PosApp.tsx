'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import {
  PiArrowCounterClockwise,
  PiBell,
  PiCalendarCheck,
  PiCaretLeft,
  PiChartLineUp,
  PiCheck,
  PiCoffee,
  PiCookingPot,
  PiDownloadSimple,
  PiGauge,
  PiGlobe,
  PiUserCircle,
  PiLockKey,
  PiMinus,
  PiMoon,
  PiPackage,
  PiPlus,
  PiReceipt,
  PiStorefront,
  PiSun,
  PiTable,
  PiTrash,
  PiUploadSimple,
  PiUsers,
  PiWarningCircle,
  PiBookOpenText,
  PiPrinter,
  PiTruck,
  PiMonitor,
} from 'react-icons/pi';

import {
  buildLossReport,
  expiryState,
  expiryValueReport,
  customerSegments,
  itemVelocity,
  orderTimeline,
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
  coverAnalytics,
  customerTabBalance,
  tabExposureReport,
  kitchenAllDayCounts,
  REFUND_REASONS,
  refundReasonLabel,
  refundsByReason,
  seatingMinutes,
  voidsByReason,
  waitlistQuoteAccuracy,
  supplierPriceComparison,
  buildMenuSyncPayload,
  staffMealReport,
  revenueByArea,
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
  seatingSeverity,
  ingredientCostTrends,
  shiftVarianceTrend,
  deliveryPerformance,
  staffHours,
  marketBasket,
  salesByHour,
  wasteByReason,
  menuEngineering,
  prepTargetPerformance,
  staffPerformance,
  tableTurnReport,
  itemsReportCsv,
  movementsReportCsv,
  ordersReportCsv,
  applicablePromotions,
  buildAccountingExport,
  isItemAvailableAt,
  calculateLineAmount,
  calculateOrderTotals,
  changeDue,
  formatVnd,
  kitchenAgeClass,
  lineAgeMinutes,
  kitchenLoadByStation,
  lowStockIngredients,
  nextLineStatus,
  openKitchenLines,
  paymentLabel,
  paymentTotals,
  dailySalesTrend,
  kitchenTicketLines,
  marginReport,
  prepTimeByStation,
  purchaseOrderOutstanding,
  refundAmountForLines,
  refundableQuantity,
  purchaseOrderValue,
  salesByCategory,
  salesByChannel,
  shiftMetrics,
  stationLabel,
  topMenuItems,
} from '@/lib/pos';
import { usePos } from '@/lib/usePos';
import CustomerDisplay from '@/components/CustomerDisplay';
import {
  decryptWorkspaceJson,
  encryptWorkspaceJson,
  isEncryptedWorkspace,
} from '@/lib/crypto';
import type {
  KitchenStation,
  StaffRole,
  LineStatus,
  MenuItem,
  ModifierGroup,
  Order,
  OrderChannel,
  PaymentMethod,
  Promotion,
  PurchaseOrder,
  TableStatus,
  WorkspaceData,
} from '@/lib/types';

type ModuleId =
  | 'dashboard'
  | 'pos'
  | 'menu'
  | 'tables'
  | 'kitchen'
  | 'inventory'
  | 'purchasing'
  | 'customers'
  | 'reservations'
  | 'orders'
  | 'reports'
  | 'settings';

const MODULES: Array<{ id: ModuleId; label: string; icon: typeof PiGauge }> = [
  { id: 'dashboard', label: 'Overview', icon: PiGauge },
  { id: 'pos', label: 'Register', icon: PiStorefront },
  { id: 'menu', label: 'Menu', icon: PiBookOpenText },
  { id: 'tables', label: 'Tables', icon: PiTable },
  { id: 'kitchen', label: 'Kitchen display', icon: PiCookingPot },
  { id: 'inventory', label: 'Inventory', icon: PiPackage },
  { id: 'purchasing', label: 'Purchasing', icon: PiTruck },
  { id: 'customers', label: 'Customers', icon: PiUsers },
  { id: 'reservations', label: 'Reservations', icon: PiCalendarCheck },
  { id: 'orders', label: 'Online orders', icon: PiGlobe },
  { id: 'reports', label: 'Reports', icon: PiChartLineUp },
  { id: 'settings', label: 'Settings', icon: PiArrowCounterClockwise },
];

const CASH_DENOMINATIONS = [
  500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000,
];

const CHANNEL_LABELS: Record<OrderChannel, string> = {
  dineIn: 'Dine in',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
  webOrder: 'Web order',
  foodHub: 'Food hub',
};

const STATUS_LABELS: Record<Order['status'], string> = {
  open: 'Open',
  sent: 'Sent',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function cx(...classes: Array<string | false | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        'card border-base-300 bg-base-100 border shadow-sm',
        className
      )}>
      <div className="card-body p-5">{children}</div>
    </section>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Card>
      <p className="text-base-content/50 text-xs font-bold tracking-[0.18em] uppercase">
        {label}
      </p>
      <p className="mt-2 font-mono text-2xl font-black tracking-tight">
        {value}
      </p>
      <p className="text-base-content/50 mt-1 text-xs">{detail}</p>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="bg-base-100 flex h-dvh overflow-hidden">
      <div className="border-base-300 bg-base-200 hidden w-72 shrink-0 flex-col border-r lg:flex">
        <div className="border-base-300 flex h-16 items-center gap-3 border-b px-5">
          <div className="skeleton size-10 rounded-xl" />
          <div className="space-y-2">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-2 w-32" />
          </div>
        </div>
        <div className="flex-1 space-y-2 p-4">
          {Array.from({ length: 9 }).map((_, index) => (
            <div key={index} className="skeleton h-9 w-full rounded-xl" />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-base-300 flex h-16 items-center justify-between border-b px-6">
          <div className="space-y-2">
            <div className="skeleton h-3 w-40" />
            <div className="skeleton h-2 w-28" />
          </div>
          <div className="skeleton h-9 w-24 rounded-xl" />
        </div>
        <div className="flex-1 space-y-5 overflow-hidden p-6">
          <div className="space-y-2">
            <div className="skeleton h-6 w-56" />
            <div className="skeleton h-3 w-96 max-w-full" />
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="skeleton h-32 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <div className="skeleton h-72 rounded-2xl" />
            <div className="skeleton h-72 rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="border-base-300 grid place-items-center rounded-2xl border border-dashed p-10 text-center">
      <PiWarningCircle className="text-base-content/30 mb-3 size-8" />
      <h3 className="font-bold">{title}</h3>
      <p className="text-base-content/50 mt-1 max-w-md text-sm">{body}</p>
    </div>
  );
}

function ModuleHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{title}</h1>
        <p className="text-base-content/55 mt-1 max-w-2xl text-sm">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}

function orderBadgeClass(status: Order['status']): string {
  if (status === 'completed') return 'badge-success';
  if (status === 'cancelled') return 'badge-error';
  if (status === 'preparing' || status === 'sent') return 'badge-warning';
  if (status === 'ready' || status === 'served') return 'badge-info';
  return 'badge-neutral';
}

function lineBadgeClass(status: LineStatus): string {
  if (status === 'cancelled') return 'badge-error';
  if (status === 'served') return 'badge-success';
  if (status === 'ready') return 'badge-info';
  if (status === 'preparing' || status === 'sent') return 'badge-warning';
  return 'badge-neutral';
}

function tableBadgeClass(status: TableStatus): string {
  if (status === 'available') return 'badge-success';
  if (status === 'cleaning') return 'badge-warning';
  if (status === 'billed') return 'badge-info';
  return 'badge-neutral';
}

function activeOrders(data: WorkspaceData): Order[] {
  return data.orders.filter(
    (order) => order.status !== 'completed' && order.status !== 'cancelled'
  );
}

function defaultModifierIds(item: MenuItem, data: WorkspaceData): string[] {
  return data.modifierGroups
    .filter(
      (group) =>
        item.modifierGroupIds.includes(group.id) && group.minSelections > 0
    )
    .map((group) => group.options[0]?.id)
    .filter((id): id is string => Boolean(id));
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(value));
}

export default function PosApp() {
  const pos = usePos();
  const { data } = pos;
  const [displayMode, setDisplayMode] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setDisplayMode(
        new URLSearchParams(window.location.search).has('display')
      )
    );
    return () => cancelAnimationFrame(frame);
  }, []);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' &&
    document.documentElement.dataset.theme?.includes('dark')
      ? 'dark'
      : 'light'
  );
  const [notice, setNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [registerChannel, setRegisterChannel] =
    useState<OrderChannel>('dineIn');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [registerTableId, setRegisterTableId] = useState('table-a1');
  const [registerCustomerId, setRegisterCustomerId] =
    useState('customer-guest');
  const [registerCategoryId, setRegisterCategoryId] = useState(
    data.categories[0]?.id ?? ''
  );
  const [discountInput, setDiscountInput] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentGiftCardId, setPaymentGiftCardId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [customizingItemId, setCustomizingItemId] = useState<string | null>(
    null
  );
  const [customQuantity, setCustomQuantity] = useState('1');
  const [customModifierIds, setCustomModifierIds] = useState<string[]>([]);
  const [customNote, setCustomNote] = useState('');
  const [customHeld, setCustomHeld] = useState(false);
  const [customCourse, setCustomCourse] = useState('');
  const [ticketOrderId, setTicketOrderId] = useState<string | null>(null);
  const [splitMode, setSplitMode] = useState(false);
  const [splitLineIds, setSplitLineIds] = useState<string[]>([]);
  const [splitTargetId, setSplitTargetId] = useState('');
  const [floorDragId, setFloorDragId] = useState<string | null>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [menuName, setMenuName] = useState('');
  const [menuSku, setMenuSku] = useState('');
  const [menuCategoryId, setMenuCategoryId] = useState(
    data.categories[0]?.id ?? ''
  );
  const [menuStation, setMenuStation] = useState<KitchenStation>('bar');
  const [menuPrice, setMenuPrice] = useState('');
  const [menuVatPercent, setMenuVatPercent] = useState('8');
  const [menuModifierGroupIds, setMenuModifierGroupIds] = useState<string[]>(
    []
  );
  const [menuRecipeIngredientId, setMenuRecipeIngredientId] = useState('');
  const [menuRecipeQuantity, setMenuRecipeQuantity] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierNote, setSupplierNote] = useState('');
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poNote, setPoNote] = useState('');
  const [poLines, setPoLines] = useState<
    Array<{ ingredientId: string; quantity: string; unitCost: string }>
  >([{ ingredientId: '', quantity: '', unitCost: '' }]);
  const [expandedPoId, setExpandedPoId] = useState<string | null>(null);
  const [receiveQuantities, setReceiveQuantities] = useState<
    Record<string, string>
  >({});
  const [zReportShiftId, setZReportShiftId] = useState<string | null>(null);
  const [auditOrderId, setAuditOrderId] = useState<string | null>(null);
  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);
  const [digestOpen, setDigestOpen] = useState(false);
  const [refundTargetId, setRefundTargetId] = useState<string | null>(null);
  const [refundQuantities, setRefundQuantities] = useState<
    Record<string, string>
  >({});
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('cash');
  const [refundNote, setRefundNote] = useState('');
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [productionInputs, setProductionInputs] = useState<
    { ingredientId: string; quantity: string }[]
  >([{ ingredientId: '', quantity: '' }]);
  const [refundReason, setRefundReason] = useState('customerComplaint');
  const [cashType, setCashType] = useState<'payIn' | 'payOut' | 'noSale'>('payOut');
  const [cashAmount, setCashAmount] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [transferIngredientId, setTransferIngredientId] = useState('');
  const [transferDirection, setTransferDirection] = useState<'in' | 'out'>('out');
  const [transferQuantity, setTransferQuantity] = useState('');
  const [transferLocation, setTransferLocation] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [redeemPoints, setRedeemPoints] = useState('');
  const [tipAmount, setTipAmount] = useState('');
  const [tipMethod, setTipMethod] = useState<PaymentMethod>('cash');
  const [reservationDeposit, setReservationDeposit] = useState('');
  const [reservationDepositMethod, setReservationDepositMethod] =
    useState<PaymentMethod>('cash');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [promoName, setPromoName] = useState('');
  const [promoKind, setPromoKind] = useState<Promotion['kind']>('percent');
  const [promoCategoryId, setPromoCategoryId] = useState('');
  const [promoBundleSkus, setPromoBundleSkus] = useState<string[]>([]);
  const [promoValue, setPromoValue] = useState('');
  const [promoChannel, setPromoChannel] = useState<OrderChannel | ''>('');
  const [promoFrom, setPromoFrom] = useState('');
  const [promoTo, setPromoTo] = useState('');
  const [promoTargetSku, setPromoTargetSku] = useState('');
  const [promoBuyQty, setPromoBuyQty] = useState('2');
  const [promoGetQty, setPromoGetQty] = useState('1');
  const [modGroupName, setModGroupName] = useState('');
  const [modMin, setModMin] = useState('0');
  const [modMax, setModMax] = useState('1');
  const [modOptions, setModOptions] = useState<
    Array<{ name: string; price: string }>
  >([{ name: '', price: '0' }]);
  const [optionGroupId, setOptionGroupId] = useState('');
  const [optionName, setOptionName] = useState('');
  const [optionPrice, setOptionPrice] = useState('0');
  const [stationFilter, setStationFilter] = useState<KitchenStation | 'all'>(
    () =>
      (typeof window !== 'undefined' &&
        (window.localStorage.getItem('open-pos.kitchen-filter') as
          KitchenStation | 'all' | null)) ||
      'all'
  );
  const [kitchenSound, setKitchenSound] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.localStorage.getItem('open-pos.kitchen-sound') === 'on'
  );
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [transferOrderId, setTransferOrderId] = useState('');
  const [transferTableId, setTransferTableId] = useState('');
  const [inventoryIngredientId, setInventoryIngredientId] = useState(
    data.ingredients[0]?.id ?? ''
  );
  const [inventoryQuantity, setInventoryQuantity] = useState('');
  const [inventoryUnitCost, setInventoryUnitCost] = useState('');
  const [inventoryNote, setInventoryNote] = useState('');
  const [stocktakeOpen, setStocktakeOpen] = useState(false);
  const [stocktakeCounts, setStocktakeCounts] = useState<
    Record<string, string>
  >({});
  const [stocktakeNote, setStocktakeNote] = useState('');
  const [inventoryExpiry, setInventoryExpiry] = useState('');
  const [wasteIngredientId, setWasteIngredientId] = useState(
    data.ingredients[0]?.id ?? ''
  );
  const [wasteQuantity, setWasteQuantity] = useState('');
  const [wasteNote, setWasteNote] = useState('');
  const [wasteReason, setWasteReason] = useState('spoilage');
  const [countIngredientId, setCountIngredientId] = useState(
    data.ingredients[0]?.id ?? ''
  );
  const [countQuantity, setCountQuantity] = useState('');
  const [countNote, setCountNote] = useState('');
  const [tableLabel, setTableLabel] = useState('');
  const [waitName, setWaitName] = useState('');
  const [waitPhone, setWaitPhone] = useState('');
  const [waitParty, setWaitParty] = useState('');
  const [waitQuote, setWaitQuote] = useState('');
  const [waitSeatTargets, setWaitSeatTargets] = useState<Record<string, string>>({});
  const [tableArea, setTableArea] = useState('');
  const [tableCapacity, setTableCapacity] = useState('4');
  const [reservationCustomerName, setReservationCustomerName] = useState('');
  const [reservationPhone, setReservationPhone] = useState('');
  const [reservationPartySize, setReservationPartySize] = useState('2');
  const [reservationStartsAt, setReservationStartsAt] =
    useState('2026-12-29T18:30');
  const [reservationTableId, setReservationTableId] = useState('');
  const [reservationNote, setReservationNote] = useState('');
  const [onlinePayload, setOnlinePayload] = useState('');
  const [operatorId, setOperatorId] = useState<string>(() =>
    typeof window !== 'undefined'
      ? (window.localStorage.getItem('open-pos.operator') ?? '')
      : ''
  );
  const [operatorModalOpen, setOperatorModalOpen] = useState(false);
  const [operatorPickId, setOperatorPickId] = useState('');
  const [operatorPin, setOperatorPin] = useState('');
  const [voidTarget, setVoidTarget] = useState<{
    kind: 'order' | 'line';
    orderId: string;
    lineId?: string;
    label: string;
  } | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [menuSearch, setMenuSearch] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('server');
  const [staffPin, setStaffPin] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [pendingEncryptedImport, setPendingEncryptedImport] = useState<
    string | null
  >(null);
  const [decryptPassphrase, setDecryptPassphrase] = useState('');
  const [cashier, setCashier] = useState('');
  const [openingCash, setOpeningCash] = useState('500000');
  const [closingCash, setClosingCash] = useState('');
  const [handoverNote, setHandoverNote] = useState('');
  const [showDenomCount, setShowDenomCount] = useState(false);
  const [denomCounts, setDenomCounts] = useState<Record<number, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const openOrders = useMemo(() => activeOrders(data), [data]);
  const selectedOrder = useMemo(
    () =>
      data.orders.find(
        (order) => order.id === selectedOrderId && order.status !== 'cancelled'
      ) ?? openOrders[0],
    [data.orders, openOrders, selectedOrderId]
  );
  const currentShift = data.shifts.find((shift) => shift.status === 'open');
  const completedRevenue = data.orders
    .filter((order) => order.status === 'completed')
    .reduce((sum, order) => sum + calculateOrderTotals(order).total, 0);
  const kitchenLoad = kitchenLoadByStation(data.orders);
  const lowStock = lowStockIngredients(data.ingredients);
  const customizingItem = data.menuItems.find(
    (item) => item.id === customizingItemId
  );
  const operatorMember = data.staff?.find((member) => member.id === operatorId);
  const canManage = operatorMember?.role === 'manager';
  const requireManager = (action: () => void) => {
    if (canManage) {
      action();
    } else {
      setNotice({
        kind: 'error',
        text: 'Requires a manager — sign in with a manager PIN.',
      });
    }
  };

  const run = (action: () => void, success?: string) => {
    try {
      action();
      if (success) setNotice({ kind: 'success', text: success });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Operation failed.',
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'Escape') {
        if (receiptOrderId) setReceiptOrderId(null);
        else if (ticketOrderId) setTicketOrderId(null);
        else if (refundTargetId) setRefundTargetId(null);
        else if (customizingItemId) setCustomizingItemId(null);
        else if (operatorModalOpen) setOperatorModalOpen(false);
        else if (zReportShiftId) setZReportShiftId(null);
        else if (digestOpen) setDigestOpen(false);
        else if (auditOrderId) setAuditOrderId(null);
        return;
      }
      if (activeModule !== 'pos' || !selectedOrder) return;
      if (receiptOrderId || ticketOrderId || refundTargetId || customizingItemId || digestOpen)
        return;
      const key = event.key.toLowerCase();
      if (key === 's' && !event.metaKey && !event.ctrlKey) {
        if (
          selectedOrder.lines.some(
            (line) => line.status === 'queued' && !line.held
          )
        ) {
          event.preventDefault();
          run(() => pos.sendOrder(selectedOrder.id), 'Order sent to kitchen.');
        }
      } else if (key === 'f') {
        if (
          selectedOrder.lines.some(
            (line) => line.status === 'queued' && line.held
          )
        ) {
          event.preventDefault();
          run(
            () => pos.fireHeldLines(selectedOrder.id),
            'Held courses fired to the kitchen.'
          );
        }
      } else if (key === 't') {
        if (selectedOrder.lines.length > 0) {
          event.preventDefault();
          setTicketOrderId(selectedOrder.id);
        }
      } else if (key === 'x') {
        event.preventDefault();
        const balance = calculateOrderTotals(
          selectedOrder,
          applicablePromotions(data.promotions ?? [], selectedOrder.channel, now)
        ).balance;
        setPaymentAmount(String(Math.max(0, balance)));
      } else if (key === 'p') {
        const input = document.querySelector<HTMLInputElement>(
          'input[aria-label="Payment amount"]'
        );
        if (input) {
          event.preventDefault();
          input.focus();
          input.select();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const changeTheme = (next: 'light' | 'dark') => {
    setTheme(next);
    document.documentElement.dataset.theme = `open-pos-${next}`;
    window.localStorage.setItem('open-pos-theme', `open-pos-${next}`);
  };

  const exportFile = () => {
    const blob = new Blob([pos.exportWorkspace()], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `open-pos-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportAccounting = () => {
    const payload = buildAccountingExport(data, new Date().toISOString());
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `open-pos-accounting-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice({
      kind: 'success',
      text: `Accounting export downloaded (${payload.invoiceCount} invoices).`,
    });
  };

  const downloadCsv = (filename: string, csv: string) => {
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const playTicketAlert = () => {
    try {
      const AudioCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return;
      const context = new AudioCtor();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.18, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.6);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.6);
      oscillator.onended = () => void context.close();
    } catch {
      // audio unavailable — silent by design
    }
  };

const activeTicketCount = data.orders.reduce(
    (sum, order) =>
      order.status === 'open'
        ? sum +
          order.lines.filter(
            (line) => line.status === 'sent' || line.status === 'preparing'
          ).length
        : sum,
    0
  );
  const previousTicketCount = useRef(0);
  useEffect(() => {
    if (
      kitchenSound &&
      activeTicketCount > previousTicketCount.current &&
      previousTicketCount.current > 0
    ) {
      playTicketAlert();
    }
    previousTicketCount.current = activeTicketCount;
  }, [activeTicketCount, kitchenSound]);

  const changeStationFilter = (next: KitchenStation | 'all') => {
    setStationFilter(next);
    window.localStorage.setItem('open-pos.kitchen-filter', next);
  };

  const importFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((json) => {
      if (isEncryptedWorkspace(json)) {
        setDecryptPassphrase('');
        setPendingEncryptedImport(json);
      } else {
        run(() => pos.importWorkspace(json), 'Workspace imported.');
      }
      event.target.value = '';
    });
  };

  const exportEncrypted = () => {
    if (!backupPassphrase) {
      setNotice({
        kind: 'error',
        text: 'Enter a passphrase before exporting an encrypted backup.',
      });
      return;
    }
    void encryptWorkspaceJson(pos.exportWorkspace(), backupPassphrase)
      .then((payload) => {
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `open-pos-backup-encrypted-${new Date().toISOString().slice(0, 10)}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
        setBackupPassphrase('');
        setNotice({
          kind: 'success',
          text: 'Encrypted backup downloaded. Keep the passphrase safe.',
        });
      })
      .catch(() =>
        setNotice({ kind: 'error', text: 'Encryption failed.' })
      );
  };

  const toggleCustomModifier = (group: ModifierGroup, optionId: string) => {
    const groupOptionIds = group.options.map((option) => option.id);
    setCustomModifierIds((current) => {
      if (current.includes(optionId)) {
        return current.filter((id) => id !== optionId);
      }
      const withoutGroup = current.filter((id) => !groupOptionIds.includes(id));
      const selectedInGroup = current.length - withoutGroup.length;
      if (group.maxSelections === 1) return [...withoutGroup, optionId];
      if (selectedInGroup >= group.maxSelections) return current;
      return [...current, optionId];
    });
  };

  const openCustomizer = (item: MenuItem) => {
    setCustomizingItemId(item.id);
    setCustomQuantity('1');
    setCustomModifierIds(defaultModifierIds(item, data));
    setCustomNote('');
    setCustomHeld(false);
    setCustomCourse('');
  };

  const addCustomizedLine = () => {
    if (!selectedOrder || !customizingItem) return;
    run(() => {
      pos.addLine(
        selectedOrder.id,
        customizingItem.id,
        Number(customQuantity) || 1,
        customModifierIds,
        customNote,
        customHeld,
        customCourse ? Number(customCourse) : undefined
      );
      setCustomizingItemId(null);
    }, `${customizingItem.name} added.`);
  };

  function renderDashboardScreen() {
    const shift = currentShift ? shiftMetrics(data.orders, currentShift, data.cashEvents ?? []) : null;
    return (
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Completed revenue"
            value={formatVnd(completedRevenue)}
            detail="All completed local orders"
          />
          <MetricCard
            label="Active orders"
            value={String(openOrders.length)}
            detail="Across dine-in and online channels"
          />
          <MetricCard
            label="Kitchen queue"
            value={String(
              kitchenLoad.hotKitchen + kitchenLoad.coldKitchen + kitchenLoad.bar
            )}
            detail={`${kitchenLoad.bar} bar · ${kitchenLoad.hotKitchen} hot · ${kitchenLoad.coldKitchen} cold`}
          />
          <MetricCard
            label="Low stock"
            value={String(lowStock.length)}
            detail="Ingredients at or below reorder point"
          />
        </div>
        {(() => {
          const digest = dayDigest(data.orders, now);
          return (
            <Card>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div>
                  <h2 className="text-lg font-black">Today</h2>
                  <p className="text-base-content/50 text-xs">
                    versus yesterday
                  </p>
                </div>
                <div>
                  <p className="text-base-content/50 text-xs">Net sales</p>
                  <p className="font-mono text-lg font-black">
                    {formatVnd(digest.netSales)}
                  </p>
                </div>
                <div>
                  <p className="text-base-content/50 text-xs">Orders</p>
                  <p className="font-mono text-lg font-black">
                    {digest.orderCount}
                  </p>
                </div>
                <div>
                  <p className="text-base-content/50 text-xs">Average ticket</p>
                  <p className="font-mono text-lg font-black">
                    {formatVnd(Math.round(digest.averageTicket))}
                  </p>
                </div>
                <div>
                  <p className="text-base-content/50 text-xs">Items sold</p>
                  <p className="font-mono text-lg font-black">
                    {digest.itemsSold}
                  </p>
                </div>
                <div>
                  <p className="text-base-content/50 text-xs">Tips</p>
                  <p className="font-mono text-lg font-black">
                    {formatVnd(digest.tips)}
                  </p>
                </div>
                {digest.salesDeltaPercent !== null ? (
                  <span
                    className={cx(
                      'badge ml-auto',
                      digest.salesDeltaPercent >= 0
                        ? 'badge-success'
                        : 'badge-error'
                    )}>
                    {digest.salesDeltaPercent >= 0 ? '+' : ''}
                    {digest.salesDeltaPercent.toFixed(0)}% vs yesterday
                  </span>
                ) : null}
              </div>
            </Card>
          );
        })()}
        <div className="grid gap-5 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black">Live service board</h2>
                <p className="text-base-content/55 text-sm">
                  Orders currently moving through tables, counter and kitchen.
                </p>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setActiveModule('pos')}>
                <PiPlus /> New sale
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="table-sm table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Channel</th>
                    <th>Table</th>
                    <th>Status</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {openOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="hover"
                      onClick={() => {
                        setSelectedOrderId(order.id);
                        setActiveModule('pos');
                      }}>
                      <td className="font-mono font-bold">{order.number}</td>
                      <td>{CHANNEL_LABELS[order.channel]}</td>
                      <td>
                        {data.tables.find((table) => table.id === order.tableId)
                          ?.label ?? '—'}
                      </td>
                      <td>
                        <span
                          className={cx(
                            'badge badge-sm',
                            orderBadgeClass(order.status)
                          )}>
                          {STATUS_LABELS[order.status]}
                        </span>
                      </td>
                      <td className="text-right font-mono">
                        {formatVnd(calculateOrderTotals(order).total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {openOrders.length === 0 ? (
                <EmptyState
                  title="No active orders"
                  body="Start a dine-in, takeaway or online order from the register."
                />
              ) : null}
            </div>
          </Card>
          <div className="space-y-5">
            <Card>
              <h2 className="text-lg font-black">Open shift</h2>
              {currentShift && shift ? (
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-base-content/50">Cashier</dt>
                    <dd>{currentShift.cashier}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-base-content/50">Orders</dt>
                    <dd>{shift.orderCount}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-base-content/50">Net sales</dt>
                    <dd className="font-mono">{formatVnd(shift.netSales)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-base-content/50">Expected cash</dt>
                    <dd className="font-mono">
                      {data.restaurant.blindClose
                        ? '••••••'
                        : formatVnd(shift.expectedCash)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-base-content/55 mt-2 text-sm">
                  No shift is open. Open one from Reports before service.
                </p>
              )}
            </Card>
            <Card>
              <h2 className="text-lg font-black">Stock alerts</h2>
              <div className="mt-3 space-y-2">
                {lowStock.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-sm">
                    <span>{item.name}</span>
                    <span className="badge badge-warning badge-sm">
                      {item.onHand} {item.unit}
                    </span>
                  </div>
                ))}
                {lowStock.length === 0 ? (
                  <p className="text-base-content/55 text-sm">
                    No ingredient is below its reorder point.
                  </p>
                ) : null}
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  function renderRegisterScreen() {
    const totals = selectedOrder
      ? calculateOrderTotals(
          selectedOrder,
          applicablePromotions(
            data.promotions ?? [],
            selectedOrder.channel,
            now
          )
        )
      : null;
    const livePromotions = totals?.appliedPromotions ?? [];
    const query = menuSearch.trim().toLowerCase();
    const visibleItems = data.menuItems.filter((item) => {
      if (!isItemAvailableAt(item, now)) return false;
      if (query) {
        return (
          item.name.toLowerCase().includes(query) ||
          item.sku.toLowerCase().includes(query)
        );
      }
      return item.categoryId === registerCategoryId;
    });

    const createOrder = (event: FormEvent) => {
      event.preventDefault();
      run(() => {
        const id = pos.createOrder({
          channel: registerChannel,
          deliveryAddress: deliveryAddress || undefined,
          deliveryPhone: deliveryPhone || undefined,
          tableId: registerChannel === 'dineIn' ? registerTableId : undefined,
          customerId: registerCustomerId,
          staffId: operatorId || undefined,
        });
        setSelectedOrderId(id);
      }, 'Order created.');
    };

    return (
      <div className="grid gap-5 xl:grid-cols-[1fr_430px]">
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-black">Start order</h2>
            <form
              className="mt-4 grid gap-3 md:grid-cols-4"
              onSubmit={createOrder}>
              <label className="form-control">
                <span className="label-text mb-1 text-xs font-bold">
                  Channel
                </span>
                <select
                  className="select select-bordered select-sm"
                  value={registerChannel}
                  onChange={(event) =>
                    setRegisterChannel(event.target.value as OrderChannel)
                  }>
                  {Object.entries(CHANNEL_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-control">
                <span className="label-text mb-1 text-xs font-bold">Table</span>
                <select
                  className="select select-bordered select-sm"
                  value={registerTableId}
                  disabled={registerChannel !== 'dineIn'}
                  onChange={(event) => setRegisterTableId(event.target.value)}>
                  {data.tables
                    .filter((table) => !table.activeOrderId)
                    .map((table) => (
                      <option key={table.id} value={table.id}>
                        {table.label} · {table.area}
                      </option>
                    ))}
                </select>
              </label>
              <label className="form-control">
                <span className="label-text mb-1 text-xs font-bold">
                  Customer
                </span>
                <select
                  className="select select-bordered select-sm"
                  value={registerCustomerId}
                  onChange={(event) =>
                    setRegisterCustomerId(event.target.value)
                  }>
                  {data.customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
              </label>
              {registerChannel === 'delivery' ? (
                <>
                  <input
                    className="input input-bordered input-sm self-end"
                    placeholder="Delivery address"
                    aria-label="Delivery address"
                    value={deliveryAddress}
                    onChange={(event) =>
                      setDeliveryAddress(event.target.value)
                    }
                  />
                  <input
                    className="input input-bordered input-sm self-end"
                    placeholder="Phone (optional)"
                    aria-label="Delivery phone"
                    value={deliveryPhone}
                    onChange={(event) => setDeliveryPhone(event.target.value)}
                  />
                </>
              ) : null}
              <button className="btn btn-primary btn-sm self-end" type="submit">
                <PiPlus /> Create
              </button>
            </form>
          </Card>
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              {data.categories.map((category) => (
                <button
                  key={category.id}
                  className={cx(
                    'btn btn-sm',
                    registerCategoryId === category.id && !menuSearch
                      ? 'btn-neutral'
                      : 'btn-ghost'
                  )}
                  onClick={() => {
                    setRegisterCategoryId(category.id);
                    setMenuSearch('');
                  }}>
                  {category.name}
                </button>
              ))}
              <input
                className="input input-bordered input-sm ml-auto w-44"
                type="search"
                placeholder="Search name or SKU"
                aria-label="Search menu items"
                value={menuSearch}
                onChange={(event) => setMenuSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  const query = menuSearch.trim().toLowerCase();
                  if (!query || !selectedOrder) return;
                  const matches = visibleItems.filter(
                    (item) => item.sku.toLowerCase() === query
                  );
                  if (matches.length === 1) {
                    openCustomizer(matches[0]);
                    setMenuSearch('');
                  }
                }}
              />
            </div>
            {(() => {
              const customer = data.customers.find(
                (candidate) => candidate.id === selectedOrder?.customerId
              );
              if (!customer) return null;
              const favorites = customer.favoriteItemIds
                .map((id) => data.menuItems.find((item) => item.id === id))
                .filter((item) => item && item.active);
              if (favorites.length === 0) return null;
              return (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-base-content/50 text-xs font-bold">
                    {customer.name} favorites:
                  </span>
                  {favorites.map((item) => (
                    <button
                      key={item!.id}
                      className="btn btn-outline btn-xs"
                      disabled={!selectedOrder}
                      onClick={() => openCustomizer(item!)}>
                      + {item!.name}
                    </button>
                  ))}
                </div>
              );
            })()}
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleItems.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState
                    title="Nothing sellable here right now"
                    body="This category has no active items inside their availability windows. Check the menu module to activate items or adjust service hours."
                  />
                </div>
              ) : null}
              {visibleItems.map((item) => (
                <button
                  key={item.id}
                  className="border-base-300 bg-base-100 hover:border-neutral rounded-2xl border p-4 text-left transition hover:shadow-md"
                  disabled={!selectedOrder}
                  onClick={() => openCustomizer(item)}>
                  <span className="bg-base-200 mb-3 grid size-10 place-items-center rounded-xl">
                    {item.station === 'bar' ? <PiCoffee /> : <PiCookingPot />}
                  </span>
                  <span className="block font-bold">{item.name}</span>
                  <span className="text-base-content/50 mt-1 block text-xs">
                    {stationLabel(item.station)} · {item.sku}
                  </span>
                  <span className="mt-3 block font-mono font-black">
                    {formatVnd(item.price)}
                  </span>
                </button>
              ))}
            </div>
          </Card>
        </div>
        <Card className="h-fit xl:sticky xl:top-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">Current check</h2>
              <p className="text-base-content/50 text-sm">
                {selectedOrder
                  ? `${selectedOrder.number} · ${CHANNEL_LABELS[selectedOrder.channel]}${
                      data.staff?.find(
                        (member) => member.id === selectedOrder.staffId
                      )
                        ? ` · ${
                            data.staff.find(
                              (member) => member.id === selectedOrder.staffId
                            )!.name
                          }`
                        : ''
                    }`
                  : 'No active order selected'}
              </p>
              {selectedOrder?.source ? (
                <p className="text-base-content/45 mt-0.5 text-xs italic">
                  {selectedOrder.source}
                </p>
              ) : null}
              {selectedOrder ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1 text-xs">
                    <span className="text-base-content/50 font-bold">Guests</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      className="input input-bordered input-xs w-14 font-mono"
                      aria-label="Guest count"
                      key={`guests-${selectedOrder.id}-${selectedOrder.guestCount ?? ''}`}
                      defaultValue={selectedOrder.guestCount ?? ''}
                      placeholder="—"
                      onBlur={(event) => {
                        const raw = event.target.value.trim();
                        const count = raw === '' ? null : Number(raw);
                        if ((count ?? undefined) === selectedOrder.guestCount) return;
                        run(
                          () =>
                            pos.updateOrderDetails(selectedOrder.id, {
                              guestCount: count,
                            }),
                          'Guest count updated.'
                        );
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    className="input input-bordered input-xs w-44"
                    placeholder="Check note — allergy, occasion..."
                    aria-label="Check note"
                    key={`note-${selectedOrder.id}-${selectedOrder.note ?? ''}`}
                    defaultValue={selectedOrder.note ?? ''}
                    onBlur={(event) => {
                      if (event.target.value.trim() === (selectedOrder.note ?? '')) return;
                      run(
                        () =>
                          pos.updateOrderDetails(selectedOrder.id, {
                            note: event.target.value,
                          }),
                        'Check note updated.'
                      );
                    }}
                  />
                  {selectedOrder.channel === 'delivery' ? (
                    <label className="flex items-center gap-1 text-xs">
                      <span className="text-base-content/50 font-bold">Zone</span>
                      <select
                        className="select select-bordered select-xs"
                        aria-label="Delivery zone"
                        value={selectedOrder.deliveryZoneId ?? ''}
                        onChange={(event) =>
                          run(
                            () =>
                              pos.setDeliveryZone(
                                selectedOrder.id,
                                event.target.value || null
                              ),
                            event.target.value
                              ? 'Delivery zone applied.'
                              : 'Delivery zone removed.'
                          )
                        }>
                        <option value="">No zone</option>
                        {(data.restaurant.deliveryZones ?? []).map((zone) => (
                          <option key={zone.id} value={zone.id}>
                            {zone.name} · {formatVnd(zone.fee)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {selectedOrder.channel === 'takeaway' ||
                  selectedOrder.channel === 'delivery' ? (
                    <label className="flex items-center gap-1 text-xs">
                      <span className="text-base-content/50 font-bold">
                        Packaging
                      </span>
                      <input
                        className="input input-bordered input-xs w-20 text-right font-mono"
                        type="number"
                        min="0"
                        aria-label="Packaging fee"
                        placeholder="0"
                        defaultValue={selectedOrder.packagingFee ?? ''}
                        key={`pkg-${selectedOrder.id}-${selectedOrder.packagingFee ?? 0}`}
                        onBlur={(event) =>
                          run(
                            () =>
                              pos.setPackagingFee(
                                selectedOrder.id,
                                event.target.value
                                  ? Number(event.target.value)
                                  : undefined
                              ),
                            'Packaging fee updated.'
                          )
                        }
                      />
                    </label>
                  ) : null}
                </div>
              ) : null}
              {selectedOrder ? (
                <p className="text-base-content/35 mt-1 text-[10px] font-mono">
                  s send · f fire · t ticket · x exact · p payment · esc close
                </p>
              ) : null}
            </div>
            {selectedOrder ? (
              <div className="flex flex-col items-end gap-1">
                <span
                  className={cx('badge', orderBadgeClass(selectedOrder.status))}>
                  {STATUS_LABELS[selectedOrder.status]}
                </span>
                <button
                  type="button"
                  className={cx(
                    'btn btn-xs',
                    selectedOrder.rush ? 'btn-error' : 'btn-ghost'
                  )}
                  aria-label="Toggle rush"
                  onClick={() =>
                    run(
                      () => pos.toggleOrderRush(selectedOrder.id),
                      selectedOrder.rush ? 'Rush cleared.' : 'Marked as rush.'
                    )
                  }>
                  {selectedOrder.rush ? 'RUSH' : 'Rush'}
                </button>
                <button
                  type="button"
                  className={cx(
                    'btn btn-xs',
                    selectedOrder.staffMeal ? 'btn-info' : 'btn-ghost'
                  )}
                  aria-label="Toggle staff meal"
                  onClick={() =>
                    run(
                      () => pos.toggleStaffMeal(selectedOrder.id),
                      selectedOrder.staffMeal
                        ? 'Staff meal flag cleared.'
                        : 'Marked as staff meal.'
                    )
                  }>
                  {selectedOrder.staffMeal ? 'STAFF MEAL' : 'Staff meal'}
                </button>
              </div>
            ) : null}
          </div>
          {selectedOrder && totals ? (
            <>
              <div className="mt-4 max-h-80 space-y-3 overflow-y-auto pr-1">
                {selectedOrder.lines.map((line) => (
                  <div
                    key={line.id}
                    className={cx(
                      'border-base-300 rounded-xl border p-3',
                      splitMode && splitLineIds.includes(line.id)
                        ? 'border-warning bg-warning/10'
                        : ''
                    )}>
                    {splitMode && line.status !== 'cancelled' ? (
                      <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs font-bold">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-xs"
                          aria-label={`Split ${line.name}`}
                          checked={splitLineIds.includes(line.id)}
                          onChange={(event) =>
                            setSplitLineIds((current) =>
                              event.target.checked
                                ? [...current, line.id]
                                : current.filter((id) => id !== line.id)
                            )
                          }
                        />
                        Move to new check
                      </label>
                    ) : null}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold">{line.name}</p>
                        <p className="text-base-content/50 text-xs">
                          {line.modifiers
                            .map((modifier) => modifier.name)
                            .join(' · ') || 'No modifiers'}
                          {line.note ? ` · ${line.note}` : ''}
                        </p>
                      </div>
                      <span
                        className={cx(
                          'badge badge-sm',
                          lineBadgeClass(line.status)
                        )}>
                        {line.status}
                      </span>
                      {line.course ? (
                        <span className="badge badge-info badge-sm">
                          c{line.course}
                        </span>
                      ) : null}
                      {line.held ? (
                        <span className="badge badge-warning badge-sm">
                          held
                        </span>
                      ) : null}
                    </div>
                    {line.status === 'queued' ? (
                      <label className="mt-2 flex items-center gap-2">
                        <span className="text-base-content/45 text-xs">
                          Line discount
                        </span>
                        <input
                          className="input input-bordered input-xs w-24 text-right font-mono"
                          type="number"
                          min="0"
                          key={`${line.id}-${line.discountAmount ?? 0}`}
                          defaultValue={line.discountAmount ?? 0}
                          aria-label={`${line.name} discount`}
                          onBlur={(event) => {
                            const amount = Number(event.target.value) || 0;
                            if (amount !== (line.discountAmount ?? 0)) {
                              run(
                                () =>
                                  pos.setLineDiscount(
                                    selectedOrder.id,
                                    line.id,
                                    amount
                                  ),
                                'Line discount updated.'
                              );
                            }
                          }}
                        />
                      </label>
                    ) : line.discountAmount ? (
                      <p className="text-error/80 mt-2 text-xs">
                        Discounted −{formatVnd(line.discountAmount)}
                      </p>
                    ) : null}
                    {line.status === 'cancelled' && line.cancelReason ? (
                      <p className="text-base-content/45 mt-2 text-xs italic">
                        Voided: {line.cancelReason}
                      </p>
                    ) : null}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="join">
                        <button
                          className="btn btn-xs join-item"
                          disabled={line.status !== 'queued'}
                          onClick={() =>
                            run(() =>
                              pos.updateLineQuantity(
                                selectedOrder.id,
                                line.id,
                                line.quantity - 1
                              )
                            )
                          }>
                          <PiMinus />
                        </button>
                        <span className="join-item grid min-w-10 place-items-center px-2 font-mono text-sm font-bold">
                          {line.quantity}
                        </span>
                        <button
                          className="btn btn-xs join-item"
                          disabled={line.status !== 'queued'}
                          onClick={() =>
                            run(() =>
                              pos.updateLineQuantity(
                                selectedOrder.id,
                                line.id,
                                line.quantity + 1
                              )
                            )
                          }>
                          <PiPlus />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-bold">
                        {formatVnd(calculateLineAmount(line))}
                      </span>
                      <button
                        className="btn btn-ghost btn-xs text-error"
                        disabled={
                          line.status !== 'queued' && line.status !== 'sent'
                        }
                        aria-label={`Void ${line.name}`}
                        onClick={() =>
                          requireManager(() => {
                            setVoidTarget({
                              kind: 'line',
                              orderId: selectedOrder.id,
                              lineId: line.id,
                              label: line.name,
                            });
                            setVoidReason('');
                          })
                        }>
                        <PiTrash />
                      </button>
                    </div>
                  </div>
                ))}
                {selectedOrder.lines.length === 0 ? (
                  <EmptyState
                    title="No items yet"
                    body="Choose menu items on the left to build this check."
                  />
                ) : null}
              </div>
              <div className="border-base-300 mt-4 space-y-2 border-t pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-base-content/55">Subtotal</span>
                  <span className="font-mono">
                    {formatVnd(totals.subtotal)}
                  </span>
                </div>
                <label className="flex items-center justify-between gap-2">
                  <span className="text-base-content/55">
                    Service charge
                    <input
                      className="input input-bordered input-xs ml-2 w-14 text-right font-mono"
                      type="number"
                      min="0"
                      max="100"
                      key={`${selectedOrder.id}-${selectedOrder.serviceChargeRate}`}
                      defaultValue={Math.round(
                        selectedOrder.serviceChargeRate * 100
                      )}
                      onBlur={(event) => {
                        const percent = Number(event.target.value) || 0;
                        if (
                          percent !==
                          Math.round(selectedOrder.serviceChargeRate * 100)
                        ) {
                          run(
                            () =>
                              pos.setOrderServiceCharge(
                                selectedOrder.id,
                                percent / 100
                              ),
                            'Service charge updated.'
                          );
                        }
                      }}
                    />
                    <span className="text-xs">%</span>
                  </span>
                  <span className="font-mono">
                    {formatVnd(totals.serviceCharge)}
                  </span>
                </label>
                <div className="flex justify-between">
                  <span className="text-base-content/55">VAT</span>
                  <span className="font-mono">{formatVnd(totals.vat)}</span>
                </div>
                {selectedOrder.deliveryFee ? (
                  <div className="flex justify-between">
                    <span className="text-base-content/55">Delivery fee</span>
                    <span className="font-mono">
                      {formatVnd(selectedOrder.deliveryFee)}
                    </span>
                  </div>
                ) : null}
                {selectedOrder.packagingFee ? (
                  <div className="flex justify-between">
                    <span className="text-base-content/55">Packaging</span>
                    <span className="font-mono">
                      {formatVnd(selectedOrder.packagingFee)}
                    </span>
                  </div>
                ) : null}
                <label className="flex items-center justify-between gap-3">
                  <span className="text-base-content/55">Discount</span>
                  <input
                    className="input input-bordered input-sm w-32 text-right font-mono"
                    type="number"
                    min="0"
                    value={discountInput}
                    onChange={(event) => setDiscountInput(event.target.value)}
                  />
                </label>
                {livePromotions.map((promotion) => (
                  <div
                    key={promotion.id}
                    className="text-success flex justify-between text-sm">
                    <span>⚡ {promotion.name}</span>
                    <span className="font-mono">
                      −{formatVnd(promotion.amount)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-lg font-black">
                  <span>Total</span>
                  <span className="font-mono">{formatVnd(totals.total)}</span>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-base-content/55 text-sm font-bold">
                    Payments
                  </span>
                  <div className="flex items-center gap-1">
                    {[2, 3, 4].map((ways) => (
                      <button
                        key={ways}
                        className="btn btn-ghost btn-xs"
                        disabled={totals.balance <= 0}
                        onClick={() =>
                          setPaymentAmount(
                            String(Math.ceil(totals.balance / ways))
                          )
                        }>
                        1/{ways}
                      </button>
                    ))}
                    <button
                      className="btn btn-ghost btn-xs"
                      disabled={totals.balance <= 0}
                      onClick={() =>
                        setPaymentAmount(String(Math.max(0, totals.balance)))
                      }>
                      Exact
                    </button>
                  </div>
                </div>
                {selectedOrder.payments.length > 0 ? (
                  <div className="space-y-1">
                    {selectedOrder.payments.map((payment) => (
                      <div
                        key={payment.id}
                        className="border-base-300 flex items-center justify-between rounded-lg border border-dashed px-3 py-1.5 text-sm">
                        <span>{paymentLabel(payment.method)}</span>
                        <span className="flex items-center gap-2">
                          <span className="font-mono font-bold">
                            {formatVnd(payment.amount)}
                          </span>
                          <button
                            className="btn btn-ghost btn-xs text-error"
                            aria-label={`Remove ${paymentLabel(payment.method)} payment`}
                            onClick={() =>
                              run(
                                () =>
                                  pos.removePayment(
                                    selectedOrder.id,
                                    payment.id
                                  ),
                                'Payment removed.'
                              )
                            }>
                            <PiTrash />
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {paymentMethod === 'giftCard' ? (
                  <select
                    className="select select-bordered select-sm mb-2 w-full"
                    aria-label="Gift card"
                    value={paymentGiftCardId}
                    onChange={(event) =>
                      setPaymentGiftCardId(event.target.value)
                    }>
                    <option value="">Choose a gift card…</option>
                    {(data.giftCards ?? [])
                      .filter((card) => card.balance > 0)
                      .map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.code} — {formatVnd(card.balance)}
                        </option>
                      ))}
                  </select>
                ) : null}
                <div className="grid grid-cols-[1fr_110px_70px] gap-2">
                  <select
                    className="select select-bordered select-sm"
                    value={paymentMethod}
                    aria-label="Payment method"
                    onChange={(event) =>
                      setPaymentMethod(event.target.value as PaymentMethod)
                    }>
                    {(
                      [
                        'cash',
                        'card',
                        'bankTransfer',
                        'eWallet',
                        'onAccount',
                        'giftCard',
                      ] as PaymentMethod[]
                    ).map((method) => (
                      <option
                        key={method}
                        value={method}
                        disabled={
                          method === 'onAccount' && !selectedOrder.customerId
                        }>
                        {paymentLabel(method)}
                        {method === 'onAccount' && !selectedOrder.customerId
                          ? ' (needs customer)'
                          : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    className="input input-bordered input-sm text-right font-mono"
                    type="number"
                    min="0"
                    placeholder={String(Math.max(0, totals.balance))}
                    value={paymentAmount}
                    aria-label="Payment amount"
                    onChange={(event) => setPaymentAmount(event.target.value)}
                  />
                  <div className="join">
                    {[2, 3, 4].map((ways) => (
                      <button
                        key={ways}
                        type="button"
                        className="btn btn-ghost btn-xs join-item"
                        title={`Split the balance ${ways} ways`}
                        onClick={() =>
                          setPaymentAmount(
                            String(Math.ceil(Math.max(0, totals.balance) / ways))
                          )
                        }
                      >
                        ÷{ways}
                      </button>
                    ))}
                  </div>
                  <button
                    className="btn btn-neutral btn-sm"
                    disabled={
                      !Number(paymentAmount) || Number(paymentAmount) <= 0
                    }
                    onClick={() =>
                      run(() => {
                        if (paymentMethod === 'giftCard') {
                          if (!paymentGiftCardId) {
                            throw new Error('Choose a gift card first.');
                          }
                          pos.redeemGiftCard(
                            selectedOrder.id,
                            paymentGiftCardId,
                            Number(paymentAmount)
                          );
                        } else {
                          pos.addPayment(
                            selectedOrder.id,
                            paymentMethod,
                            Number(paymentAmount)
                          );
                        }
                        setPaymentAmount('');
                      }, 'Payment recorded.')
                    }>
                    <PiPlus /> Add
                  </button>
                </div>
                {(() => {
                  const customer = data.customers.find(
                    (candidate) => candidate.id === selectedOrder.customerId
                  );
                  if (!customer) return null;
                  const redeemed = selectedOrder.payments
                    .filter((payment) => payment.method === 'loyaltyPoints')
                    .reduce((sum, payment) => sum + (payment.points ?? 0), 0);
                  const available = customer.points - redeemed;
                  if (available <= 0 && redeemed === 0) return null;
                  return (
                    <div className="border-base-300 mt-2 rounded-xl border border-dashed p-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-base-content/55">
                          {customer.name} — {available} point(s) available
                        </span>
                        <span className="text-base-content/40 font-mono">
                          1 pt = {formatVnd(10_000)}
                        </span>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <input
                          className="input input-bordered input-xs w-24 text-right font-mono"
                          type="number"
                          min="0"
                          max={available}
                          placeholder="points"
                          aria-label="Points to redeem"
                          value={redeemPoints}
                          onChange={(event) =>
                            setRedeemPoints(event.target.value)
                          }
                        />
                        <button
                          className="btn btn-outline btn-xs"
                          disabled={available <= 0}
                          onClick={() =>
                            setRedeemPoints(String(available))
                          }>
                          Max
                        </button>
                        <button
                          className="btn btn-neutral btn-xs flex-1"
                          disabled={!Number(redeemPoints)}
                          onClick={() =>
                            run(() => {
                              pos.addPointsPayment(
                                selectedOrder.id,
                                Number(redeemPoints)
                              );
                              setRedeemPoints('');
                            }, 'Points redeemed.')
                          }>
                          Redeem points
                        </button>
                      </div>
                    </div>
                  );
                })()}
                <div className="border-base-300 mt-2 rounded-xl border border-dashed p-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-base-content/55 font-bold">Tips</span>
                    <span className="text-base-content/40">
                      not part of the bill
                    </span>
                  </div>
                  {(selectedOrder.tips ?? []).map((tip) => (
                    <div
                      key={tip.id}
                      className="mt-1 flex items-center justify-between text-xs">
                      <span>{paymentLabel(tip.method)}</span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono">
                          {formatVnd(tip.amount)}
                        </span>
                        <button
                          className="text-error/70"
                          aria-label="Remove tip"
                          onClick={() =>
                            run(
                              () => pos.removeTip(selectedOrder.id, tip.id),
                              'Tip removed.'
                            )
                          }>
                          ×
                        </button>
                      </span>
                    </div>
                  ))}
                  <div className="mt-2 flex gap-2">
                    <select
                      className="select select-bordered select-xs"
                      value={tipMethod}
                      aria-label="Tip method"
                      onChange={(event) =>
                        setTipMethod(event.target.value as PaymentMethod)
                      }>
                      {(
                        ['cash', 'card', 'bankTransfer', 'eWallet'] as PaymentMethod[]
                      ).map((method) => (
                        <option key={method} value={method}>
                          {paymentLabel(method)}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input input-bordered input-xs w-24 text-right font-mono"
                      type="number"
                      min="0"
                      placeholder="tip"
                      aria-label="Tip amount"
                      value={tipAmount}
                      onChange={(event) => setTipAmount(event.target.value)}
                    />
                    <button
                      className="btn btn-neutral btn-xs flex-1"
                      disabled={!Number(tipAmount) || Number(tipAmount) <= 0}
                      onClick={() =>
                        run(() => {
                          pos.addTip(
                            selectedOrder.id,
                            Number(tipAmount),
                            tipMethod
                          );
                          setTipAmount('');
                        }, 'Tip recorded.')
                      }>
                      Add tip
                    </button>
                  </div>
                </div>
                <div className="text-sm">
                  <div className="flex justify-between">
                    <span className="text-base-content/55">Tendered</span>
                    <span className="font-mono">
                      {formatVnd(totals.paid)}
                    </span>
                  </div>
                  {changeDue(totals.total, totals.paid) > 0 ? (
                    <div className="text-success flex justify-between font-bold">
                      <span>Change due</span>
                      <span className="font-mono">
                        {formatVnd(changeDue(totals.total, totals.paid))}
                      </span>
                    </div>
                  ) : null}
                  {totals.paid < totals.total ? (
                    <div className="text-error flex justify-between">
                      <span>Remaining</span>
                      <span className="font-mono">
                        {formatVnd(totals.balance)}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  className="btn btn-outline btn-sm"
                  disabled={
                    !selectedOrder.lines.some(
                      (line) => line.status === 'queued'
                    )
                  }
                  onClick={() =>
                    run(
                      () => pos.sendOrder(selectedOrder.id),
                      'Order sent to kitchen.'
                    )
                  }>
                  <PiBell /> Send kitchen
                </button>
                {selectedOrder.lines.some(
                  (line) => line.status === 'queued' && line.held
                ) ? (
                  <>
                    {[...new Set(
                      selectedOrder.lines
                        .filter(
                          (line) => line.status === 'queued' && line.held && line.course
                        )
                        .map((line) => line.course!)
                    )]
                      .sort((a, b) => a - b)
                      .map((course) => (
                        <button
                          key={course}
                          className="btn btn-warning btn-sm"
                          onClick={() =>
                            run(
                              () => pos.fireHeldLines(selectedOrder.id, course),
                              `Course ${course} fired.`
                            )
                          }>
                          <PiBell /> Fire c{course}
                        </button>
                      ))}
                    <button
                      className="btn btn-warning btn-outline btn-sm"
                      onClick={() =>
                        run(
                          () => pos.fireHeldLines(selectedOrder.id),
                          'Held courses fired to the kitchen.'
                        )
                      }>
                      <PiBell /> Fire all
                    </button>
                  </>
                ) : null}
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={selectedOrder.lines.length === 0}
                  onClick={() => setTicketOrderId(selectedOrder.id)}>
                  <PiPrinter /> Ticket
                </button>
                {splitMode ? (
                  <>
                    <select
                      className="select select-bordered select-sm"
                      aria-label="Split target check"
                      value={splitTargetId}
                      onChange={(event) => setSplitTargetId(event.target.value)}>
                      <option value="">New check</option>
                      {openOrders
                        .filter(
                          (order) =>
                            order.id !== selectedOrder.id &&
                            order.channel === selectedOrder.channel &&
                            order.payments.length === 0
                        )
                        .map((order) => (
                          <option key={order.id} value={order.id}>
                            {order.number}
                          </option>
                        ))}
                    </select>
                    <button
                      className="btn btn-warning btn-sm"
                      disabled={splitLineIds.length === 0}
                      onClick={() =>
                        run(() => {
                          const newId = pos.moveOrderLines(
                            selectedOrder.id,
                            splitLineIds,
                            splitTargetId || undefined
                          );
                          setSelectedOrderId(newId);
                          setSplitMode(false);
                          setSplitLineIds([]);
                          setSplitTargetId('');
                        }, splitTargetId
                          ? 'Lines moved to the selected check.'
                          : 'Lines moved to a new check.')
                      }>
                      Move {splitLineIds.length} lines
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setSplitMode(false);
                        setSplitLineIds([]);
                      }}>
                      Cancel split
                    </button>
                  </>
                ) : (
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={selectedOrder.lines.length < 2}
                    onClick={() => {
                      setSplitMode(true);
                      setSplitLineIds([]);
                    }}>
                    Split
                  </button>
                )}
                <button
                  className="btn btn-primary btn-sm"
                  disabled={
                    selectedOrder.lines.length === 0 ||
                    totals.paid < totals.total
                  }
                  onClick={() => {
                    const discount = Number(discountInput) || 0;
                    const threshold =
                      data.restaurant.discountApprovalThreshold ?? 0;
                    const execute = () =>
                      run(() => {
                        pos.closeOrder(
                          selectedOrder.id,
                          Number(discountInput) || 0
                        );
                        setReceiptOrderId(selectedOrder.id);
                        setSelectedOrderId('');
                        setDiscountInput('0');
                        setPaymentAmount('');
                      }, 'Order completed and inventory consumed.');
                    if (threshold > 0 && discount > threshold) {
                      requireManager(execute);
                    } else {
                      execute();
                    }
                  }}>
                  <PiReceipt /> Pay & close
                </button>
                <button
                  className="btn btn-ghost btn-sm text-error"
                  onClick={() =>
                    requireManager(() => {
                      setVoidTarget({
                        kind: 'order',
                        orderId: selectedOrder.id,
                        label: selectedOrder.number,
                      });
                      setVoidReason('');
                    })
                  }>
                  Cancel order
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setPaymentAmount(String(Math.max(0, totals.balance)))
                  }>
                  Exact amount
                </button>
              </div>
            </>
          ) : (
            <EmptyState
              title="No active check"
              body="Create a new order or select one from the live service board."
            />
          )}
        </Card>
      </div>
    );
  }

  function renderMenuScreen() {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      run(() => {
        pos.createMenuItem({
          name: menuName,
          sku: menuSku,
          categoryId: menuCategoryId,
          station: menuStation,
          price: Number(menuPrice),
          vatRate: (Number(menuVatPercent) || 0) / 100,
          modifierGroupIds: menuModifierGroupIds,
          recipe:
            menuRecipeIngredientId && Number(menuRecipeQuantity) > 0
              ? [
                  {
                    ingredientId: menuRecipeIngredientId,
                    quantity: Number(menuRecipeQuantity),
                  },
                ]
              : [],
        });
        setMenuName('');
        setMenuSku('');
        setMenuPrice('');
        setMenuModifierGroupIds([]);
        setMenuRecipeIngredientId('');
        setMenuRecipeQuantity('');
      }, 'Menu item created.');
    };

    return (
      <div className="grid gap-5 xl:grid-cols-[400px_1fr]">
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-black">New menu item</h2>
            <form className="mt-4 space-y-3" onSubmit={submit}>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Item name"
                value={menuName}
                onChange={(event) => setMenuName(event.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="input input-bordered input-sm"
                  placeholder="SKU e.g. CF-010"
                  value={menuSku}
                  onChange={(event) => setMenuSku(event.target.value)}
                />
                <input
                  className="input input-bordered input-sm"
                  type="number"
                  min="0"
                  placeholder="Price"
                  value={menuPrice}
                  onChange={(event) => setMenuPrice(event.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="select select-bordered select-sm"
                  value={menuCategoryId}
                  onChange={(event) => setMenuCategoryId(event.target.value)}>
                  {data.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <select
                  className="select select-bordered select-sm"
                  value={menuStation}
                  onChange={(event) =>
                    setMenuStation(event.target.value as KitchenStation)
                  }>
                  {(
                    [
                      'hotKitchen',
                      'coldKitchen',
                      'bar',
                      'pass',
                    ] as KitchenStation[]
                  ).map((station) => (
                    <option key={station} value={station}>
                      {stationLabel(station)}
                    </option>
                  ))}
                </select>
              </div>
              <label className="form-control">
                <span className="label-text mb-1 text-xs font-bold">
                  VAT rate (%)
                </span>
                <input
                  className="input input-bordered input-sm"
                  type="number"
                  min="0"
                  max="100"
                  value={menuVatPercent}
                  onChange={(event) => setMenuVatPercent(event.target.value)}
                />
              </label>
              <div>
                <p className="label-text mb-1 text-xs font-bold">
                  Modifier groups
                </p>
                <div className="flex flex-wrap gap-2">
                  {data.modifierGroups.map((group) => {
                    const active = menuModifierGroupIds.includes(group.id);
                    return (
                      <button
                        key={group.id}
                        type="button"
                        className={cx(
                          'btn btn-xs',
                          active ? 'btn-neutral' : 'btn-outline'
                        )}
                        onClick={() =>
                          setMenuModifierGroupIds((current) =>
                            active
                              ? current.filter((id) => id !== group.id)
                              : [...current, group.id]
                          )
                        }>
                        {group.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="label-text mb-1 text-xs font-bold">
                  Recipe line (optional)
                </p>
                <div className="grid grid-cols-[1fr_90px] gap-2">
                  <select
                    className="select select-bordered select-sm"
                    value={menuRecipeIngredientId}
                    onChange={(event) =>
                      setMenuRecipeIngredientId(event.target.value)
                    }>
                    <option value="">No ingredient</option>
                    {data.ingredients.map((ingredient) => (
                      <option key={ingredient.id} value={ingredient.id}>
                        {ingredient.name} ({ingredient.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    className="input input-bordered input-sm"
                    type="number"
                    min="0"
                    placeholder="Qty"
                    value={menuRecipeQuantity}
                    onChange={(event) =>
                      setMenuRecipeQuantity(event.target.value)
                    }
                  />
                </div>
              </div>
              <button className="btn btn-primary btn-sm w-full" type="submit">
                Create item
              </button>
            </form>
          </Card>
          <Card>
            <h2 className="text-lg font-black">New modifier group</h2>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(() => {
                  pos.createModifierGroup({
                    name: modGroupName,
                    minSelections: Number(modMin) || 0,
                    maxSelections: Number(modMax) || 1,
                    options: modOptions.map((option) => ({
                      name: option.name,
                      priceDelta: Number(option.price) || 0,
                    })),
                  });
                  setModGroupName('');
                  setModOptions([{ name: '', price: '0' }]);
                }, 'Modifier group created.');
              }}>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Group name (e.g. Ice level)"
                value={modGroupName}
                onChange={(event) => setModGroupName(event.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">Min</span>
                  <input
                    className="input input-bordered input-sm"
                    type="number"
                    min="0"
                    value={modMin}
                    onChange={(event) => setModMin(event.target.value)}
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">Max</span>
                  <input
                    className="input input-bordered input-sm"
                    type="number"
                    min="1"
                    value={modMax}
                    onChange={(event) => setModMax(event.target.value)}
                  />
                </label>
              </div>
              <div className="space-y-2">
                {modOptions.map((option, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-[1fr_80px_28px] gap-2">
                    <input
                      className="input input-bordered input-xs"
                      placeholder="Option name"
                      value={option.name}
                      onChange={(event) =>
                        setModOptions((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index
                              ? { ...row, name: event.target.value }
                              : row
                          )
                        )
                      }
                    />
                    <input
                      className="input input-bordered input-xs text-right font-mono"
                      type="number"
                      min="0"
                      placeholder="+₫"
                      value={option.price}
                      onChange={(event) =>
                        setModOptions((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index
                              ? { ...row, price: event.target.value }
                              : row
                          )
                        )
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs text-error"
                      aria-label="Remove option row"
                      disabled={modOptions.length === 1}
                      onClick={() =>
                        setModOptions((current) =>
                          current.filter((_, rowIndex) => rowIndex !== index)
                        )
                      }>
                      <PiTrash />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() =>
                    setModOptions((current) => [
                      ...current,
                      { name: '', price: '0' },
                    ])
                  }>
                  <PiPlus /> Option row
                </button>
              </div>
              <button className="btn btn-primary btn-sm w-full" type="submit">
                Create group
              </button>
            </form>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Modifier groups</h2>
            <div className="mt-3 max-h-72 space-y-3 overflow-y-auto">
              {data.modifierGroups.map((group) => (
                <div
                  key={group.id}
                  className="border-base-300 rounded-xl border p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-bold">{group.name}</p>
                    <span className="text-base-content/45 text-xs">
                      {group.minSelections}–{group.maxSelections}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {group.options.map((option) => (
                      <span
                        key={option.id}
                        className="badge badge-sm badge-outline">
                        {option.name}
                        {option.priceDelta > 0
                          ? ` +${formatVnd(option.priceDelta)}`
                          : ''}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <form
              className="border-base-300 mt-3 space-y-2 border-t pt-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(() => {
                  pos.addModifierOption(optionGroupId, {
                    name: optionName,
                    priceDelta: Number(optionPrice) || 0,
                  });
                  setOptionName('');
                  setOptionPrice('0');
                }, 'Option added.');
              }}>
              <select
                className="select select-bordered select-xs w-full"
                value={optionGroupId}
                onChange={(event) => setOptionGroupId(event.target.value)}>
                <option value="">Add option to group…</option>
                {data.modifierGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-[1fr_80px_auto] gap-2">
                <input
                  className="input input-bordered input-xs"
                  placeholder="Option name"
                  value={optionName}
                  onChange={(event) => setOptionName(event.target.value)}
                />
                <input
                  className="input input-bordered input-xs text-right font-mono"
                  type="number"
                  min="0"
                  value={optionPrice}
                  onChange={(event) => setOptionPrice(event.target.value)}
                />
                <button
                  className="btn btn-outline btn-xs"
                  type="submit"
                  disabled={!optionGroupId || !optionName.trim()}>
                  Add
                </button>
              </div>
            </form>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Promotions</h2>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(() => {
                  pos.createPromotion({
                    name: promoName,
                    kind: promoKind,
                    value: Number(promoValue) || 0,
                    channel: promoChannel || undefined,
                    availableFrom: promoFrom || undefined,
                    availableTo: promoTo || undefined,
                    targetSku: promoTargetSku || undefined,
                    buyQuantity: Number(promoBuyQty) || 0,
                    getQuantity: Number(promoGetQty) || 0,
                    bundleSkus: promoKind === 'bundle' ? promoBundleSkus : undefined,
                    targetCategoryId:
                      promoKind === 'categoryPercent' ||
                      promoKind === 'cheapestFree' ||
                      promoKind === 'secondCheapestFree'
                        ? promoCategoryId || undefined
                        : undefined,
                  });
                  setPromoName('');
                  setPromoValue('');
                  setPromoChannel('');
                  setPromoFrom('');
                  setPromoTo('');
                  setPromoBundleSkus([]);
                  setPromoCategoryId('');
                }, 'Promotion created.');
              }}>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Promotion name e.g. Happy hour −15%"
                value={promoName}
                onChange={(event) => setPromoName(event.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="select select-bordered select-sm"
                  value={promoKind}
                  aria-label="Promotion kind"
                  onChange={(event) =>
                    setPromoKind(event.target.value as Promotion['kind'])
                  }>
                  <option value="percent">Percent (%)</option>
                  <option value="amount">Amount (₫)</option>
                  <option value="bxgy">Buy X get Y free</option>
                  <option value="bundle">Bundle / combo price</option>
                  <option value="categoryPercent">Category % off</option>
                  <option value="cheapestFree">Cheapest free per group</option>
                  <option value="secondCheapestFree">
                    Second-cheapest free per group
                  </option>
                </select>
                <input
                  className="input input-bordered input-sm"
                  type="number"
                  min="0"
                  placeholder={promoKind === 'percent' || promoKind === 'categoryPercent' ? '15' : promoKind === 'bundle' ? 'bundle price' : '20000'}
                  value={promoValue}
                  aria-label="Promotion value"
                  disabled={
                    promoKind === 'bxgy' ||
                    promoKind === 'cheapestFree' ||
                    promoKind === 'secondCheapestFree'
                  }
                  onChange={(event) => setPromoValue(event.target.value)}
                />
              </div>
              {promoKind === 'bxgy' ? (
                <>
                  <select
                    className="select select-bordered select-sm w-full"
                    value={promoTargetSku}
                    aria-label="Promotion target item"
                    onChange={(event) => setPromoTargetSku(event.target.value)}>
                    <option value="">Target item…</option>
                    {data.menuItems.map((item) => (
                      <option key={item.id} value={item.sku}>
                        {item.name} ({item.sku})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="form-control">
                      <span className="label-text mb-1 text-xs font-bold">
                        Buy quantity
                      </span>
                      <input
                        className="input input-bordered input-sm"
                        type="number"
                        min="1"
                        value={promoBuyQty}
                        aria-label="Buy quantity"
                        onChange={(event) => setPromoBuyQty(event.target.value)}
                      />
                    </label>
                    <label className="form-control">
                      <span className="label-text mb-1 text-xs font-bold">
                        Free quantity
                      </span>
                      <input
                        className="input input-bordered input-sm"
                        type="number"
                        min="1"
                        value={promoGetQty}
                        aria-label="Free quantity"
                        onChange={(event) => setPromoGetQty(event.target.value)}
                      />
                    </label>
                  </div>
                </>
              ) : null}
              {promoKind === 'bundle' ? (
                <div className="border-base-300 max-h-36 space-y-1 overflow-y-auto rounded-xl border p-2">
                  {data.menuItems
                    .filter((item) => item.active)
                    .map((item) => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-xs"
                          checked={promoBundleSkus.includes(item.sku)}
                          onChange={(event) =>
                            setPromoBundleSkus((current) =>
                              event.target.checked
                                ? [...current, item.sku]
                                : current.filter((sku) => sku !== item.sku)
                            )
                          }
                        />
                        <span>
                          {item.name}
                          <span className="text-base-content/40 ml-1 font-mono text-xs">
                            {item.sku}
                          </span>
                        </span>
                      </label>
                    ))}
                </div>
              ) : null}
              {promoKind === 'categoryPercent' ||
              promoKind === 'cheapestFree' ||
              promoKind === 'secondCheapestFree' ? (
                <select
                  className="select select-bordered select-sm w-full"
                  value={promoCategoryId}
                  aria-label="Promotion target category"
                  onChange={(event) => setPromoCategoryId(event.target.value)}>
                  <option value="">
                    {promoKind === 'categoryPercent'
                      ? 'Target category…'
                      : 'All categories…'}
                  </option>
                  {data.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              ) : null}
              {promoKind === 'cheapestFree' ||
              promoKind === 'secondCheapestFree' ? (
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">
                    {promoKind === 'cheapestFree'
                      ? 'Buy quantity — cheapest of each group free'
                      : 'Buy quantity — second-cheapest of each group free'}
                  </span>
                  <input
                    className="input input-bordered input-sm"
                    type="number"
                    min="1"
                    value={promoBuyQty}
                    aria-label="Group buy quantity"
                    onChange={(event) => setPromoBuyQty(event.target.value)}
                  />
                </label>
              ) : null}
              <select
                className="select select-bordered select-sm w-full"
                value={promoChannel}
                aria-label="Promotion channel"
                onChange={(event) =>
                  setPromoChannel(event.target.value as OrderChannel | '')
                }>
                <option value="">All channels</option>
                {Object.entries(CHANNEL_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">
                    From
                  </span>
                  <input
                    className="input input-bordered input-sm font-mono"
                    type="time"
                    value={promoFrom}
                    onChange={(event) => setPromoFrom(event.target.value)}
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 text-xs font-bold">To</span>
                  <input
                    className="input input-bordered input-sm font-mono"
                    type="time"
                    value={promoTo}
                    onChange={(event) => setPromoTo(event.target.value)}
                  />
                </label>
              </div>
              <button className="btn btn-primary btn-sm" type="submit">
                <PiPlus /> Create promotion
              </button>
            </form>
            <div className="mt-4 space-y-2">
              {(data.promotions ?? []).map((promotion) => (
                <div
                  key={promotion.id}
                  className="border-base-300 flex items-center justify-between gap-2 rounded-xl border p-3">
                  <div className="text-sm">
                    <p className="font-bold">{promotion.name}</p>
                    <p className="text-base-content/45 text-xs">
                      {promotion.kind === 'percent'
                        ? `${promotion.value}%`
                        : promotion.kind === 'amount'
                          ? formatVnd(promotion.value)
                          : promotion.kind === 'categoryPercent'
                            ? `${promotion.value}% off category`
                            : promotion.kind === 'cheapestFree'
                              ? `cheapest free per ${promotion.buyQuantity ?? 0}+1`
                          : promotion.kind === 'bundle'
                            ? `combo ${formatVnd(promotion.value)} · ${(promotion.bundleSkus ?? []).join(' + ')}`
                            : `buy ${promotion.buyQuantity} get ${promotion.getQuantity} free · ${promotion.targetSku}`}
                      {' · '}
                      {promotion.channel
                        ? CHANNEL_LABELS[promotion.channel]
                        : 'All channels'}
                      {promotion.availableFrom || promotion.availableTo
                        ? ` · ${promotion.availableFrom || '…'}–${promotion.availableTo || '…'}`
                        : ''}
                    </p>
                  </div>
                  <button
                    className={cx(
                      'btn btn-xs',
                      promotion.active ? 'btn-success' : 'btn-ghost'
                    )}
                    onClick={() =>
                      run(
                        () => pos.togglePromotion(promotion.id),
                        promotion.active
                          ? 'Promotion paused.'
                          : 'Promotion activated.'
                      )
                    }>
                    {promotion.active ? 'active' : 'paused'}
                  </button>
                </div>
              ))}
              {(data.promotions ?? []).length === 0 ? (
                <p className="text-base-content/45 text-xs">
                  No promotions configured yet.
                </p>
              ) : null}
            </div>
          </Card>
          <Card>
            <h2 className="text-lg font-black">New category</h2>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                run(() => {
                  pos.createCategory(newCategoryName);
                  setNewCategoryName('');
                }, 'Category created.');
              }}>
              <input
                className="input input-bordered input-sm flex-1"
                placeholder="Category name"
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
              />
              <button className="btn btn-outline btn-sm" type="submit">
                Add
              </button>
            </form>
          </Card>
        </div>
        <Card>
          <h2 className="text-lg font-black">Menu items</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="table-sm table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Station</th>
                  <th>Price</th>
                  <th>Hours</th>
                  <th>Recipe</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.menuItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="font-bold">{item.name}</div>
                      <div className="text-base-content/45 font-mono text-xs">
                        {item.sku} ·{' '}
                        {data.categories.find(
                          (category) => category.id === item.categoryId
                        )?.name ?? '—'}
                      </div>
                      <input
                        className="input input-bordered input-xs mt-1 w-full"
                        placeholder="allergens — peanut, shellfish"
                        aria-label={`${item.name} allergens`}
                        key={`allergen-${item.id}-${(item.allergens ?? []).join(',')}`}
                        defaultValue={(item.allergens ?? []).join(', ')}
                        onBlur={(event) => {
                          const tags = event.target.value
                            .split(',')
                            .map((tag) => tag.trim().toLowerCase())
                            .filter(Boolean);
                          if (
                            tags.join(',') === (item.allergens ?? []).join(',')
                          )
                            return;
                          run(
                            () =>
                              pos.updateMenuItem(item.id, {
                                allergens: tags,
                              }),
                            'Allergen tags updated.'
                          );
                        }}
                      />
                    </td>
                    <td>{stationLabel(item.station)}</td>
                    <td>
                      <input
                        className="input input-bordered input-xs w-24 text-right font-mono"
                        type="number"
                        min="0"
                        defaultValue={item.price}
                        key={`${item.id}-${item.price}`}
                        onBlur={(event) => {
                          const price = Number(event.target.value);
                          if (price !== item.price) {
                            run(
                              () => pos.updateMenuItem(item.id, { price }),
                              'Price updated.'
                            );
                          }
                        }}
                      />
                      <div className="mt-1 flex items-center gap-1">
                        <input
                          className="input input-bordered input-xs w-14 text-right font-mono"
                          type="number"
                          min="0"
                          placeholder="TO"
                          title="Takeaway price override"
                          aria-label={`${item.name} takeaway price`}
                          defaultValue={item.channelPrices?.takeaway ?? ''}
                          key={`${item.id}-to-${item.channelPrices?.takeaway ?? ''}`}
                          onBlur={(event) => {
                            const raw = event.target.value;
                            const value = raw === '' ? undefined : Number(raw);
                            if (
                              value !== item.channelPrices?.takeaway &&
                              !(value === undefined && !item.channelPrices?.takeaway)
                            ) {
                              run(
                                () =>
                                  pos.updateMenuItem(item.id, {
                                    channelPrices: {
                                      ...item.channelPrices,
                                      takeaway: value,
                                    },
                                  }),
                                'Takeaway price updated.'
                              );
                            }
                          }}
                        />
                        <input
                          className="input input-bordered input-xs w-14 text-right font-mono"
                          type="number"
                          min="0"
                          placeholder="DL"
                          title="Delivery price override"
                          aria-label={`${item.name} delivery price`}
                          defaultValue={item.channelPrices?.delivery ?? ''}
                          key={`${item.id}-dl-${item.channelPrices?.delivery ?? ''}`}
                          onBlur={(event) => {
                            const raw = event.target.value;
                            const value = raw === '' ? undefined : Number(raw);
                            if (
                              value !== item.channelPrices?.delivery &&
                              !(value === undefined && !item.channelPrices?.delivery)
                            ) {
                              run(
                                () =>
                                  pos.updateMenuItem(item.id, {
                                    channelPrices: {
                                      ...item.channelPrices,
                                      delivery: value,
                                    },
                                  }),
                                'Delivery price updated.'
                              );
                            }
                          }}
                        />
                        <input
                          className="input input-bordered input-xs w-14 text-right font-mono"
                          type="number"
                          min="1"
                          placeholder="prep"
                          title="Target prep minutes"
                          aria-label={`${item.name} target prep minutes`}
                          defaultValue={item.targetPrepMinutes ?? ''}
                          key={`${item.id}-prep-${item.targetPrepMinutes ?? ''}`}
                          onBlur={(event) => {
                            const raw = event.target.value;
                            const value = raw === '' ? undefined : Number(raw);
                            if (value !== item.targetPrepMinutes) {
                              run(
                                () =>
                                  pos.updateMenuItem(item.id, {
                                    targetPrepMinutes: value,
                                  }),
                                'Prep target updated.'
                              );
                            }
                          }}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <input
                          className="input input-bordered input-xs w-[4.5rem] font-mono"
                          type="time"
                          defaultValue={item.availableFrom ?? ''}
                          key={`${item.id}-from-${item.availableFrom ?? ''}`}
                          aria-label={`${item.name} available from`}
                          onBlur={(event) => {
                            const value = event.target.value;
                            if (value !== (item.availableFrom ?? '')) {
                              run(
                                () =>
                                  pos.updateMenuItem(item.id, {
                                    availableFrom: value,
                                  }),
                                'Availability updated.'
                              );
                            }
                          }}
                        />
                        <span className="text-base-content/40 text-xs">–</span>
                        <input
                          className="input input-bordered input-xs w-[4.5rem] font-mono"
                          type="time"
                          defaultValue={item.availableTo ?? ''}
                          key={`${item.id}-to-${item.availableTo ?? ''}`}
                          aria-label={`${item.name} available until`}
                          onBlur={(event) => {
                            const value = event.target.value;
                            if (value !== (item.availableTo ?? '')) {
                              run(
                                () =>
                                  pos.updateMenuItem(item.id, {
                                    availableTo: value,
                                  }),
                                'Availability updated.'
                              );
                            }
                          }}
                        />
                      </div>
                      <div className="mt-1 flex gap-px">
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(
                          (label, day) => {
                            const days = item.availableDays ?? [];
                            const on = days.length === 0 || days.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                title={`Toggle ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day]}`}
                                aria-label={`${item.name} ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day]}`}
                                aria-pressed={on}
                                className={cx(
                                  'btn btn-xs h-5 min-h-0 w-5 px-0 text-[10px]',
                                  on ? 'btn-neutral' : 'btn-ghost opacity-40'
                                )}
                                onClick={() => {
                                  const current = item.availableDays ?? [];
                                  const base =
                                    current.length === 0
                                      ? [0, 1, 2, 3, 4, 5, 6]
                                      : current;
                                  const next = base.includes(day)
                                    ? base.filter((d) => d !== day)
                                    : [...base, day].sort((a, b) => a - b);
                                  run(
                                    () =>
                                      pos.updateMenuItem(item.id, {
                                        availableDays:
                                          next.length === 7 ? undefined : next,
                                      }),
                                    'Weekday availability updated.'
                                  );
                                }}>
                                {label}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </td>
                    <td className="text-xs">
                      {item.recipe.length > 0
                        ? item.recipe
                            .map((line) => {
                              const ingredient = data.ingredients.find(
                                (candidate) =>
                                  candidate.id === line.ingredientId
                              );
                              return `${ingredient?.name ?? line.ingredientId} ${line.quantity}`;
                            })
                            .join(' · ')
                        : '—'}
                    </td>
                    <td>
                      <span
                        className={cx(
                          'badge badge-sm',
                          item.active ? 'badge-success' : 'badge-neutral'
                        )}>
                        {item.active ? 'active' : 'inactive'}
                      </span>
                      {item.soldOut ? (
                        <span className="badge badge-sm badge-error ml-1">
                          86&apos;d
                        </span>
                      ) : null}
                    </td>
                    <td className="text-right">
                      <button
                        className="btn btn-ghost btn-xs mr-1"
                        aria-label={`Clone ${item.name}`}
                        onClick={() =>
                          run(() => {
                            pos.cloneMenuItem(item.id);
                          }, `${item.name} cloned.`)
                        }>
                        Clone
                      </button>
                      <button
                        className={cx(
                          'btn btn-xs mr-1',
                          item.soldOut ? 'btn-error btn-outline' : 'btn-ghost'
                        )}
                        aria-label={`Toggle sold out for ${item.name}`}
                        onClick={() =>
                          run(
                            () => pos.toggleSoldOut(item.id),
                            item.soldOut
                              ? `${item.name} back on sale.`
                              : `${item.name} marked 86 out.`
                          )
                        }>
                        {item.soldOut ? 'Un-86' : '86'}
                      </button>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() =>
                          run(
                            () =>
                              pos.updateMenuItem(item.id, {
                                active: !item.active,
                              }),
                            item.active ? 'Item disabled.' : 'Item enabled.'
                          )
                        }>
                        {item.active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    );
  }

  function renderOrdersScreen() {
    const inbox = data.onlineInbox ?? [];
    const pending = inbox.filter((entry) => entry.status === 'pending');
    const processed = inbox.filter((entry) => entry.status !== 'pending');
    const history = [...data.orders]
      .filter(
        (order) => order.status === 'completed' || order.status === 'cancelled'
      )
      .sort((a, b) => (b.closedAt ?? b.openedAt).localeCompare(a.closedAt ?? a.openedAt))
      .slice(0, 30);

    const submitPayload = (event: FormEvent) => {
      event.preventDefault();
      run(() => {
        pos.importOnlineOrder(onlinePayload);
        setOnlinePayload('');
      }, 'Online order imported to the review queue.');
    };

    return (
      <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-black">Delivery dispatch</h2>
            {(() => {
              const deliveries = data.orders
                .filter(
                  (order) =>
                    order.channel === 'delivery' &&
                    order.status !== 'cancelled' &&
                    order.status !== 'completed' &&
                    !order.deliveredAt
                )
                .sort((a, b) => a.openedAt.localeCompare(b.openedAt));
              if (deliveries.length === 0) {
                return (
                  <p className="text-base-content/50 mt-3 text-sm">
                    No active deliveries.
                  </p>
                );
              }
              return (
                <div className="mt-3 space-y-3">
                  {deliveries.map((order) => (
                    <article
                      key={order.id}
                      className="border-base-300 rounded-xl border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-sm font-bold">
                          {order.number}
                        </p>
                        <span
                          className={cx(
                            'badge badge-sm',
                            order.dispatchedAt
                              ? 'badge-info'
                              : 'badge-warning'
                          )}>
                          {order.dispatchedAt ? 'out for delivery' : 'pending'}
                        </span>
                      </div>
                      <p className="text-base-content/60 mt-1 text-xs">
                        {order.deliveryAddress ?? '—'}
                        {order.deliveryPhone ? ` · ${order.deliveryPhone}` : ''}
                      </p>
                      {order.dispatchedAt ? (
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-base-content/50 text-xs">
                            {order.driverName} · out{' '}
                            {Math.max(
                              0,
                              Math.round(
                                (now.getTime() -
                                  new Date(order.dispatchedAt).getTime()) /
                                  60000
                              )
                            )}{' '}
                            min
                          </span>
                          <button
                            type="button"
                            className="btn btn-success btn-xs"
                            onClick={() =>
                              run(
                                () => pos.markDelivered(order.id),
                                'Marked delivered.'
                              )
                            }>
                            Delivered
                          </button>
                        </div>
                      ) : (
                        <form
                          className="mt-2 flex items-center gap-2"
                          onSubmit={(event) => {
                            event.preventDefault();
                            const input = event.currentTarget.elements.namedItem(
                              `driver-${order.id}`
                            ) as HTMLInputElement;
                            run(
                              () => pos.dispatchDelivery(order.id, input.value),
                              'Dispatched.'
                            );
                          }}>
                          <input
                            className="input input-bordered input-xs flex-1"
                            placeholder="Driver name"
                            aria-label={`Driver for ${order.number}`}
                            name={`driver-${order.id}`}
                          />
                          <button className="btn btn-primary btn-xs" type="submit">
                            Dispatch
                          </button>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Menu sync export</h2>
            <p className="text-base-content/50 mt-1 text-xs">
              Aggregator-facing menu payload: categories, items, channel
              pricing, allergens and modifier groups — upload it to delivery
              platforms when the menu changes.
            </p>
            <button
              className="btn btn-outline btn-sm mt-3"
              onClick={() => {
                const payload = buildMenuSyncPayload(
                  data,
                  new Date().toISOString()
                );
                const blob = new Blob([JSON.stringify(payload, null, 2)], {
                  type: 'application/json',
                });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `open-pos-menu-sync-${new Date().toISOString().slice(0, 10)}.json`;
                link.click();
                URL.revokeObjectURL(url);
              }}>
              <PiDownloadSimple /> Download menu JSON
            </button>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Import online order</h2>
            <p className="text-base-content/50 mt-1 text-xs">
              Paste a webhook-style JSON payload from a delivery aggregator or
              the web ordering endpoint. Lines are matched to menu items by SKU
              during review.
            </p>
            <form className="mt-3 space-y-3" onSubmit={submitPayload}>
              <textarea
                className="textarea textarea-bordered h-36 w-full font-mono text-xs"
                placeholder={
                  '{\n  "channel": "foodHub",\n  "source": "GrabFood",\n  "customerName": "Linh",\n  "lines": [{ "sku": "CF-001", "quantity": 2 }]\n}'
                }
                value={onlinePayload}
                onChange={(event) => setOnlinePayload(event.target.value)}
              />
              <button
                className="btn btn-primary btn-sm"
                type="submit"
                disabled={!onlinePayload.trim()}>
                <PiUploadSimple /> Import for review
              </button>
            </form>
          </Card>
          {processed.length > 0 ? (
            <Card>
              <h2 className="text-lg font-black">Processed imports</h2>
              <div className="mt-3 space-y-2">
                {processed.slice(0, 8).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between text-sm">
                    <span>
                      {entry.source} · {entry.customerName || 'Guest'}
                    </span>
                    <span
                      className={cx(
                        'badge badge-sm',
                        entry.status === 'accepted'
                          ? 'badge-success'
                          : 'badge-neutral'
                      )}>
                      {entry.status}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">Review queue</h2>
              <div className="flex items-center gap-2">
                {(() => {
                  const acceptable = autoAcceptableInboxOrders(data);
                  if (acceptable.length === 0) return null;
                  return (
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() =>
                        run(() => {
                          for (const entry of acceptable) {
                            pos.acceptOnlineOrder(entry.id);
                          }
                        }, `Auto-accepted ${acceptable.length} order${acceptable.length === 1 ? '' : 's'}.`)
                      }>
                      Auto-accept {acceptable.length} clean
                    </button>
                  );
                })()}
                <span className="badge badge-neutral">{pending.length} pending</span>
              </div>
            </div>
            {pending.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="Review queue clear"
                  body="Online orders imported from aggregators or the web endpoint will appear here for staff review."
                />
              </div>
            ) : (
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {pending.map((entry) => (
                  <div
                    key={entry.id}
                    className="border-base-300 rounded-2xl border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="badge badge-outline badge-sm">
                          {entry.source}
                        </span>
                        <span className="badge badge-neutral badge-sm">
                          {CHANNEL_LABELS[entry.channel]}
                        </span>
                      </div>
                      <span className="text-base-content/45 font-mono text-xs">
                        {Math.max(
                          0,
                          Math.round(
                            (now.getTime() - new Date(entry.receivedAt).getTime()) /
                              60_000
                          )
                        )}
                        m ago
                      </span>
                    </div>
                    <p className="mt-2 font-bold">
                      {entry.customerName || 'Online guest'}
                    </p>
                    <ul className="text-base-content/60 mt-2 space-y-1 text-sm">
                      {entry.lines.map((line, index) => (
                        <li key={index} className="flex justify-between gap-2">
                          <span>
                            {line.quantity} ×{' '}
                            <span className="font-mono">{line.sku}</span>
                          </span>
                          {line.note ? (
                            <span className="text-base-content/40 text-xs italic">
                              {line.note}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    {entry.note ? (
                      <p className="text-base-content/50 mt-2 text-xs italic">
                        “{entry.note}”
                      </p>
                    ) : null}
                    <div className="mt-4 flex gap-2">
                      <button
                        className="btn btn-primary btn-sm flex-1"
                        onClick={() =>
                          run(() => {
                            const orderId = pos.acceptOnlineOrder(entry.id);
                            setSelectedOrderId(orderId);
                          }, 'Online order accepted into the register.')
                        }>
                        <PiCheck /> Accept
                      </button>
                      <div className="flex gap-1">
                        <select
                          className="select select-bordered select-xs"
                          aria-label={`Rejection reason for ${entry.customerName || 'order'}`}
                          value={rejectionReasons[entry.id] ?? 'outOfStock'}
                          onChange={(event) =>
                            setRejectionReasons((current) => ({
                              ...current,
                              [entry.id]: event.target.value,
                            }))
                          }>
                          <option value="outOfStock">Out of stock</option>
                          <option value="closingSoon">Closing soon</option>
                          <option value="suspicious">Suspicious order</option>
                          <option value="capacity">Kitchen at capacity</option>
                          <option value="other">Other</option>
                        </select>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            run(
                              () =>
                                pos.rejectOnlineOrder(
                                  entry.id,
                                  rejectionReasons[entry.id] ?? 'outOfStock'
                                ),
                              'Online order rejected.'
                            )
                          }>
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Order history</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="table-sm table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Channel</th>
                    <th>Closed</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((order) => {
                    const totals = calculateOrderTotals(order);
                    return (
                      <tr key={order.id}>
                        <td>
                          <div className="font-mono font-bold">
                            {order.number}
                          </div>
                          {order.source ? (
                            <div className="text-base-content/45 max-w-40 truncate text-xs">
                              {order.source}
                            </div>
                          ) : null}
                          {order.cancelReason ? (
                            <div className="text-error/70 max-w-40 truncate text-xs italic">
                              {order.cancelReason}
                            </div>
                          ) : null}
                          {(order.refunds ?? []).length > 0 ? (
                            <div className="text-warning max-w-40 text-xs">
                              Refunded{' '}
                              {formatVnd(
                                (order.refunds ?? []).reduce(
                                  (sum, refund) => sum + refund.amount,
                                  0
                                )
                              )}
                            </div>
                          ) : null}
                        </td>
                        <td>{CHANNEL_LABELS[order.channel]}</td>
                        <td className="font-mono text-xs">
                          {order.closedAt ? formatTime(order.closedAt) : '—'}
                        </td>
                        <td className="text-right font-mono">
                          {formatVnd(totals.total)}
                        </td>
                        <td>
                          <span
                            className={cx(
                              'badge badge-sm',
                              order.status === 'completed'
                                ? 'badge-success'
                                : 'badge-neutral'
                            )}>
                            {STATUS_LABELS[order.status]}
                          </span>
                        </td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <button
                              className="btn btn-ghost btn-xs"
                              aria-label={`Audit ${order.number}`}
                              onClick={() => setAuditOrderId(order.id)}>
                              Audit
                            </button>
                            {order.status === 'completed' ? (
                              <>
                                <button
                                  className="btn btn-ghost btn-xs"
                                  aria-label={`Rate ${order.number}`}
                                  onClick={() => setRatingOrderId(order.id)}>
                                  {order.rating ? `★${order.rating}` : 'Rate'}
                                </button>
                                <button
                                  className="btn btn-ghost btn-xs"
                                  onClick={() => setReceiptOrderId(order.id)}>
                                  <PiReceipt /> Reprint
                                </button>
                              <button
                                className="btn btn-ghost btn-xs"
                                onClick={() =>
                                  run(() => {
                                    const id = pos.duplicateOrder(order.id);
                                    setSelectedOrderId(id);
                                    setActiveModule('pos');
                                  }, `Repeated as a new check.`)
                                }>
                                Repeat
                              </button>
                              <button
                                className="btn btn-ghost btn-xs text-error"
                                onClick={() => {
                                  setRefundTargetId(order.id);
                                  setRefundQuantities({});
                                  setRefundNote('');
                                }}>
                                Refund
                              </button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {history.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="text-base-content/45 py-6 text-center">
                        No completed orders yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  function renderTablesScreen() {
    return (
      <div className="space-y-5">
        <Card>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              run(() => {
                pos.createTable({
                  label: tableLabel,
                  area: tableArea,
                  capacity: Number(tableCapacity),
                });
                setTableLabel('');
                setTableArea('');
              }, 'Table added to floor plan.');
            }}>
            <label className="form-control">
              <span className="label-text mb-1 text-xs font-bold">Label</span>
              <input
                className="input input-bordered input-sm w-24"
                placeholder="C1"
                value={tableLabel}
                onChange={(event) => setTableLabel(event.target.value)}
              />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 text-xs font-bold">Area</span>
              <input
                className="input input-bordered input-sm w-32"
                placeholder="Terrace"
                value={tableArea}
                onChange={(event) => setTableArea(event.target.value)}
              />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 text-xs font-bold">Seats</span>
              <input
                className="input input-bordered input-sm w-20"
                type="number"
                min="1"
                value={tableCapacity}
                onChange={(event) => setTableCapacity(event.target.value)}
              />
            </label>
            <button className="btn btn-primary btn-sm" type="submit">
              <PiPlus /> Add table
            </button>
          </form>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Waitlist</h2>
          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              run(() => {
                pos.addToWaitlist({
                  customerName: waitName,
                  phone: waitPhone,
                  partySize: Number(waitParty),
                  note: '',
                  quotedMinutes: waitQuote ? Number(waitQuote) : undefined,
                });
                setWaitName('');
                setWaitPhone('');
                setWaitParty('');
                setWaitQuote('');
              }, 'Party added to waitlist.');
            }}>
            <input
              className="input input-bordered input-sm w-36"
              placeholder="Customer name"
              aria-label="Waitlist customer name"
              value={waitName}
              onChange={(event) => setWaitName(event.target.value)}
            />
            <input
              className="input input-bordered input-sm w-32"
              placeholder="Phone"
              aria-label="Waitlist phone"
              value={waitPhone}
              onChange={(event) => setWaitPhone(event.target.value)}
            />
            <input
              className="input input-bordered input-sm w-20"
              type="number"
              min="1"
              placeholder="Party"
              aria-label="Waitlist party size"
              value={waitParty}
              onChange={(event) => setWaitParty(event.target.value)}
            />
            <input
              className="input input-bordered input-sm w-24"
              type="number"
              min="0"
              placeholder="Quote min"
              aria-label="Quoted wait minutes"
              value={waitQuote}
              onChange={(event) => setWaitQuote(event.target.value)}
            />
            <button className="btn btn-primary btn-sm" type="submit">
              <PiPlus /> Add party
            </button>
          </form>
          <div className="mt-4 space-y-2">
            {(data.waitlist ?? []).filter(
              (entry) => entry.status === 'waiting'
            ).length === 0 ? (
              <p className="text-base-content/50 text-sm">
                No parties waiting right now.
              </p>
            ) : null}
            {(data.waitlist ?? [])
              .filter((entry) => entry.status === 'waiting')
              .map((entry) => (
                <div
                  key={entry.id}
                  className="border-base-300 flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm">
                  <div className="min-w-40">
                    <p className="font-bold">
                      {entry.customerName}
                      <span className="text-base-content/45 ml-2 font-mono text-xs">
                        party of {entry.partySize}
                      </span>
                    </p>
                    <p className="text-base-content/50 text-xs">
                      {entry.phone || 'no phone'}
                      {entry.quotedMinutes != null
                        ? ` · quoted ${entry.quotedMinutes} min`
                        : ''}
                      {' · '}
                      {Math.max(
                        0,
                        Math.round(
                          (Date.now() - new Date(entry.addedAt).getTime()) /
                            60000
                        )
                      )}{' '}
                      min waiting
                    </p>
                  </div>
                  <select
                    className="select select-bordered select-xs"
                    aria-label={`Seat table for ${entry.customerName}`}
                    value={waitSeatTargets[entry.id] ?? ''}
                    onChange={(event) =>
                      setWaitSeatTargets((current) => ({
                        ...current,
                        [entry.id]: event.target.value,
                      }))
                    }>
                    <option value="">Table…</option>
                    {data.tables
                      .filter(
                        (table) =>
                          !table.activeOrderId &&
                          table.capacity >= entry.partySize
                      )
                      .map((table) => (
                        <option key={table.id} value={table.id}>
                          {table.label} · {table.capacity} seats
                        </option>
                      ))}
                  </select>
                  <button
                    className="btn btn-neutral btn-xs"
                    disabled={!waitSeatTargets[entry.id]}
                    onClick={() =>
                      run(() => {
                        const orderId = pos.seatWaitlistEntry(
                          entry.id,
                          waitSeatTargets[entry.id]
                        );
                        setSelectedOrderId(orderId);
                        setActiveModule('pos');
                      }, `${entry.customerName} seated.`)
                    }>
                    Seat
                  </button>
                  <button
                    className="btn btn-ghost btn-xs text-error/80"
                    onClick={() =>
                      run(
                        () => pos.cancelWaitlistEntry(entry.id),
                        'Party removed from waitlist.'
                      )
                    }>
                    Cancel
                  </button>
                </div>
              ))}
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black">Floor plan</h2>
              <p className="text-base-content/50 text-xs">
                Drag tables to arrange the room layout.
              </p>
            </div>
          </div>
          <div
            ref={floorRef}
            className="border-base-300 bg-base-200/40 relative mt-3 h-80 overflow-hidden rounded-2xl border"
            onPointerMove={(event) => {
              if (!floorDragId || !floorRef.current) return;
              const rect = floorRef.current.getBoundingClientRect();
              const posX = ((event.clientX - rect.left) / rect.width) * 100;
              const posY = ((event.clientY - rect.top) / rect.height) * 100;
              pos.moveTablePosition(floorDragId, posX, posY);
            }}
            onPointerUp={() => setFloorDragId(null)}
            onPointerLeave={() => setFloorDragId(null)}>
            {data.tables.map((table, index) => {
              const posX = table.posX ?? 8 + (index % 4) * 24;
              const posY = table.posY ?? 12 + Math.floor(index / 4) * 32;
              return (
                <button
                  key={table.id}
                  type="button"
                  className={cx(
                    'absolute flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 cursor-grab flex-col items-center justify-center rounded-2xl border-2 text-xs font-black shadow-sm select-none',
                    floorDragId === table.id ? 'cursor-grabbing z-10' : '',
                    table.status === 'available'
                      ? 'border-success/60 bg-base-100'
                      : table.status === 'seated' || table.status === 'ordering'
                        ? 'border-warning/70 bg-warning/15'
                        : 'border-info/60 bg-info/10'
                  )}
                  style={{ left: `${posX}%`, top: `${posY}%` }}
                  aria-label={`Table ${table.label} on floor plan`}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    setFloorDragId(table.id);
                  }}
                  onClick={() => {
                    const order = data.orders.find(
                      (candidate) => candidate.id === table.activeOrderId
                    );
                    if (order) {
                      setSelectedOrderId(order.id);
                      setActiveModule('pos');
                    }
                  }}>
                  <span>{table.label}</span>
                  <span className="text-base-content/50 text-[10px] font-normal">
                    {table.capacity} seats
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
        {(() => {
          const overtime = data.tables
            .map((table) => ({
              table,
              order: data.orders.find(
                (candidate) => candidate.id === table.activeOrderId
              ),
            }))
            .filter(
              (entry) =>
                entry.order &&
                seatingSeverity(seatingMinutes(entry.order, new Date())) !==
                  'normal'
            );
          if (overtime.length === 0) return null;
          return (
            <div className="alert alert-warning py-2 text-sm">
              <span>
                {overtime.length}{' '}
                {overtime.length === 1 ? 'table is' : 'tables are'} seating
                long:{' '}
                {overtime
                  .map(
                    (entry) =>
                      `${entry.table.label} (${seatingMinutes(entry.order!, new Date())}m)`
                  )
                  .join(', ')}
              </span>
            </div>
          );
        })()}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.tables.map((table) => {
            const order = data.orders.find(
              (candidate) => candidate.id === table.activeOrderId
            );
            return (
              <Card key={table.id}>
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-black">{table.label}</h2>
                    <p className="text-base-content/50 text-sm">
                      {table.area} · {table.capacity} seats
                    </p>
                  </div>
                  <span className={cx('badge', tableBadgeClass(table.status))}>
                    {table.status}
                  </span>
                </div>
                <div className="mt-4 min-h-12 text-sm">
                  {order ? (
                    <>
                      <p className="font-mono font-bold">{order.number}</p>
                      <p className="text-base-content/50">
                        {order.lines.length} item lines ·{' '}
                        {formatVnd(calculateOrderTotals(order).total)}
                      </p>
                      {(() => {
                        const minutes = seatingMinutes(order, new Date());
                        const severity = seatingSeverity(minutes);
                        return (
                          <p
                            className={cx(
                              'mt-0.5 text-xs font-bold',
                              severity === 'critical'
                                ? 'text-error'
                                : severity === 'warning'
                                  ? 'text-warning'
                                  : 'text-base-content/50'
                            )}>
                            occupied {minutes} min
                            {severity !== 'normal'
                              ? severity === 'critical'
                                ? ' — very long seating'
                                : ' — long seating'
                              : ''}
                          </p>
                        );
                      })()}
                    </>
                  ) : (
                    <p className="text-base-content/45">Ready for seating</p>
                  )}
                </div>
                {order ? (
                  <button
                    className="btn btn-outline btn-sm mt-4"
                    onClick={() => {
                      setSelectedOrderId(order.id);
                      setActiveModule('pos');
                    }}>
                    Open check
                  </button>
                ) : null}
              </Card>
            );
          })}
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-black">Merge checks</h2>
            <p className="text-base-content/55 text-sm">
              Move all lines from a source check into a target check, useful
              when combining tables.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <select
                className="select select-bordered select-sm"
                value={sourceId}
                onChange={(event) => setSourceId(event.target.value)}>
                <option value="">Source order</option>
                {openOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.number}
                  </option>
                ))}
              </select>
              <select
                className="select select-bordered select-sm"
                value={targetId}
                onChange={(event) => setTargetId(event.target.value)}>
                <option value="">Target order</option>
                {openOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.number}
                  </option>
                ))}
              </select>
            </div>
            <button
              className="btn btn-primary btn-sm mt-4"
              disabled={!sourceId || !targetId}
              onClick={() =>
                run(() => pos.mergeOrders(sourceId, targetId), 'Checks merged.')
              }>
              Merge
            </button>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Transfer table</h2>
            <p className="text-base-content/55 text-sm">
              Move a check to another free table while preserving kitchen
              status.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <select
                className="select select-bordered select-sm"
                value={transferOrderId}
                onChange={(event) => setTransferOrderId(event.target.value)}>
                <option value="">Order</option>
                {openOrders
                  .filter((order) => order.tableId)
                  .map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.number}
                    </option>
                  ))}
              </select>
              <select
                className="select select-bordered select-sm"
                value={transferTableId}
                onChange={(event) => setTransferTableId(event.target.value)}>
                <option value="">Destination table</option>
                {data.tables
                  .filter((table) => !table.activeOrderId)
                  .map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.label}
                    </option>
                  ))}
              </select>
            </div>
            <button
              className="btn btn-primary btn-sm mt-4"
              disabled={!transferOrderId || !transferTableId}
              onClick={() =>
                run(
                  () => pos.transferOrder(transferOrderId, transferTableId),
                  'Order transferred.'
                )
              }>
              Transfer
            </button>
          </Card>
        </div>
      </div>
    );
  }

  function renderKitchenScreen() {
    const items = openKitchenLines(data.orders);
    const allStations: KitchenStation[] = [
      'hotKitchen',
      'coldKitchen',
      'bar',
      'pass',
    ];
    const stations = stationFilter === 'all' ? allStations : [stationFilter];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', ...allStations] as const).map((station) => (
            <button
              key={station}
              className={cx(
                'btn btn-sm',
                stationFilter === station ? 'btn-neutral' : 'btn-ghost'
              )}
              onClick={() => changeStationFilter(station)}>
              {station === 'all' ? 'All stations' : stationLabel(station)}
            </button>
          ))}
          <button
            className={cx(
              'btn btn-sm ml-auto',
              kitchenSound ? 'btn-neutral' : 'btn-ghost'
            )}
            aria-label="Toggle kitchen sound"
            onClick={() => {
              setKitchenSound((on) => {
                const next = !on;
                window.localStorage.setItem(
                  'open-pos.kitchen-sound',
                  next ? 'on' : 'off'
                );
                if (next) playTicketAlert();
                return next;
              });
            }}>
            {kitchenSound ? 'Sound on' : 'Sound off'}
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() =>
              run(
                () =>
                  pos.bumpReadyLines(
                    stationFilter === 'all' ? undefined : stationFilter
                  ),
                'Bumped ready items to served.'
              )
            }>
            <PiCheck /> Bump all ready
          </button>
        </div>
        {(() => {
          const counts = kitchenAllDayCounts(data.orders).filter(
            (entry) =>
              stationFilter === 'all' || entry.station === stationFilter
          );
          if (counts.length === 0) return null;
          return (
            <div className="border-base-300 flex flex-wrap items-center gap-2 rounded-xl border border-dashed px-3 py-2">
              <span className="text-xs font-black uppercase tracking-wide">
                All day
              </span>
              {counts.map((entry) => (
                <span
                  key={`${entry.station}-${entry.name}`}
                  className="badge badge-outline font-mono">
                  {entry.quantity} × {entry.name}
                  {stationFilter === 'all'
                    ? ` · ${stationLabel(entry.station as KitchenStation)}`
                    : ''}
                </span>
              ))}
            </div>
          );
        })()}
        <div className="grid gap-5 xl:grid-cols-4">
          {stations.map((station) => {
            const stationItems = items.filter(
              (item) => item.line.station === station
            );
            return (
              <Card key={station}>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-black">
                    {stationLabel(station)}
                  </h2>
                  <div className="flex items-center gap-1">
                    <button
                      className="btn btn-ghost btn-xs"
                      title="Bump all ready in this station"
                      onClick={() =>
                        run(
                          () => pos.bumpReadyLines(station),
                          'Station bumped.'
                        )
                      }>
                      <PiCheck />
                    </button>
                    <span className="badge badge-neutral">
                      {stationItems.length}
                    </span>
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  {stationItems.map(({ order, line }) => (
                    <article
                      key={line.id}
                      className="border-base-300 rounded-xl border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold">
                            {line.quantity} × {line.name}
                            {line.course ? (
                              <span className="badge badge-info badge-xs ml-1">
                                c{line.course}
                              </span>
                            ) : null}
                            {(
                              data.menuItems.find(
                                (item) => item.id === line.menuItemId
                              )?.allergens ?? []
                            ).map((allergen) => (
                              <span
                                key={allergen}
                                className="badge badge-error badge-xs ml-1 uppercase"
                              >
                                {allergen}
                              </span>
                            ))}
                          </p>
                          <p className="text-base-content/50 font-mono text-xs">
                            {order.number} · {formatTime(order.openedAt)}
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs ml-1"
                              title="Reprint kitchen ticket"
                              aria-label={`Reprint ticket ${order.number}`}
                              onClick={() => setTicketOrderId(order.id)}>
                              <PiPrinter />
                            </button>
                          </p>
                          {(() => {
                            const minutes = lineAgeMinutes(line, order, now);
                            const target = data.menuItems.find(
                              (item) => item.id === line.menuItemId
                            )?.targetPrepMinutes;
                            const age = kitchenAgeClass(minutes, target);
                            const estimate = target ?? 8;
                            const readyAt = line.sentAt
                              ? new Date(
                                  new Date(line.sentAt).getTime() +
                                    estimate * 60000
                                )
                              : null;
                            return (
                              <>
                                <span
                                  className={cx(
                                    'badge badge-sm mt-1',
                                    age === 'late'
                                      ? 'badge-error'
                                      : age === 'aging'
                                        ? 'badge-warning'
                                        : 'badge-ghost'
                                  )}>
                                  {minutes} min
                                </span>
                                {readyAt &&
                                (line.status === 'sent' ||
                                  line.status === 'preparing') ? (
                                  <span className="text-base-content/45 ml-1 font-mono text-xs">
                                    ready ~{formatTime(readyAt.toISOString())}
                                  </span>
                                ) : null}
                              </>
                            );
                          })()}
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={cx(
                              'badge badge-sm',
                              lineBadgeClass(line.status)
                            )}>
                            {line.status}
                          </span>
                          {order.rush ? (
                            <span className="badge badge-error badge-sm">
                              RUSH
                            </span>
                          ) : null}
                        </div>
                      </div>
                      {line.note ? (
                        <p className="text-base-content/60 mt-2 text-xs">
                          Note: {line.note}
                        </p>
                      ) : null}
                      <div className="mt-3 flex gap-2">
                        <button
                          className="btn btn-primary btn-xs"
                          disabled={
                            !nextLineStatus(line.status) ||
                            line.status === 'queued'
                          }
                          onClick={() =>
                            run(() => pos.advanceLine(order.id, line.id))
                          }>
                          <PiCheck /> {nextLineStatus(line.status) ?? 'done'}
                        </button>
                        <button
                          className="btn btn-ghost btn-xs text-error"
                          disabled={line.status !== 'sent'}
                          onClick={() =>
                            run(() => pos.cancelLine(order.id, line.id))
                          }>
                          Cancel
                        </button>
                      </div>
                    </article>
                  ))}
                  {stationItems.length === 0 ? (
                    <div className="border-base-300 rounded-xl border border-dashed py-8 text-center">
                      <p className="text-base-content/45 text-sm">
                        No open production work
                      </p>
                    </div>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  function renderInventoryScreen() {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      run(
        () =>
          pos.receiveStock(
            inventoryIngredientId,
            Number(inventoryQuantity),
            Number(inventoryUnitCost),
            inventoryNote,
            inventoryExpiry || undefined
          ),
        'Stock received.'
      );
      setInventoryQuantity('');
      setInventoryNote('');
      setInventoryExpiry('');
    };
    return (
      <>
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <Card>
            <h2 className="text-lg font-black">Ingredient stock</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="table-sm table">
              <thead>
                <tr>
                  <th>Ingredient</th>
                  <th>Unit</th>
                  <th className="text-right">On hand</th>
                  <th className="text-right">Reorder</th>
                  <th className="text-right">Unit cost</th>
                  <th>Expiry</th>
                  <th>Supplier</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.ingredients.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="font-bold">{item.name}</div>
                      <div className="text-base-content/45 font-mono text-xs">
                        {item.sku}
                      </div>
                    </td>
                    <td>{item.unit}</td>
                    <td className="text-right font-mono">
                      {item.onHand.toLocaleString('vi-VN')}
                    </td>
                    <td className="text-right font-mono">
                      {item.reorderPoint.toLocaleString('vi-VN')}
                    </td>
                    <td className="text-right font-mono">
                      {formatVnd(item.unitCost)}
                    </td>
                    <td>
                      {item.expiryDate ?? '—'}
                      {(() => {
                        const state = expiryState(item.expiryDate);
                        if (state === 'expired') {
                          return (
                            <span className="badge badge-error badge-sm ml-1">
                              expired
                            </span>
                          );
                        }
                        if (state === 'expiring') {
                          return (
                            <span className="badge badge-warning badge-sm ml-1">
                              ≤7 days
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </td>
                    <td>
                      <select
                        className="select select-bordered select-xs w-28"
                        aria-label={`${item.name} preferred supplier`}
                        value={item.supplierId ?? ''}
                        onChange={(event) =>
                          run(
                            () =>
                              pos.updateIngredient(item.id, {
                                supplierId: event.target.value || undefined,
                              }),
                            'Supplier link updated.'
                          )
                        }>
                        <option value="">—</option>
                        {(data.suppliers ?? [])
                          .filter((supplier) => supplier.active)
                          .map((supplier) => (
                            <option key={supplier.id} value={supplier.id}>
                              {supplier.name}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td>
                      {item.onHand <= item.reorderPoint ? (
                        <span className="badge badge-warning badge-sm">
                          low
                        </span>
                      ) : (
                        <span className="badge badge-success badge-sm">ok</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-black">Receive stock</h2>
            <form className="mt-4 space-y-3" onSubmit={submit}>
              <select
                className="select select-bordered select-sm w-full"
                value={inventoryIngredientId}
                onChange={(event) =>
                  setInventoryIngredientId(event.target.value)
                }>
                {data.ingredients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <input
                className="input input-bordered input-sm w-full"
                type="number"
                min="0"
                placeholder="Quantity"
                value={inventoryQuantity}
                onChange={(event) => setInventoryQuantity(event.target.value)}
              />
              <input
                className="input input-bordered input-sm w-full"
                type="number"
                min="0"
                placeholder="Unit cost"
                value={inventoryUnitCost}
                onChange={(event) => setInventoryUnitCost(event.target.value)}
              />
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Supplier note"
                value={inventoryNote}
                onChange={(event) => setInventoryNote(event.target.value)}
              />
              <input
                className="input input-bordered input-sm w-full"
                type="date"
                aria-label="Batch expiry date"
                title="Batch expiry (optional)"
                value={inventoryExpiry}
                onChange={(event) => setInventoryExpiry(event.target.value)}
              />
              <button className="btn btn-primary btn-sm w-full" type="submit">
                Receive
              </button>
            </form>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Record waste</h2>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(() => {
                  pos.recordWaste(
                    wasteIngredientId,
                    Number(wasteQuantity),
                    wasteNote,
                    wasteReason
                  );
                  setWasteQuantity('');
                  setWasteNote('');
                }, 'Waste recorded.');
              }}>
              <select
                className="select select-bordered select-sm w-full"
                value={wasteIngredientId}
                onChange={(event) => setWasteIngredientId(event.target.value)}>
                {data.ingredients.map((ingredient) => (
                  <option key={ingredient.id} value={ingredient.id}>
                    {ingredient.name} · {ingredient.onHand} {ingredient.unit}
                  </option>
                ))}
              </select>
              <input
                className="input input-bordered input-sm w-full"
                type="number"
                min="0"
                placeholder="Wasted quantity"
                value={wasteQuantity}
                onChange={(event) => setWasteQuantity(event.target.value)}
              />
              <select
                className="select select-bordered select-sm w-full"
                aria-label="Waste reason"
                value={wasteReason}
                onChange={(event) => setWasteReason(event.target.value)}>
                <option value="spoilage">Spoilage</option>
                <option value="prepError">Prep error</option>
                <option value="overproduction">Overproduction</option>
                <option value="customerReturn">Customer return</option>
                <option value="contamination">Contamination</option>
                <option value="other">Other</option>
              </select>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Note (optional detail)"
                value={wasteNote}
                onChange={(event) => setWasteNote(event.target.value)}
              />
              <button className="btn btn-outline btn-sm w-full" type="submit">
                Record waste
              </button>
            </form>
          </Card>
                    <Card>
            <h2 className="text-lg font-black">Transfer stock</h2>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  () =>
                    pos.recordTransfer({
                      ingredientId:
                        transferIngredientId || data.ingredients[0]?.id || '',
                      direction: transferDirection,
                      quantity: Number(transferQuantity),
                      location: transferLocation,
                      note: transferNote,
                    }),
                  'Transfer recorded.'
                );
                setTransferQuantity('');
                setTransferLocation('');
                setTransferNote('');
              }}>
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="select select-bordered select-sm"
                  aria-label="Transfer direction"
                  value={transferDirection}
                  onChange={(event) =>
                    setTransferDirection(event.target.value as 'in' | 'out')
                  }>
                  <option value="out">Transfer out</option>
                  <option value="in">Transfer in</option>
                </select>
                <input
                  className="input input-bordered input-sm"
                  type="number"
                  min="0"
                  placeholder="Quantity"
                  value={transferQuantity}
                  onChange={(event) => setTransferQuantity(event.target.value)}
                />
              </div>
              <select
                className="select select-bordered select-sm w-full"
                aria-label="Transfer ingredient"
                value={transferIngredientId || data.ingredients[0]?.id || ''}
                onChange={(event) => setTransferIngredientId(event.target.value)}>
                {data.ingredients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.onHand} {item.unit})
                  </option>
                ))}
              </select>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Other location or branch"
                value={transferLocation}
                onChange={(event) => setTransferLocation(event.target.value)}
              />
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Note (optional)"
                value={transferNote}
                onChange={(event) => setTransferNote(event.target.value)}
              />
              <button className="btn btn-primary btn-sm w-full" type="submit">
                Record transfer
              </button>
            </form>
          </Card>
          <Card>

            <h2 className="text-lg font-black">Stock count</h2>
            <p className="text-base-content/55 mt-1 text-xs">
              Enter the physically counted quantity; the adjustment delta is
              recorded as a movement.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(() => {
                  pos.countStock(
                    countIngredientId,
                    Number(countQuantity),
                    countNote
                  );
                  setCountQuantity('');
                  setCountNote('');
                }, 'Stock count applied.');
              }}>
              <select
                className="select select-bordered select-sm w-full"
                value={countIngredientId}
                onChange={(event) => setCountIngredientId(event.target.value)}>
                {data.ingredients.map((ingredient) => (
                  <option key={ingredient.id} value={ingredient.id}>
                    {ingredient.name} · system {ingredient.onHand}{' '}
                    {ingredient.unit}
                  </option>
                ))}
              </select>
              <input
                className="input input-bordered input-sm w-full"
                type="number"
                min="0"
                placeholder="Counted quantity"
                value={countQuantity}
                onChange={(event) => setCountQuantity(event.target.value)}
              />
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Count note"
                value={countNote}
                onChange={(event) => setCountNote(event.target.value)}
              />
              <button className="btn btn-outline btn-sm w-full" type="submit">
                Apply count
              </button>
            </form>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Batch production</h2>
            <p className="text-base-content/55 mt-1 text-xs">
              Convert raw ingredients into prepped stock — broth, sauces,
              marinades — one movement set per batch.
            </p>
            <div className="mt-3 space-y-2">
              {(data.productionRecipes ?? []).map((recipe) => {
                const output = data.ingredients.find(
                  (item) => item.id === recipe.outputIngredientId
                );
                return (
                  <div
                    key={recipe.id}
                    className="border-base-300 rounded-lg border px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold">{recipe.name}</p>
                        <p className="text-base-content/50 text-xs">
                          yields {recipe.outputQuantity} {output?.unit ?? ''}{' '}
                          {output?.name ?? ''} ·{' '}
                          {recipe.inputs
                            .map((input) => {
                              const ingredient = data.ingredients.find(
                                (item) => item.id === input.ingredientId
                              );
                              return `${input.quantity} ${ingredient?.unit ?? ''} ${ingredient?.name ?? '?'}`;
                            })
                            .join(' + ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          className="btn btn-neutral btn-xs"
                          onClick={() =>
                            run(
                              () => pos.produceBatch(recipe.id, 1),
                              `Produced one batch of ${recipe.name}.`
                            )
                          }>
                          Produce ×1
                        </button>
                        <button
                          className="btn btn-ghost btn-xs"
                          aria-label={`Remove recipe ${recipe.name}`}
                          onClick={() =>
                            run(
                              () => pos.removeProductionRecipe(recipe.id),
                              'Production recipe removed.'
                            )
                          }>
                          ×
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {(data.productionRecipes ?? []).length === 0 ? (
                <p className="text-base-content/40 text-sm">
                  No production recipes yet.
                </p>
              ) : null}
            </div>
            <form
              className="border-base-300 mt-3 space-y-2 border-t border-dashed pt-3"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const inputs = productionInputs
                  .filter(
                    (row) => row.ingredientId && Number(row.quantity) > 0
                  )
                  .map((row) => ({
                    ingredientId: row.ingredientId,
                    quantity: Number(row.quantity),
                  }));
                run(() => {
                  pos.upsertProductionRecipe({
                    name: String(form.get('recipeName') ?? ''),
                    outputIngredientId: String(form.get('outputIngredient') ?? ''),
                    outputQuantity: Number(form.get('outputQuantity') ?? 0),
                    inputs,
                  });
                  setProductionInputs([{ ingredientId: '', quantity: '' }]);
                }, 'Production recipe saved.');
                event.currentTarget.reset();
              }}>
              <input
                className="input input-bordered input-xs w-full"
                name="recipeName"
                placeholder="Recipe name — phở broth, house dressing..."
                aria-label="Recipe name"
                required
              />
              <div className="flex gap-1">
                <select
                  className="select select-bordered select-xs flex-1"
                  name="outputIngredient"
                  aria-label="Output ingredient"
                  required>
                  <option value="">Output ingredient…</option>
                  {data.ingredients.map((ingredient) => (
                    <option key={ingredient.id} value={ingredient.id}>
                      {ingredient.name} ({ingredient.unit})
                    </option>
                  ))}
                </select>
                <input
                  className="input input-bordered input-xs w-20 text-right font-mono"
                  name="outputQuantity"
                  type="number"
                  min="1"
                  step="any"
                  placeholder="Yield"
                  aria-label="Output quantity"
                  required
                />
              </div>
              {productionInputs.map((row, index) => (
                <div key={index} className="flex gap-1">
                  <select
                    className="select select-bordered select-xs flex-1"
                    aria-label={`Input ingredient ${index + 1}`}
                    value={row.ingredientId}
                    onChange={(event) =>
                      setProductionInputs((current) =>
                        current.map((entry, i) =>
                          i === index
                            ? { ...entry, ingredientId: event.target.value }
                            : entry
                        )
                      )
                    }>
                    <option value="">Input ingredient…</option>
                    {data.ingredients.map((ingredient) => (
                      <option key={ingredient.id} value={ingredient.id}>
                        {ingredient.name} ({ingredient.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    className="input input-bordered input-xs w-20 text-right font-mono"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Qty"
                    aria-label={`Input quantity ${index + 1}`}
                    value={row.quantity}
                    onChange={(event) =>
                      setProductionInputs((current) =>
                        current.map((entry, i) =>
                          i === index
                            ? { ...entry, quantity: event.target.value }
                            : entry
                        )
                      )
                    }
                  />
                </div>
              ))}
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() =>
                    setProductionInputs((current) => [
                      ...current,
                      { ingredientId: '', quantity: '' },
                    ])
                  }>
                  + input
                </button>
                <button className="btn btn-outline btn-xs flex-1" type="submit">
                  Save recipe
                </button>
              </div>
            </form>
          </Card>
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-black">Stocktake sheet</h2>
                <p className="text-base-content/55 mt-1 text-xs">
                  Count the whole inventory in one pass — all variances commit
                  together under one reference.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setStocktakeOpen((open) => !open);
                  setStocktakeCounts({});
                }}>
                {stocktakeOpen ? 'Close sheet' : 'Open sheet'}
              </button>
            </div>
            {stocktakeOpen ? (
              <form
                className="mt-4 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(() => {
                    const entries = data.ingredients
                      .filter(
                        (ingredient) =>
                          (stocktakeCounts[ingredient.id] ?? '') !== ''
                      )
                      .map((ingredient) => ({
                        ingredientId: ingredient.id,
                        counted: Number(stocktakeCounts[ingredient.id]),
                      }));
                    if (entries.length === 0) {
                      throw new Error('Enter at least one counted quantity.');
                    }
                    const adjusted = pos.recordStocktake(
                      entries,
                      stocktakeNote
                    );
                    setStocktakeCounts({});
                    setStocktakeNote('');
                    setStocktakeOpen(false);
                    return adjusted;
                  }, 'Stocktake committed.');
                }}>
                <div className="max-h-80 overflow-y-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Ingredient</th>
                        <th className="text-right">System</th>
                        <th className="text-right">Counted</th>
                        <th className="text-right">Variance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.ingredients.map((ingredient) => {
                        const raw = stocktakeCounts[ingredient.id] ?? '';
                        const counted = raw === '' ? null : Number(raw);
                        const variance =
                          counted === null ? null : counted - ingredient.onHand;
                        return (
                          <tr key={ingredient.id}>
                            <td>
                              {ingredient.name}
                              <span className="text-base-content/40 ml-1 font-mono text-xs">
                                {ingredient.unit}
                              </span>
                            </td>
                            <td className="text-right font-mono">
                              {ingredient.onHand.toLocaleString('vi-VN')}
                            </td>
                            <td className="text-right">
                              <input
                                className="input input-bordered input-xs w-20 text-right font-mono"
                                type="number"
                                min="0"
                                aria-label={`${ingredient.name} counted`}
                                value={raw}
                                onChange={(event) =>
                                  setStocktakeCounts((current) => ({
                                    ...current,
                                    [ingredient.id]: event.target.value,
                                  }))
                                }
                              />
                            </td>
                            <td className="text-right font-mono">
                              {variance === null || variance === 0 ? (
                                <span className="text-base-content/40">—</span>
                              ) : (
                                <span
                                  className={cx(
                                    'badge badge-sm',
                                    variance > 0
                                      ? 'badge-success'
                                      : 'badge-error'
                                  )}>
                                  {variance > 0 ? '+' : ''}
                                  {variance.toLocaleString('vi-VN')}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <input
                  className="input input-bordered input-sm w-full"
                  placeholder="Stocktake note (optional)"
                  aria-label="Stocktake note"
                  value={stocktakeNote}
                  onChange={(event) => setStocktakeNote(event.target.value)}
                />
                <button className="btn btn-primary btn-sm w-full" type="submit">
                  Commit stocktake
                </button>
              </form>
            ) : null}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Expiry value at risk</h2>
            {(() => {
              const rows = expiryValueReport(data, now);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-3 text-sm">
                    Nothing expiring within 30 days.
                  </p>
                );
              }
              const totalValue = rows.reduce((sum, row) => sum + row.value, 0);
              return (
                <>
                  <p className="mt-2 text-sm">
                    <span className="font-mono font-bold text-error">
                      {formatVnd(totalValue)}
                    </span>{' '}
                    of stock expiring within 30 days
                  </p>
                  <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                    {rows.map((row) => (
                      <div
                        key={row.ingredientId}
                        className="border-base-300 flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
                        <div>
                          <p className="text-sm font-bold">{row.name}</p>
                          <p className="text-base-content/50 font-mono text-xs">
                            {row.onHand.toLocaleString('vi-VN')} {row.unit} ·{' '}
                            {formatVnd(row.value)}
                          </p>
                        </div>
                        <span
                          className={cx(
                            'badge badge-sm',
                            row.state === 'expired'
                              ? 'badge-error'
                              : row.state === 'critical'
                                ? 'badge-warning'
                                : 'badge-ghost'
                          )}>
                          {row.daysUntilExpiry < 0
                            ? `expired ${-row.daysUntilExpiry}d ago`
                            : `${row.daysUntilExpiry}d left`}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Recent movements</h2>
            <div className="mt-3 max-h-72 space-y-3 overflow-y-auto">
              {data.stockMovements.slice(0, 12).map((movement) => {
                const ingredient = data.ingredients.find(
                  (item) => item.id === movement.ingredientId
                );
                return (
                  <div key={movement.id} className="text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="font-bold">
                        {ingredient?.name ?? movement.ingredientId}
                      </span>
                      <span className="font-mono">{movement.quantity}</span>
                    </div>
                    <p className="text-base-content/45 text-xs">
                      {movement.type} · {movement.reference} ·{' '}
                      {formatTime(movement.createdAt)}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
      <Card className="mt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">Movement ledger</h2>
          <span className="badge badge-neutral">
            {data.stockMovements.length} movements
          </span>
        </div>
        <p className="text-base-content/55 mt-1 text-sm">
          Immutable audit trail of purchases, recipe usage, waste, counts and
          adjustments. Newest first.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="table-sm table">
            <thead>
              <tr>
                <th>When</th>
                <th>Ingredient</th>
                <th>Type</th>
                <th className="text-right">Quantity</th>
                <th>Reference</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {data.stockMovements.slice(0, 50).map((movement) => {
                const ingredient = data.ingredients.find(
                  (candidate) => candidate.id === movement.ingredientId
                );
                return (
                  <tr key={movement.id}>
                    <td className="font-mono text-xs whitespace-nowrap">
                      {formatTime(movement.createdAt)}
                    </td>
                    <td className="font-bold">
                      {ingredient?.name ?? movement.ingredientId}
                      <span className="text-base-content/45 ml-1 font-mono text-xs font-normal">
                        {ingredient?.unit ?? ''}
                      </span>
                    </td>
                    <td>
                      <span
                        className={cx(
                          'badge badge-sm',
                          movement.type === 'purchase' ||
                            movement.type === 'transferIn'
                            ? 'badge-success'
                            : movement.type === 'usage'
                              ? 'badge-neutral'
                              : movement.type === 'waste'
                                ? 'badge-error'
                                : 'badge-warning'
                        )}>
                        {movement.type}
                      </span>
                    </td>
                    <td className="text-right font-mono">
                      {movement.quantity > 0 ? '+' : ''}
                      {movement.quantity.toLocaleString('vi-VN')}
                    </td>
                    <td className="font-mono text-xs">
                      {movement.reference || '—'}
                    </td>
                    <td className="text-base-content/55 max-w-52 truncate text-xs">
                      {movement.note || '—'}
                    </td>
                  </tr>
                );
              })}
              {data.stockMovements.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="text-base-content/45 py-6 text-center">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
      </>
    );
  }

  function renderCustomersScreen() {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      run(
        () =>
          pos.createCustomer({
            name: customerName,
            phone: customerPhone,
            note: customerNote,
          }),
        'Customer profile created.'
      );
      setCustomerName('');
      setCustomerPhone('');
      setCustomerNote('');
    };

    return (
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <Card>
          <h2 className="text-lg font-black">New customer</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Capture a profile once, then attach it at the register for loyalty
            and recognition.
          </p>
          <form className="mt-4 space-y-3" onSubmit={submit}>
            <input
              className="input input-bordered input-sm w-full"
              placeholder="Customer name"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />
            <input
              className="input input-bordered input-sm w-full"
              placeholder="Phone"
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
            />
            <textarea
              className="textarea textarea-bordered w-full"
              placeholder="Preferences, allergy or delivery note"
              value={customerNote}
              onChange={(event) => setCustomerNote(event.target.value)}
            />
            <button className="btn btn-primary btn-sm w-full" type="submit">
              Create customer
            </button>
          </form>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Gift cards</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Issue stored-value cards, redeem them at the register.
          </p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              try {
                const code = pos.issueGiftCard(Number(form.get('amount')));
                setNotice({
                  kind: 'success',
                  text: `Gift card ${code} issued.`,
                });
                event.currentTarget.reset();
              } catch (error) {
                setNotice({
                  kind: 'error',
                  text:
                    error instanceof Error ? error.message : 'Issue failed.',
                });
              }
            }}>
            <input
              className="input input-bordered input-sm w-full text-right font-mono"
              name="amount"
              type="number"
              min="1000"
              step="1000"
              placeholder="Balance đ"
              aria-label="Gift card balance"
              required
            />
            <button className="btn btn-neutral btn-sm" type="submit">
              <PiPlus /> Issue
            </button>
          </form>
          <div className="mt-3 max-h-44 space-y-1 overflow-y-auto">
            {(data.giftCards ?? []).map((card) => (
              <div
                key={card.id}
                className="flex items-center justify-between text-sm">
                <span className="font-mono font-bold">{card.code}</span>
                <span
                  className={cx(
                    'font-mono',
                    card.balance === 0
                      ? 'text-base-content/40 line-through'
                      : 'font-bold'
                  )}>
                  {formatVnd(card.balance)}
                </span>
              </div>
            ))}
            {(data.giftCards ?? []).length === 0 ? (
              <p className="text-base-content/40 text-sm">No cards issued yet.</p>
            ) : null}
          </div>
        </Card>
        <div className="grid content-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.customers.map((customer) => (
            <Card key={customer.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">{customer.name}</h2>
                  <p className="text-base-content/50 text-sm">
                    {customer.phone || 'No phone recorded'}
                  </p>
                </div>
                <span
                  className={cx(
                    'badge',
                    customer.tier === 'vip'
                      ? 'badge-warning'
                      : customer.tier === 'regular'
                        ? 'badge-info'
                        : 'badge-neutral'
                  )}>
                  {customer.tier}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="bg-base-200 rounded-xl p-3">
                  <p className="font-mono text-lg font-black">
                    {customer.points}
                  </p>
                  <p className="text-base-content/50 text-xs">points</p>
                </div>
                <div className="bg-base-200 rounded-xl p-3">
                  <p className="font-mono text-lg font-black">
                    {customer.visits}
                  </p>
                  <p className="text-base-content/50 text-xs">visits</p>
                </div>
                <div className="bg-base-200 rounded-xl p-3">
                  <p className="font-mono text-lg font-black">
                    {Math.round(customer.totalSpend / 1000)}k
                  </p>
                  <p className="text-base-content/50 text-xs">spend</p>
                </div>
              </div>
              <form
                className="mt-2 flex gap-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  run(
                    () =>
                      pos.adjustLoyaltyPoints(
                        customer.id,
                        Number(form.get('delta')),
                        String(form.get('reason') ?? '')
                      ),
                    'Points adjusted.'
                  );
                  event.currentTarget.reset();
                }}>
                <input
                  className="input input-bordered input-xs w-20 text-right font-mono"
                  type="number"
                  name="delta"
                  placeholder="±pts"
                  aria-label={`Point adjustment for ${customer.name}`}
                  required
                />
                <input
                  className="input input-bordered input-xs flex-1"
                  name="reason"
                  placeholder="Reason"
                  aria-label={`Adjustment reason for ${customer.name}`}
                  required
                />
                <button className="btn btn-ghost btn-xs" type="submit">
                  Adjust
                </button>
              </form>
              <form
                className="mt-1 flex gap-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const targetId = String(form.get('mergeTarget') ?? '');
                  if (!targetId) return;
                  run(
                    () => pos.mergeCustomers(customer.id, targetId),
                    `Merged ${customer.name}.`
                  );
                }}>
                <select
                  className="select select-bordered select-xs flex-1"
                  name="mergeTarget"
                  aria-label={`Merge ${customer.name} into`}
                  required
                >
                  <option value="">Merge into…</option>
                  {data.customers
                    .filter((candidate) => candidate.id !== customer.id)
                    .map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.name}
                      </option>
                    ))}
                </select>
                <button className="btn btn-ghost btn-xs" type="submit">
                  Merge
                </button>
              </form>
              <div className="mt-4 text-sm">
                <p className="text-base-content/50">Favorites</p>
                <p>
                  {customer.favoriteItemIds
                    .map(
                      (id) =>
                        data.menuItems.find((item) => item.id === id)?.name
                    )
                    .filter(Boolean)
                    .join(' · ') || 'Not enough history yet'}
                </p>
                <p className="text-base-content/50 mt-3">Note</p>
                <p>{customer.note || '—'}</p>
              </div>
              {(() => {
                const balance = customerTabBalance(
                  data.orders,
                  data.tabSettlements ?? [],
                  customer.id
                );
                if (balance <= 0) return null;
                return (
                  <div className="border-base-300 mt-3 border-t border-dashed pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">House account</span>
                      <span className="text-error font-mono text-sm font-black">
                        {formatVnd(balance)}
                      </span>
                    </div>
                    <label className="mt-1 flex items-center gap-1 text-xs">
                      <span className="text-base-content/50">Credit limit</span>
                      <input
                        type="number"
                        min="0"
                        step="10000"
                        className="input input-bordered input-xs w-24 text-right font-mono"
                        aria-label={`Credit limit for ${customer.name}`}
                        key={`credit-${customer.id}-${customer.creditLimit ?? ''}`}
                        defaultValue={customer.creditLimit ?? ''}
                        placeholder="none"
                        onBlur={(event) => {
                          const raw = event.target.value.trim();
                          const limit = raw === '' ? 0 : Number(raw);
                          if ((customer.creditLimit ?? 0) === limit) return;
                          run(
                            () =>
                              pos.updateCustomer(customer.id, {
                                creditLimit: limit,
                              }),
                            'Credit limit updated.'
                          );
                        }}
                      />
                    </label>
                    <form
                      className="mt-2 flex gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        const amount = Number(form.get('amount'));
                        const method = form.get('method') as PaymentMethod;
                        run(() => {
                          pos.settleCustomerTab(customer.id, amount, method);
                        }, 'Tab settlement recorded.');
                        event.currentTarget.reset();
                      }}>
                      <input
                        className="input input-bordered input-xs w-24 text-right font-mono"
                        type="number"
                        name="amount"
                        min="1"
                        max={balance}
                        placeholder={String(balance)}
                        aria-label={`Settle amount for ${customer.name}`}
                        required
                      />
                      <select
                        className="select select-bordered select-xs"
                        name="method"
                        aria-label={`Settle method for ${customer.name}`}>
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="bankTransfer">Transfer</option>
                        <option value="eWallet">E-wallet</option>
                      </select>
                      <button className="btn btn-neutral btn-xs" type="submit">
                        Settle
                      </button>
                    </form>
                  </div>
                );
              })()}
            </Card>
          ))}
        </div>
      </div>
    );
  }

  function renderReservationsScreen() {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      run(
        () =>
          pos.createReservation({
            customerName: reservationCustomerName,
            phone: reservationPhone,
            partySize: Number(reservationPartySize),
            startsAt: new Date(reservationStartsAt).toISOString(),
            tableId: reservationTableId || undefined,
            note: reservationNote,
            depositAmount: Number(reservationDeposit) || undefined,
            depositMethod: Number(reservationDeposit)
              ? reservationDepositMethod
              : undefined,
          }),
        'Reservation created.'
      );
      setReservationCustomerName('');
      setReservationPhone('');
      setReservationNote('');
      setReservationDeposit('');
    };
    return (
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <Card>
          <h2 className="text-lg font-black">New reservation</h2>
          <form className="mt-4 space-y-3" onSubmit={submit}>
            <input
              className="input input-bordered input-sm w-full"
              placeholder="Customer name"
              value={reservationCustomerName}
              onChange={(event) =>
                setReservationCustomerName(event.target.value)
              }
            />
            <input
              className="input input-bordered input-sm w-full"
              placeholder="Phone"
              value={reservationPhone}
              onChange={(event) => setReservationPhone(event.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                className="input input-bordered input-sm"
                type="number"
                min="1"
                value={reservationPartySize}
                onChange={(event) =>
                  setReservationPartySize(event.target.value)
                }
              />
              <input
                className="input input-bordered input-sm"
                type="datetime-local"
                value={reservationStartsAt}
                onChange={(event) => setReservationStartsAt(event.target.value)}
              />
            </div>
            <select
              className="select select-bordered select-sm w-full"
              value={reservationTableId}
              onChange={(event) => setReservationTableId(event.target.value)}>
              <option value="">Assign table later</option>
              {data.tables
                .filter((table) => !table.activeOrderId)
                .map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.label} · {table.capacity} seats
                  </option>
                ))}
            </select>
            <textarea
              className="textarea textarea-bordered w-full"
              placeholder="Occasion, seating or dietary note"
              value={reservationNote}
              onChange={(event) => setReservationNote(event.target.value)}
            />
            <div className="grid grid-cols-[1fr_130px] gap-2">
              <input
                className="input input-bordered input-sm"
                type="number"
                min="0"
                placeholder="Deposit amount (optional)"
                value={reservationDeposit}
                onChange={(event) => setReservationDeposit(event.target.value)}
              />
              <select
                className="select select-bordered select-sm"
                aria-label="Deposit payment method"
                value={reservationDepositMethod}
                disabled={!Number(reservationDeposit)}
                onChange={(event) =>
                  setReservationDepositMethod(
                    event.target.value as PaymentMethod
                  )
                }>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bankTransfer">Bank transfer</option>
                <option value="eWallet">E-wallet</option>
              </select>
            </div>
            <button className="btn btn-primary btn-sm w-full" type="submit">
              Create reservation
            </button>
          </form>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black">Bookings</h2>
            {(() => {
              const finished = data.reservations.filter(
                (reservation) =>
                  reservation.status === 'completed' ||
                  reservation.status === 'seated' ||
                  reservation.status === 'noShow'
              );
              const noShows = finished.filter(
                (reservation) => reservation.status === 'noShow'
              ).length;
              if (finished.length === 0) return null;
              const rate = Math.round((noShows / finished.length) * 100);
              return (
                <span
                  className={cx(
                    'badge badge-sm',
                    rate > 15
                      ? 'badge-error'
                      : rate > 5
                        ? 'badge-warning'
                        : 'badge-success'
                  )}>
                  {rate}% no-show ({noShows}/{finished.length})
                </span>
              );
            })()}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="table-sm table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Time</th>
                  <th>Party</th>
                  <th>Table</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.reservations.map((reservation) => (
                  <tr key={reservation.id}>
                    <td>
                      <div className="font-bold">
                        {reservation.customerName}
                      </div>
                      <div className="text-base-content/45 text-xs">
                        {reservation.phone}
                      </div>
                      {reservation.depositAmount ? (
                        <div className="text-success text-xs">
                          Deposit {formatVnd(reservation.depositAmount)}
                        </div>
                      ) : null}
                    </td>
                    <td>{formatTime(reservation.startsAt)}</td>
                    <td>{reservation.partySize}</td>
                    <td>
                      {data.tables.find(
                        (table) => table.id === reservation.tableId
                      )?.label ?? '—'}
                    </td>
                    <td>
                      <span className="badge badge-sm badge-outline">
                        {reservation.status}
                      </span>
                    </td>
                    <td className="space-x-1 text-right">
                      {reservation.status === 'booked' ? (
                        <>
                          <button
                            className="btn btn-primary btn-xs"
                            onClick={() =>
                              run(() => {
                                const id = pos.seatReservation(reservation.id);
                                setSelectedOrderId(id);
                              }, 'Reservation seated.')
                            }>
                            Seat
                          </button>
                          <button
                            className="btn btn-warning btn-xs"
                            onClick={() =>
                              run(
                                () => pos.markNoShow(reservation.id),
                                'Marked as no-show.'
                              )
                            }>
                            No-show
                          </button>
                          <button
                            className="btn btn-ghost btn-xs text-error"
                            onClick={() =>
                              run(
                                () => pos.cancelReservation(reservation.id),
                                'Reservation cancelled.'
                              )
                            }>
                            Cancel
                          </button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    );
  }

  function renderPurchasingScreen() {
    const suppliers = data.suppliers ?? [];
    const purchaseOrders = data.purchaseOrders ?? [];
    const supplierNameFor = (id: string) =>
      suppliers.find((supplier) => supplier.id === id)?.name ?? 'Unknown';
    const submitSupplier = (event: FormEvent) => {
      event.preventDefault();
      run(
        () =>
          pos.createSupplier({
            name: supplierName,
            phone: supplierPhone,
            note: supplierNote,
          }),
        'Supplier added.'
      );
      setSupplierName('');
      setSupplierPhone('');
      setSupplierNote('');
    };
    const submitPurchaseOrder = (event: FormEvent) => {
      event.preventDefault();
      run(
        () =>
          pos.createPurchaseOrder({
            supplierId: poSupplierId,
            note: poNote,
            lines: poLines
              .filter((line) => line.ingredientId)
              .map((line) => ({
                ingredientId: line.ingredientId,
                quantity: Number(line.quantity),
                unitCost: Number(line.unitCost),
              })),
          }),
        'Purchase order drafted.'
      );
      setPoLines([{ ingredientId: '', quantity: '', unitCost: '' }]);
      setPoNote('');
    };
    const statusBadge = (status: PurchaseOrder['status']) => {
      const styles: Record<PurchaseOrder['status'], string> = {
        draft: 'badge-ghost',
        ordered: 'badge-info',
        partiallyReceived: 'badge-warning',
        received: 'badge-success',
        cancelled: 'badge-error',
      };
      const labels: Record<PurchaseOrder['status'], string> = {
        draft: 'draft',
        ordered: 'ordered',
        partiallyReceived: 'partial',
        received: 'received',
        cancelled: 'cancelled',
      };
      return (
        <span className={`badge badge-sm ${styles[status]}`}>
          {labels[status]}
        </span>
      );
    };
    return (
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-black">Suppliers</h2>
            <form className="mt-4 space-y-3" onSubmit={submitSupplier}>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Supplier name"
                value={supplierName}
                onChange={(event) => setSupplierName(event.target.value)}
              />
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Phone"
                value={supplierPhone}
                onChange={(event) => setSupplierPhone(event.target.value)}
              />
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Note (optional)"
                value={supplierNote}
                onChange={(event) => setSupplierNote(event.target.value)}
              />
              <button className="btn btn-primary btn-sm w-full" type="submit">
                Add supplier
              </button>
            </form>
            <div className="mt-4 space-y-2">
              {suppliers.map((supplier) => (
                <div
                  key={supplier.id}
                  className="border-base-300 flex items-center justify-between rounded-xl border px-3 py-2">
                  <div>
                    <div className="text-sm font-bold">{supplier.name}</div>
                    <div className="text-base-content/45 text-xs">
                      {supplier.phone}
                      {supplier.note ? ` · ${supplier.note}` : ''}
                    </div>
                  </div>
                  <button
                    className={`badge badge-sm cursor-pointer border-0 ${supplier.active ? 'badge-success' : 'badge-ghost'}`}
                    onClick={() => pos.toggleSupplier(supplier.id)}>
                    {supplier.active ? 'active' : 'inactive'}
                  </button>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">New purchase order</h2>
              <div className="flex items-center gap-1">
              <button
                type="button"
                className="btn btn-primary btn-xs mr-1"
                onClick={() => {
                  try {
                    const count = pos.draftLowStockPos();
                    setNotice({
                      kind: 'success',
                      text: `Created ${count} draft purchase order(s) grouped by supplier.`,
                    });
                  } catch (error) {
                    setNotice({
                      kind: 'error',
                      text:
                        error instanceof Error
                          ? error.message
                          : 'Operation failed.',
                    });
                  }
                }}>
                Auto-draft POs
              </button>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => {
                  const low = lowStockIngredients(data.ingredients);
                  if (low.length === 0) {
                    setNotice({
                      kind: 'error',
                      text: 'No ingredients are below their reorder point.',
                    });
                    return;
                  }
                  setPoLines(
                    low.map((ingredient) => ({
                      ingredientId: ingredient.id,
                      quantity: String(
                        Math.max(
                          ingredient.reorderPoint * 2 - ingredient.onHand,
                          ingredient.reorderPoint
                        )
                      ),
                      unitCost: String(ingredient.unitCost),
                    }))
                  );
                  setNotice({
                    kind: 'success',
                    text: `Drafted lines for ${low.length} low-stock ingredient(s).`,
                  });
                }}>
                Draft from low stock
              </button>
              </div>
            </div>
            <form className="mt-4 space-y-3" onSubmit={submitPurchaseOrder}>
              <select
                className="select select-bordered select-sm w-full"
                aria-label="Purchase order supplier"
                value={poSupplierId}
                onChange={(event) => setPoSupplierId(event.target.value)}>
                <option value="">Choose supplier…</option>
                {suppliers
                  .filter((supplier) => supplier.active)
                  .map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
              </select>
              {poLines.map((line, index) => (
                <div key={index} className="grid grid-cols-[1fr_64px_88px_28px] gap-1">
                  <select
                    className="select select-bordered select-xs"
                    aria-label={`Line ${index + 1} ingredient`}
                    value={line.ingredientId}
                    onChange={(event) => {
                      const ingredient = data.ingredients.find(
                        (candidate) => candidate.id === event.target.value
                      );
                      setPoLines((current) =>
                        current.map((candidate, position) =>
                          position === index
                            ? {
                                ...candidate,
                                ingredientId: event.target.value,
                                unitCost: candidate.unitCost || String(ingredient?.unitCost ?? ''),
                              }
                            : candidate
                        )
                      );
                    }}>
                    <option value="">Ingredient…</option>
                    {data.ingredients.map((ingredient) => (
                      <option key={ingredient.id} value={ingredient.id}>
                        {ingredient.name} ({ingredient.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    className="input input-bordered input-xs"
                    type="number"
                    min="0"
                    placeholder="Qty"
                    aria-label={`Line ${index + 1} quantity`}
                    value={line.quantity}
                    onChange={(event) =>
                      setPoLines((current) =>
                        current.map((candidate, position) =>
                          position === index
                            ? { ...candidate, quantity: event.target.value }
                            : candidate
                        )
                      )
                    }
                  />
                  <input
                    className="input input-bordered input-xs"
                    type="number"
                    min="0"
                    placeholder="Cost"
                    aria-label={`Line ${index + 1} unit cost`}
                    value={line.unitCost}
                    onChange={(event) =>
                      setPoLines((current) =>
                        current.map((candidate, position) =>
                          position === index
                            ? { ...candidate, unitCost: event.target.value }
                            : candidate
                        )
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs px-1"
                    aria-label={`Remove line ${index + 1}`}
                    disabled={poLines.length === 1}
                    onClick={() =>
                      setPoLines((current) =>
                        current.filter((_, position) => position !== index)
                      )
                    }>
                    <PiTrash />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() =>
                  setPoLines((current) => [
                    ...current,
                    { ingredientId: '', quantity: '', unitCost: '' },
                  ])
                }>
                <PiPlus /> Add line
              </button>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Note (optional)"
                value={poNote}
                onChange={(event) => setPoNote(event.target.value)}
              />
              <button className="btn btn-primary btn-sm w-full" type="submit">
                Draft purchase order
              </button>
            </form>
          </Card>
        </div>
        <Card>
          <h2 className="text-lg font-black">Purchase orders</h2>
          {purchaseOrders.length === 0 ? (
            <div className="border-base-300 mt-4 grid place-items-center rounded-2xl border border-dashed py-10 text-center">
              <p className="text-base-content/50 text-sm">
                No purchase orders yet — draft one from the form.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {purchaseOrders.map((po) => {
                const expanded = expandedPoId === po.id;
                const receivable =
                  po.status === 'ordered' || po.status === 'partiallyReceived';
                return (
                  <div
                    key={po.id}
                    className="border-base-300 rounded-2xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold">{po.number}</span>
                        {statusBadge(po.status)}
                        <span className="text-sm">
                          {supplierNameFor(po.supplierId)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold">
                          {formatVnd(purchaseOrderValue(po))}
                        </span>
                        {po.status === 'draft' ? (
                          <button
                            className="btn btn-primary btn-xs"
                            onClick={() =>
                              run(
                                () => pos.sendPurchaseOrder(po.id),
                                `${po.number} sent to supplier.`
                              )
                            }>
                            Send to supplier
                          </button>
                        ) : null}
                        {receivable ? (
                          <button
                            className="btn btn-outline btn-xs"
                            onClick={() => {
                              if (expanded) {
                                setExpandedPoId(null);
                              } else {
                                setExpandedPoId(po.id);
                                setReceiveQuantities(
                                  Object.fromEntries(
                                    po.lines.map((line) => [
                                      line.ingredientId,
                                      String(purchaseOrderOutstanding(line)),
                                    ])
                                  )
                                );
                              }
                            }}>
                            {expanded ? 'Close receiving' : 'Receive'}
                          </button>
                        ) : null}
                        {(po.status === 'draft' || po.status === 'ordered') &&
                        !po.lines.some((line) => line.receivedQuantity > 0) ? (
                          <button
                            className="btn btn-ghost btn-xs text-error"
                            onClick={() =>
                              run(
                                () => pos.cancelPurchaseOrder(po.id),
                                `${po.number} cancelled.`
                              )
                            }>
                            Cancel
                          </button>
                        ) : null}
                      </div>
                    </div>
                    {po.note ? (
                      <p className="text-base-content/45 mt-1 text-xs">
                        {po.note}
                      </p>
                    ) : null}
                    <div className="mt-3 space-y-1">
                      {po.lines.map((line) => {
                        const ingredient = data.ingredients.find(
                          (candidate) => candidate.id === line.ingredientId
                        );
                        return (
                          <div
                            key={line.ingredientId}
                            className="flex items-center justify-between text-sm">
                            <span>
                              {ingredient?.name ?? line.ingredientId}
                            </span>
                            <span className="font-mono text-xs">
                              {line.receivedQuantity}/{line.quantity}{' '}
                              {ingredient?.unit} · {formatVnd(line.unitCost)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {expanded && receivable ? (
                      <form
                        className="border-base-300 mt-3 space-y-2 border-t border-dashed pt-3"
                        onSubmit={(event) => {
                          event.preventDefault();
                          run(
                            () =>
                              pos.receivePurchaseOrder(
                                po.id,
                                po.lines.map((line) => ({
                                  ingredientId: line.ingredientId,
                                  quantity: Number(
                                    receiveQuantities[line.ingredientId] ?? 0
                                  ),
                                }))
                              ),
                            'Delivery received.'
                          );
                          setExpandedPoId(null);
                        }}>
                        {po.lines
                          .filter((line) => purchaseOrderOutstanding(line) > 0)
                          .map((line) => {
                            const ingredient = data.ingredients.find(
                              (candidate) => candidate.id === line.ingredientId
                            );
                            return (
                              <div
                                key={line.ingredientId}
                                className="grid grid-cols-[1fr_120px] items-center gap-2">
                                <span className="text-sm">
                                  {ingredient?.name} — outstanding{' '}
                                  {purchaseOrderOutstanding(line)}{' '}
                                  {ingredient?.unit}
                                </span>
                                <input
                                  className="input input-bordered input-xs"
                                  type="number"
                                  min="0"
                                  max={purchaseOrderOutstanding(line)}
                                  aria-label={`Receive quantity for ${ingredient?.name}`}
                                  value={
                                    receiveQuantities[line.ingredientId] ?? ''
                                  }
                                  onChange={(event) =>
                                    setReceiveQuantities((current) => ({
                                      ...current,
                                      [line.ingredientId]: event.target.value,
                                    }))
                                  }
                                />
                              </div>
                            );
                          })}
                        <button
                          className="btn btn-primary btn-xs"
                          type="submit">
                          Record delivery
                        </button>
                      </form>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    );
  }

  function renderReportsScreen() {
    const shift = currentShift ? shiftMetrics(data.orders, currentShift, data.cashEvents ?? []) : null;
    const channels = salesByChannel(data.orders);
    const categories = salesByCategory(data.orders, data.menuItems);
    const topItems = topMenuItems(data.orders);
    const payments = paymentTotals(
      data.orders.filter((order) => order.status === 'completed')
    );
    const dateStamp = new Date().toISOString().slice(0, 10);
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base-content/55 text-sm">Export CSV:</span>
          <button
            className="btn btn-outline btn-xs"
            onClick={() =>
              downloadCsv(`open-pos-items-${dateStamp}.csv`, itemsReportCsv(data))
            }>
            Items & margins
          </button>
          <button
            className="btn btn-outline btn-xs"
            onClick={() =>
              downloadCsv(`open-pos-orders-${dateStamp}.csv`, ordersReportCsv(data))
            }>
            Orders
          </button>
          <button
            className="btn btn-outline btn-xs"
            onClick={() =>
              downloadCsv(
                `open-pos-movements-${dateStamp}.csv`,
                movementsReportCsv(data)
              )
            }>
            Inventory movements
          </button>
          <button
            className="btn btn-outline btn-xs ml-auto"
            onClick={() => setDigestOpen(true)}>
            <PiPrinter /> Print day digest
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Net sales"
            value={formatVnd(shift?.netSales ?? completedRevenue)}
            detail={shift ? 'Current open shift' : 'All completed orders'}
          />
          <MetricCard
            label="Average ticket"
            value={formatVnd(shift?.averageTicket ?? 0)}
            detail="Completed orders in current shift"
          />
          <MetricCard
            label="Cash expected"
            value={
              data.restaurant.blindClose && currentShift
                ? '••••••'
                : formatVnd(shift?.expectedCash ?? 0)
            }
            detail={
              data.restaurant.blindClose && currentShift
                ? 'Hidden — blind close is enabled'
                : 'Opening cash plus cash payments'
            }
          />
          <MetricCard
            label="Orders"
            value={String(shift?.orderCount ?? 0)}
            detail="Completed in current shift"
          />
        </div>
        <div className="grid gap-5 xl:grid-cols-3">
          <Card>
            <h2 className="text-lg font-black">Sales by channel</h2>
            <div className="mt-4 space-y-3">
              {channels.map((row) => (
                <div
                  key={row.channel}
                  className="flex items-center justify-between text-sm">
                  <span>
                    {CHANNEL_LABELS[row.channel]} · {row.count}
                  </span>
                  <span className="font-mono font-bold">
                    {formatVnd(row.total)}
                  </span>
                </div>
              ))}
            </div>
            <h2 className="mt-6 text-lg font-black">Payments</h2>
            <div className="mt-4 space-y-3">
              {(Object.entries(payments) as Array<[PaymentMethod, number]>).map(
                ([method, amount]) => (
                  <div
                    key={method}
                    className="flex items-center justify-between text-sm">
                    <span>{paymentLabel(method)}</span>
                    <span className="font-mono font-bold">
                      {formatVnd(amount)}
                    </span>
                  </div>
                )
              )}
            </div>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Category mix</h2>
            <div className="mt-4 space-y-3">
              {categories.map((row) => (
                <div key={row.categoryId}>
                  <div className="flex justify-between text-sm">
                    <span>
                      {
                        data.categories.find(
                          (category) => category.id === row.categoryId
                        )?.name
                      }
                    </span>
                    <span className="font-mono">{formatVnd(row.total)}</span>
                  </div>
                  <progress
                    className="progress progress-neutral mt-1 w-full"
                    value={row.total}
                    max={Math.max(...categories.map((item) => item.total), 1)}
                  />
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Top items</h2>
            <div className="mt-4 space-y-3">
              {topItems.slice(0, 8).map((item, index) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="text-base-content/40 mr-2 font-mono">
                      {index + 1}
                    </span>
                    {item.name}
                  </span>
                  <span className="font-mono">{item.quantity}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <Card>
          <h2 className="text-lg font-black">Food cost & margin</h2>
          {(() => {
            const rows = marginReport(data.orders, data.menuItems, data.ingredients);
            if (rows.length === 0) {
              return (
                <p className="text-base-content/50 mt-4 text-sm">
                  No completed sales yet.
                </p>
              );
            }
            const revenue = rows.reduce((sum, row) => sum + row.revenue, 0);
            const cost = rows.reduce((sum, row) => sum + row.cost, 0);
            const costPercent =
              revenue > 0 ? Math.round((cost / revenue) * 1000) / 10 : 0;
            return (
              <>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-base-content/55">
                    Theoretical food cost
                  </span>
                  <span className="font-mono font-bold">
                    {costPercent}% · {formatVnd(cost)} of {formatVnd(revenue)}
                  </span>
                </div>
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th className="text-right">Qty</th>
                        <th className="text-right">Revenue</th>
                        <th className="text-right">Cost</th>
                        <th className="text-right">Margin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 10).map((row) => (
                        <tr key={row.menuItemId}>
                          <td>{row.name}</td>
                          <td className="text-right font-mono">
                            {row.quantity}
                          </td>
                          <td className="text-right font-mono">
                            {formatVnd(row.revenue)}
                          </td>
                          <td className="text-right font-mono">
                            {formatVnd(row.cost)}
                          </td>
                          <td
                            className={cx(
                              'text-right font-mono font-bold',
                              row.margin < 0 ? 'text-error' : ''
                            )}>
                            {formatVnd(row.margin)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </Card>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-black">Table turn time</h2>
            {(() => {
              const turns = tableTurnReport(data.orders);
              if (turns.rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed dine-in checks yet.
                  </p>
                );
              }
              return (
                <>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="text-base-content/55">
                      Average turn across the floor
                    </span>
                    <span className="font-mono font-bold">
                      {turns.overallAverageMinutes} min
                    </span>
                  </div>
                  <div className="mt-3 space-y-1">
                    {turns.rows.slice(0, 8).map((row) => (
                      <div
                        key={row.tableId}
                        className="flex justify-between text-xs">
                        <span>
                          {data.tables.find(
                            (table) => table.id === row.tableId
                          )?.label ?? row.tableId}{' '}
                          <span className="text-base-content/45">
                            · {row.turns} turn(s)
                          </span>
                        </span>
                        <span className="font-mono">
                          {row.averageMinutes} min
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Staff performance</h2>
            {(() => {
              const rows = staffPerformance(data.orders, data.staff ?? []);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No operator-attributed sales yet — sign in before opening
                    checks.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Operator</th>
                        <th className="text-right">Checks</th>
                        <th className="text-right">Items</th>
                        <th className="text-right">Net sales</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 8).map((row) => (
                        <tr key={row.staffId}>
                          <td>
                            {data.staff?.find(
                              (member) => member.id === row.staffId
                            )?.name ?? row.staffId}
                          </td>
                          <td className="text-right font-mono">
                            {row.orders}
                          </td>
                          <td className="text-right font-mono">{row.items}</td>
                          <td className="text-right font-mono font-bold">
                            {formatVnd(row.netSales)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Prep targets vs actual</h2>
            {(() => {
              const rows = prepTargetPerformance(data);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed kitchen lines with timestamps yet.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Station</th>
                        <th className="text-right">Lines</th>
                        <th className="text-right">Avg actual</th>
                        <th className="text-right">Avg target</th>
                        <th className="text-right">Within target</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.station}>
                          <td>{stationLabel(row.station)}</td>
                          <td className="text-right font-mono">{row.lines}</td>
                          <td className="text-right font-mono">
                            {row.avgActualMinutes.toFixed(1)} min
                          </td>
                          <td className="text-right font-mono">
                            {row.avgTargetMinutes === null
                              ? '—'
                              : `${row.avgTargetMinutes.toFixed(1)} min`}
                          </td>
                          <td className="text-right font-mono">
                            {row.withinTarget + row.overTarget === 0 ? (
                              '—'
                            ) : (
                              <span
                                className={cx(
                                  'badge badge-sm',
                                  row.overTarget === 0
                                    ? 'badge-success'
                                    : row.overTarget > row.withinTarget
                                      ? 'badge-error'
                                      : 'badge-warning'
                                )}>
                                {Math.round(
                                  (row.withinTarget /
                                    (row.withinTarget + row.overTarget)) *
                                    100
                                )}
                                %
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Menu engineering</h2>
            {(() => {
              const rows = menuEngineering(
                data.orders,
                data.menuItems,
                data.ingredients
              );
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed sales yet.
                  </p>
                );
              }
              const badgeFor: Record<string, string> = {
                star: 'badge-success',
                plowhorse: 'badge-info',
                puzzle: 'badge-warning',
                dog: 'badge-error',
              };
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th className="text-right">Qty</th>
                        <th className="text-right">Unit margin</th>
                        <th className="text-right">Share</th>
                        <th>Class</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.menuItemId}>
                          <td>{row.name}</td>
                          <td className="text-right font-mono">
                            {row.quantity}
                          </td>
                          <td className="text-right font-mono">
                            {formatVnd(Math.round(row.unitMargin))}
                          </td>
                          <td className="text-right font-mono">
                            {(row.popularityShare * 100).toFixed(1)}%
                          </td>
                          <td>
                            <span
                              className={cx(
                                'badge badge-sm',
                                badgeFor[row.classification]
                              )}>
                              {row.classification}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Frequently paired items</h2>
            {(() => {
              const pairs = marketBasket(data.orders);
              if (pairs.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    Not enough multi-item orders yet.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Pair</th>
                        <th className="text-right">Orders</th>
                        <th className="text-right">Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pairs.slice(0, 10).map((pair) => (
                        <tr key={`${pair.itemA}|${pair.itemB}`}>
                          <td>
                            {pair.nameA}{' '}
                            <span className="text-base-content/40">+</span>{' '}
                            {pair.nameB}
                          </td>
                          <td className="text-right font-mono">{pair.count}</td>
                          <td className="text-right font-mono">
                            {(pair.share * 100).toFixed(0)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Customer segments</h2>
            {(() => {
              const rows = customerSegments(data, now).filter(
                (row) => row.frequency > 0 || row.recencyDays === null
              );
              const counts = rows.reduce(
                (acc, row) => {
                  acc[row.segment] = (acc[row.segment] ?? 0) + 1;
                  return acc;
                },
                {} as Record<string, number>
              );
              const badges: Record<string, string> = {
                vip: 'badge-success',
                regular: 'badge-info',
                new: 'badge-ghost',
                atRisk: 'badge-warning',
                lost: 'badge-error',
              };
              const labels: Record<string, string> = {
                vip: 'VIP',
                regular: 'Regular',
                new: 'New',
                atRisk: 'At risk',
                lost: 'Lost',
              };
              return (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(['vip', 'regular', 'new', 'atRisk', 'lost'] as const).map(
                      (segment) => (
                        <span
                          key={segment}
                          className={cx('badge badge-sm', badges[segment])}>
                          {labels[segment]}: {counts[segment] ?? 0}
                        </span>
                      )
                    )}
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th className="text-right">Visits</th>
                          <th className="text-right">Spend</th>
                          <th className="text-right">Last visit</th>
                          <th>Segment</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.slice(0, 8).map((row) => (
                          <tr key={row.customerId}>
                            <td>
                              {data.customers.find(
                                (customer) => customer.id === row.customerId
                              )?.name ?? row.customerId}
                            </td>
                            <td className="text-right font-mono">
                              {row.frequency}
                            </td>
                            <td className="text-right font-mono">
                              {formatVnd(row.spend)}
                            </td>
                            <td className="text-right font-mono">
                              {row.recencyDays === null
                                ? '—'
                                : `${row.recencyDays}d ago`}
                            </td>
                            <td>
                              <span
                                className={cx(
                                  'badge badge-sm',
                                  badges[row.segment]
                                )}>
                                {labels[row.segment]}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Delivery performance</h2>
            {(() => {
              const stats = deliveryPerformance(data.orders);
              if (stats.deliveries === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed deliveries yet — dispatch orders from the
                    delivery board.
                  </p>
                );
              }
              return (
                <>
                  <p className="mt-2 text-sm">
                    <span className="font-mono font-bold">
                      {stats.avgOutMinutes.toFixed(0)} min
                    </span>{' '}
                    average out-for-delivery time across {stats.deliveries}{' '}
                    deliveries
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Driver</th>
                          <th className="text-right">Runs</th>
                          <th className="text-right">Avg minutes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.perDriver.map((row) => (
                          <tr key={row.driver}>
                            <td>{row.driver}</td>
                            <td className="text-right font-mono">
                              {row.deliveries}
                            </td>
                            <td className="text-right font-mono">
                              {row.avgOutMinutes.toFixed(0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Staff hours — last 7 days</h2>
            {(() => {
              const since = new Date(
                now.getTime() - 7 * 24 * 60 * 60 * 1000
              ).toISOString();
              const rows = staffHours(data.timeClock ?? [], since);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No clock entries yet — use the clock buttons in Settings →
                    Team.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Staff</th>
                        <th className="text-right">Shifts</th>
                        <th className="text-right">Hours</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.staffId}>
                          <td>
                            {(data.staff ?? []).find(
                              (member) => member.id === row.staffId
                            )?.name ?? row.staffId}
                          </td>
                          <td className="text-right font-mono">
                            {row.entries}
                          </td>
                          <td className="text-right font-mono font-bold">
                            {(row.totalMinutes / 60).toFixed(1)}
                          </td>
                          <td className="text-right">
                            {row.openEntry ? (
                              <span className="badge badge-success badge-xs">
                                clocked in
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Ingredient cost trends</h2>
            {(() => {
              const rows = ingredientCostTrends(data);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No cost changes detected across purchase history yet.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Ingredient</th>
                        <th className="text-right">Was</th>
                        <th className="text-right">Now</th>
                        <th className="text-right">Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 8).map((row) => (
                        <tr key={row.ingredientId}>
                          <td>
                            {row.name}
                            <span className="text-base-content/40 ml-1 font-mono text-xs">
                              /{row.unit}
                            </span>
                          </td>
                          <td className="text-right font-mono">
                            {formatVnd(row.firstCost)}
                          </td>
                          <td className="text-right font-mono">
                            {formatVnd(row.latestCost)}
                          </td>
                          <td className="text-right">
                            <span
                              className={cx(
                                'badge badge-sm',
                                row.changePercent > 5
                                  ? 'badge-error'
                                  : row.changePercent > 0
                                    ? 'badge-warning'
                                    : 'badge-success'
                              )}>
                              {row.changePercent > 0 ? '+' : ''}
                              {row.changePercent.toFixed(0)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Cash variance trend</h2>
            {(() => {
              const trend = shiftVarianceTrend(data);
              if (trend.rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No closed shifts with counted cash yet.
                  </p>
                );
              }
              return (
                <>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="badge badge-success badge-sm">
                      exact: {trend.exactCount}
                    </span>
                    <span className="badge badge-warning badge-sm">
                      over: {trend.overCount}
                    </span>
                    <span className="badge badge-error badge-sm">
                      under: {trend.underCount}
                    </span>
                    <span className="badge badge-ghost badge-sm font-mono">
                      net {trend.totalVariance >= 0 ? '+' : ''}
                      {formatVnd(trend.totalVariance)}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1">
                    {trend.rows.slice(-8).map((row) => (
                      <div
                        key={row.shiftId}
                        className="flex justify-between text-xs">
                        <span>
                          {row.label}{' '}
                          <span className="text-base-content/45">
                            {row.cashier}
                          </span>
                        </span>
                        <span
                          className={cx(
                            'font-mono font-bold',
                            row.variance === 0
                              ? 'text-base-content/50'
                              : row.variance > 0
                                ? 'text-warning'
                                : 'text-error'
                          )}>
                          {row.variance >= 0 ? '+' : ''}
                          {formatVnd(row.variance)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Modifier upsell</h2>
            {(() => {
              const rows = modifierAnalytics(data.orders).slice(0, 10);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No modifiers chosen yet.
                  </p>
                );
              }
              const totalUpsell = rows.reduce((sum, row) => sum + row.upsellTotal, 0);
              return (
                <>
                  <p className="text-base-content/50 mt-2 text-xs">
                    {formatVnd(totalUpsell)} in modifier upsell across completed orders.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Modifier</th>
                          <th className="text-right">Picked</th>
                          <th className="text-right">Units</th>
                          <th className="text-right">Upsell</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.name}>
                            <td>{row.name}</td>
                            <td className="text-right font-mono">{row.timesChosen}</td>
                            <td className="text-right font-mono">{row.units}</td>
                            <td className="text-right font-mono">
                              {formatVnd(row.upsellTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Reservation patterns</h2>
            {(() => {
              const report = reservationPatterns(data.reservations);
              if (report.byHour.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No reservations yet.
                  </p>
                );
              }
              const maxCovers = Math.max(...report.byHour.map((row) => row.covers), 1);
              return (
                <>
                  <p className="text-base-content/50 mt-2 text-xs">
                    Average party size{' '}
                    <span className="font-mono font-bold">
                      {report.averagePartySize.toFixed(1)}
                    </span>
                    {report.peakHour !== null ? (
                      <>
                        {' '}
                        · peak booking hour{' '}
                        <span className="font-mono font-bold">
                          {String(report.peakHour).padStart(2, '0')}:00
                        </span>
                      </>
                    ) : null}
                  </p>
                  <div className="mt-3 space-y-1.5">
                    {report.byHour.map((row) => (
                      <div key={row.hour} className="flex items-center gap-2">
                        <span className="text-base-content/50 w-10 font-mono text-xs">
                          {String(row.hour).padStart(2, '0')}:00
                        </span>
                        <div className="bg-base-300 h-3.5 flex-1 overflow-hidden rounded">
                          <div
                            className={cx(
                              'h-full rounded',
                              row.hour === report.peakHour ? 'bg-warning' : 'bg-base-content/45'
                            )}
                            style={{ width: `${(row.covers / maxCovers) * 100}%` }}
                          />
                        </div>
                        <span className="text-base-content/50 w-14 text-right font-mono text-xs">
                          {row.covers} cv
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {report.partySizes.map((row) => (
                      <span key={row.size} className="badge badge-ghost badge-xs">
                        {row.size}p × {row.count}
                      </span>
                    ))}
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Kitchen station load</h2>
            {(() => {
              const rows = stationLoadReport(data);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No production data yet.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Station</th>
                        <th className="text-right">Items</th>
                        <th className="text-right">Lines</th>
                        <th className="text-right">Peak hour</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.station}>
                          <td className="font-bold">{row.station}</td>
                          <td className="text-right font-mono">{row.items}</td>
                          <td className="text-right font-mono">{row.lines}</td>
                          <td className="text-right font-mono">
                            {row.peakHour !== null
                              ? `${String(row.peakHour).padStart(2, '0')}:00 (${row.peakItems})`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Tip pool — last 7 days</h2>
            {(() => {
              const report = tipPoolReport(data, 7, now);
              if (report.rows.length === 0 || report.totalTips === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    {report.totalTips === 0
                      ? 'No tips recorded in the window.'
                      : 'No clocked hours in the window.'}
                  </p>
                );
              }
              return (
                <>
                  <p className="text-base-content/50 mt-2 text-xs">
                    {formatVnd(report.totalTips)} pooled across{' '}
                    {report.totalHours.toFixed(1)} clocked hours.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Staff</th>
                          <th className="text-right">Hours</th>
                          <th className="text-right">Share</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.rows.map((row) => (
                          <tr key={row.staffId}>
                            <td className="font-bold">{row.staffName}</td>
                            <td className="text-right font-mono">
                              {row.hoursWorked.toFixed(1)}
                            </td>
                            <td className="text-right font-mono font-bold">
                              {formatVnd(Math.round(row.share))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Sales per labor hour — 7d</h2>
            {(() => {
              const rows = laborEfficiency(data, 7, now);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No clocked hours or attributed sales in the window.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Staff</th>
                        <th className="text-right">Hours</th>
                        <th className="text-right">Net sales</th>
                        <th className="text-right">Per hour</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.staffId}>
                          <td className="font-bold">{row.staffName}</td>
                          <td className="text-right font-mono">
                            {row.hoursWorked.toFixed(1)}
                          </td>
                          <td className="text-right font-mono">
                            {formatVnd(row.netSales)}
                          </td>
                          <td className="text-right font-mono font-bold">
                            {row.hoursWorked > 0
                              ? formatVnd(Math.round(row.salesPerHour))
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Prep list — this weekday</h2>
            {(() => {
              const rows = prepList(data, now).slice(0, 10);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No sales history for this weekday yet.
                  </p>
                );
              }
              return (
                <>
                  <p className="text-base-content/50 mt-2 text-xs">
                    Average usage on this weekday over the trailing 4 weeks —
                    shortfall flags what on-hand stock does not cover.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Ingredient</th>
                          <th className="text-right">Avg usage</th>
                          <th className="text-right">On hand</th>
                          <th className="text-right">Shortfall</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.ingredientId}>
                            <td>{row.name}</td>
                            <td className="text-right font-mono">
                              {row.averageDailyUsage.toFixed(1)} {row.unit}
                            </td>
                            <td className="text-right font-mono">
                              {row.onHand} {row.unit}
                            </td>
                            <td className="text-right">
                              {row.shortfall > 0 ? (
                                <span className="badge badge-error badge-sm">
                                  {row.shortfall.toFixed(1)} {row.unit}
                                </span>
                              ) : (
                                <span className="badge badge-success badge-sm">
                                  covered
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">VAT summary</h2>
            {(() => {
              const rows = vatSummary(data.orders);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed sales yet.
                  </p>
                );
              }
              const totalVat = rows.reduce((sum, row) => sum + row.vatCollected, 0);
              return (
                <>
                  <p className="text-base-content/50 mt-2 text-xs">
                    {formatVnd(Math.round(totalVat))} VAT collected across
                    completed orders, after discount allocation.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Rate</th>
                          <th className="text-right">Taxable sales</th>
                          <th className="text-right">VAT collected</th>
                          <th className="text-right">Units</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.vatRate}>
                            <td className="font-mono font-bold">
                              {(row.vatRate * 100).toFixed(0)}%
                            </td>
                            <td className="text-right font-mono">
                              {formatVnd(Math.round(row.taxableSales))}
                            </td>
                            <td className="text-right font-mono font-bold">
                              {formatVnd(row.vatCollected)}
                            </td>
                            <td className="text-right font-mono">{row.units}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Sales per cover</h2>
            {(() => {
              const report = coverAnalytics(data.orders);
              if (report.checksWithCovers === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    Record guest counts on dine-in checks to build per-cover
                    analytics.
                  </p>
                );
              }
              return (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <p className="text-base-content/50 text-xs">Covers</p>
                    <p className="font-mono text-lg font-black">
                      {report.totalCovers}
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">Net sales</p>
                    <p className="font-mono text-lg font-black">
                      {formatVnd(report.netSales)}
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">Per cover</p>
                    <p className="font-mono text-lg font-black">
                      {formatVnd(Math.round(report.salesPerCover))}
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">Avg party</p>
                    <p className="font-mono text-lg font-black">
                      {report.averagePartySize.toFixed(1)}
                    </p>
                  </div>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Waitlist quote accuracy</h2>
            {(() => {
              const accuracy = waitlistQuoteAccuracy(data.waitlist ?? []);
              if (accuracy.seatedWithQuotes === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No quoted waitlist entries seated yet — quote parties at the
                    door to build accuracy history.
                  </p>
                );
              }
              return (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <p className="text-base-content/50 text-xs">Avg quoted</p>
                    <p className="font-mono text-lg font-black">
                      {Math.round(accuracy.averageQuotedMinutes)}m
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">Avg actual</p>
                    <p className="font-mono text-lg font-black">
                      {Math.round(accuracy.averageActualMinutes)}m
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">Overrun</p>
                    <p
                      className={cx(
                        'font-mono text-lg font-black',
                        accuracy.averageOverrun > 3
                          ? 'text-error'
                          : 'text-success'
                      )}>
                      {accuracy.averageOverrun > 0 ? '+' : ''}
                      {accuracy.averageOverrun.toFixed(1)}m
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">Within quote</p>
                    <p className="font-mono text-lg font-black">
                      {accuracy.withinQuotePercent}%
                    </p>
                  </div>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">First-time vs repeat</h2>
            {(() => {
              const report = repeatRevenueReport(data.orders);
              if (
                report.firstTime.orders + report.repeat.orders === 0
              ) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No customer-attributed completed orders yet.
                  </p>
                );
              }
              return (
                <div className="mt-3">
                  <p className="text-sm">
                    <span className="font-mono font-black">
                      {report.repeatShare}%
                    </span>{' '}
                    of attributed revenue comes from returning guests
                  </p>
                  <div className="mt-2 space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-base-content/60">Repeat</span>
                      <span className="font-mono">
                        {formatVnd(report.repeat.revenue)} ·{' '}
                        {report.repeat.orders} checks
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-base-content/60">First-time</span>
                      <span className="font-mono">
                        {formatVnd(report.firstTime.revenue)} ·{' '}
                        {report.firstTime.orders} checks
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-base-content/60">
                        Unattributed
                      </span>
                      <span className="text-base-content/40 font-mono text-xs">
                        {formatVnd(report.unattributed.revenue)} ·{' '}
                        {report.unattributed.orders}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Sales by weekday</h2>
            {(() => {
              const rows = salesByWeekday(data.orders, new Date());
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed orders in the last 8 weeks.
                  </p>
                );
              }
              const peak = Math.max(...rows.map((row) => row.averageSales));
              return (
                <ul className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <li key={row.weekday} className="text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{row.label}</span>
                        <span className="font-mono text-xs">
                          {formatVnd(row.averageSales)} · {row.averageOrders}{' '}
                          orders
                        </span>
                      </div>
                      <div className="bg-base-300 mt-0.5 h-1.5 rounded-full">
                        <div
                          className="bg-neutral h-1.5 rounded-full"
                          style={{
                            width: `${Math.round((row.averageSales / peak) * 100)}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Guest feedback</h2>
            {(() => {
              const summary = feedbackSummary(data.orders);
              if (summary.count === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No guest ratings recorded yet — rate completed checks from
                    the order history.
                  </p>
                );
              }
              return (
                <div className="mt-3">
                  <p className="text-sm">
                    <span className="font-mono text-lg font-black">
                      {summary.averageRating}
                    </span>{' '}
                    / 5 across {summary.count} rating(s)
                  </p>
                  <div className="mt-2 space-y-0.5">
                    {summary.distribution
                      .slice()
                      .reverse()
                      .map((row) => (
                        <div
                          key={row.rating}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span className="w-3 font-mono">{row.rating}</span>
                          <div className="bg-base-300 h-1.5 flex-1 rounded-full">
                            <div
                              className={`h-1.5 rounded-full ${row.rating >= 4 ? 'bg-success' : row.rating === 3 ? 'bg-warning' : 'bg-error'}`}
                              style={{
                                width: `${summary.count ? Math.round((row.count / summary.count) * 100) : 0}%`,
                              }}
                            />
                          </div>
                          <span className="text-base-content/50 w-6 text-right font-mono">
                            {row.count}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Schedule adherence</h2>
            {(() => {
              const rows = scheduleAdherence(
                data.shiftPlans ?? [],
                data.timeClock ?? [],
                data.staff ?? [],
                new Date()
              ).slice(0, 8);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No planned shifts or punches in the last 14 days.
                  </p>
                );
              }
              return (
                <ul className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <li
                      key={row.staffName}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {row.staffName}
                      </span>
                      <span className="text-base-content/50 font-mono text-xs">
                        {row.actualHours}h / {row.plannedHours}h
                      </span>
                      <span
                        className={`badge badge-xs font-mono ${
                          Math.abs(row.varianceHours) < 1
                            ? 'badge-success'
                            : row.varianceHours < 0
                              ? 'badge-error'
                              : 'badge-warning'
                        }`}
                      >
                        {row.varianceHours >= 0 ? '+' : ''}
                        {row.varianceHours}h
                      </span>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Reservation lead time</h2>
            {(() => {
              const lead = reservationLeadTimes(data.reservations);
              if (lead.counted === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No reservations with booking timestamps yet.
                  </p>
                );
              }
              return (
                <div className="mt-3">
                  <div className="flex items-baseline justify-between text-sm">
                    <span>Average booked in advance</span>
                    <span className="font-mono font-black">
                      {lead.averageLeadHours}h
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-base-content/60">
                      Same-day bookings
                    </span>
                    <span className="font-mono font-bold">
                      {lead.sameDayPercent}%
                    </span>
                  </div>
                  <p className="text-base-content/40 mt-1 text-xs">
                    across {lead.counted} reservation(s)
                  </p>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Inventory valuation</h2>
            {(() => {
              const valuation = inventoryValuation(
                data.ingredients,
                data.stockMovements
              );
              return (
                <div className="mt-3">
                  <p className="text-sm">
                    Total stock value{' '}
                    <span className="font-mono font-black">
                      {formatVnd(valuation.totalValue)}
                    </span>
                  </p>
                  <ul className="mt-2 space-y-1">
                    {valuation.rows.slice(0, 6).map((row) => (
                      <li
                        key={row.ingredientId}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {row.name}
                        </span>
                        <span className="text-base-content/50 font-mono text-xs">
                          {row.onHand} {row.unit} @ {formatVnd(row.unitCost)}
                        </span>
                        <span className="font-mono font-bold">
                          {formatVnd(row.value)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Promotion usage</h2>
            {(() => {
              const rows = promoUsageReport(data.orders).slice(0, 8);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No promotions applied on completed orders yet.
                  </p>
                );
              }
              return (
                <ul className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <li
                      key={row.promotionId}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {row.name}
                      </span>
                      <span className="text-base-content/50 text-xs">
                        {row.timesApplied}×
                      </span>
                      <span className="text-error font-mono font-bold">
                        −{formatVnd(row.discountValue)}
                      </span>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Loyalty liability</h2>
            {(() => {
              const liability = loyaltyLiability(data.customers, data.orders);
              return (
                <div className="mt-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm">Outstanding</span>
                    <span className="font-mono font-black">
                      {liability.outstandingPoints} pts
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-base-content/60">
                      Redemption value if claimed
                    </span>
                    <span className="text-error font-mono font-bold">
                      {formatVnd(liability.liabilityValue)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-base-content/60">
                      Redeemed to date
                    </span>
                    <span className="font-mono">
                      {liability.redeemedCount}× ·{' '}
                      {formatVnd(liability.redeemedValue)}
                    </span>
                  </div>
                  {liability.perTier.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {liability.perTier.map((row) => (
                        <span
                          key={row.tier}
                          className="badge badge-outline badge-xs font-mono"
                        >
                          {row.tier}: {row.points} pts / {row.members}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Prep time by item</h2>
            {(() => {
              const rows = prepTimeByItem(data.orders).slice(0, 8);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed kitchen production yet.
                  </p>
                );
              }
              return (
                <ul className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <li
                      key={row.menuItemId}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {row.name}
                      </span>
                      <span className="text-base-content/50 text-xs">
                        {row.count}×
                      </span>
                      <span
                        className={`badge badge-xs font-mono ${
                          row.averageMinutes > 20
                            ? 'badge-error'
                            : row.averageMinutes > 12
                              ? 'badge-warning'
                              : 'badge-ghost'
                        }`}
                      >
                        {row.averageMinutes} min
                      </span>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Cash variance history</h2>
            {(() => {
              const rows = cashVarianceHistory(
                data.shifts,
                data.cashEvents ?? [],
                data.orders
              );
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No closed shifts yet.
                  </p>
                );
              }
              const cumulative = rows.reduce(
                (sum, row) => sum + row.variance,
                0
              );
              return (
                <div className="mt-3">
                  <p className="text-sm">
                    Cumulative variance{' '}
                    <span
                      className={`font-mono font-black ${cumulative < 0 ? 'text-error' : 'text-success'}`}
                    >
                      {cumulative >= 0 ? '+' : ''}
                      {formatVnd(cumulative)}
                    </span>
                  </p>
                  <ul className="mt-2 space-y-1">
                    {rows.map((row) => (
                      <li
                        key={row.shiftId}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-base-content/60">
                          {new Date(row.openedAt).toLocaleDateString()}
                        </span>
                        <span
                          className={`badge badge-xs font-mono ${
                            row.variance === 0
                              ? 'badge-ghost'
                              : row.variance < 0
                                ? 'badge-error'
                                : 'badge-success'
                          }`}
                        >
                          {row.variance === 0
                            ? 'exact'
                            : `${row.variance > 0 ? '+' : ''}${formatVnd(row.variance)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Ingredient price creep</h2>
            {(() => {
              const rows = ingredientPriceTrends(
                data.stockMovements,
                data.ingredients
              ).slice(0, 8);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    Need at least two purchases per ingredient to compare.
                  </p>
                );
              }
              return (
                <ul className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <li
                      key={row.ingredientId}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {row.ingredientName}
                      </span>
                      <span className="text-base-content/50 font-mono text-xs">
                        {formatVnd(row.priorAverage)} →{' '}
                        {formatVnd(row.latestCost)}
                      </span>
                      <span
                        className={`badge badge-xs font-mono ${
                          row.changePercent > 5
                            ? 'badge-error'
                            : row.changePercent > 0
                              ? 'badge-warning'
                              : 'badge-success'
                        }`}
                      >
                        {row.changePercent > 0 ? '+' : ''}
                        {row.changePercent}%
                      </span>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Waste cost trend</h2>
            {(() => {
              const trend = wasteCostTrend(
                data.stockMovements,
                data.ingredients,
                14,
                new Date()
              );
              const total = trend.reduce((sum, day) => sum + day.cost, 0);
              if (total === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No waste recorded in the last 14 days.
                  </p>
                );
              }
              const peak = Math.max(...trend.map((day) => day.cost));
              return (
                <div className="mt-3">
                  <p className="text-sm">
                    <span className="font-mono font-black">
                      {formatVnd(total)}
                    </span>{' '}
                    wasted over 14 days
                  </p>
                  <div className="mt-2 flex h-16 items-end gap-0.5">
                    {trend.map((day) => (
                      <div
                        key={day.date}
                        className="bg-error/70 flex-1 rounded-t"
                        style={{
                          height: `${Math.max(2, Math.round((day.cost / peak) * 100))}%`,
                        }}
                        title={`${day.date}: ${formatVnd(day.cost)} across ${day.count} events`}
                      />
                    ))}
                  </div>
                  <div className="text-base-content/40 mt-1 flex justify-between text-xs">
                    <span>{trend[0].date.slice(5)}</span>
                    <span>{trend[trend.length - 1].date.slice(5)}</span>
                  </div>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Staff meals</h2>
            {(() => {
              const report = staffMealReport(data.orders);
              if (report.orderCount === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No staff meals recorded — flag them from the check header.
                  </p>
                );
              }
              return (
                <div className="mt-3">
                  <p className="text-sm">
                    <span className="font-mono font-black">
                      {formatVnd(report.totalValue)}
                    </span>{' '}
                    across {report.orderCount}{' '}
                    {report.orderCount === 1 ? 'meal' : 'meals'}
                  </p>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Revenue by area</h2>
            {(() => {
              const rows = revenueByArea(data.orders, data.tables);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No table-assigned dine-in sales yet.
                  </p>
                );
              }
              const total = rows.reduce((sum, row) => sum + row.revenue, 0);
              return (
                <div className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <div key={row.area} className="text-sm">
                      <div className="flex items-center justify-between">
                        <span>
                          {row.area}{' '}
                          <span className="text-base-content/40">
                            · {row.orders} checks
                          </span>
                        </span>
                        <span className="font-mono font-bold">
                          {formatVnd(row.revenue)}
                        </span>
                      </div>
                      <div className="bg-base-200 mt-1 h-1.5 rounded-full">
                        <div
                          className="bg-neutral h-1.5 rounded-full"
                          style={{
                            width: `${Math.max(2, Math.round((row.revenue / total) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Supplier price comparison</h2>
            {(() => {
              const rows = supplierPriceComparison(
                data.stockMovements,
                data.purchaseOrders ?? [],
                data.ingredients,
                data.suppliers ?? []
              );
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    Buy the same ingredient from two suppliers to compare their
                    pricing here.
                  </p>
                );
              }
              return (
                <div className="mt-3 space-y-2">
                  {rows.slice(0, 6).map((row) => (
                    <div key={row.ingredientId} className="text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{row.name}</span>
                        <span
                          className={cx(
                            'badge badge-xs',
                            row.spreadPercent > 15
                              ? 'badge-error'
                              : row.spreadPercent > 5
                                ? 'badge-warning'
                                : 'badge-ghost'
                          )}>
                          {row.spreadPercent}% spread
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-2">
                        {row.prices.map((price, index) => (
                          <span
                            key={price.supplierId}
                            className={cx(
                              'font-mono text-xs',
                              index === 0
                                ? 'text-success font-bold'
                                : 'text-base-content/50'
                            )}>
                            {price.supplierName} {formatVnd(price.unitCost)}/
                            {row.unit}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Menu price changes</h2>
            {(() => {
              const history = (data.priceHistory ?? []).slice(0, 10);
              if (history.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No price changes recorded yet — edits in the menu manager
                    are audited here.
                  </p>
                );
              }
              return (
                <div className="mt-3 space-y-1">
                  {history.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 text-sm">
                      <span>
                        {entry.itemName}{' '}
                        <span className="text-base-content/40 text-xs">
                          {formatTime(entry.changedAt)}
                        </span>
                      </span>
                      <span className="font-mono text-xs">
                        <span className="text-base-content/40 line-through">
                          {formatVnd(entry.oldPrice)}
                        </span>{' '}
                        →{' '}
                        <span
                          className={
                            entry.newPrice > entry.oldPrice
                              ? 'text-error font-bold'
                              : 'text-success font-bold'
                          }>
                          {formatVnd(entry.newPrice)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Voids by reason</h2>
            {(() => {
              const rows = voidsByReason(data.orders);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No voided lines recorded.
                  </p>
                );
              }
              return (
                <div className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <div
                      key={row.reason}
                      className="flex items-center justify-between gap-2 text-sm">
                      <span>
                        {row.reason}{' '}
                        <span className="text-base-content/40">
                          × {row.quantity}
                        </span>
                      </span>
                      <span className="text-error font-mono font-bold">
                        {formatVnd(row.value)}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Refunds by reason</h2>
            {(() => {
              const rows = refundsByReason(data.orders);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No refunds recorded.
                  </p>
                );
              }
              return (
                <div className="mt-3 space-y-1">
                  {rows.map((row) => (
                    <div
                      key={row.reason}
                      className="flex items-center justify-between gap-2 text-sm">
                      <span>
                        {refundReasonLabel(row.reason)}{' '}
                        <span className="text-base-content/40">
                          × {row.count}
                        </span>
                      </span>
                      <span className="text-error font-mono font-bold">
                        {formatVnd(row.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">House account exposure</h2>
            {(() => {
              const rows = tabExposureReport(
                data.orders,
                data.tabSettlements ?? [],
                data.customers,
                new Date()
              );
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No outstanding house-account balances.
                  </p>
                );
              }
              const total = rows.reduce((sum, row) => sum + row.balance, 0);
              return (
                <div className="mt-3">
                  <p className="text-sm">
                    <span className="font-mono font-black">
                      {formatVnd(total)}
                    </span>{' '}
                    outstanding across {rows.length}{' '}
                    {rows.length === 1 ? 'customer' : 'customers'}
                  </p>
                  <div className="mt-2 space-y-1">
                    {rows.map((row) => (
                      <div
                        key={row.customerId}
                        className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-bold">{row.name}</span>
                        <span className="flex items-center gap-2">
                          <span
                            className={cx(
                              'badge badge-xs',
                              row.ageDays > 30
                                ? 'badge-error'
                                : row.ageDays > 7
                                  ? 'badge-warning'
                                  : 'badge-ghost'
                            )}>
                            {row.ageDays}d old
                          </span>
                          <span className="font-mono font-black">
                            {formatVnd(row.balance)}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Loss control</h2>
            {(() => {
              const rows = lossControlReport(data.orders, data.staff);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No voids, refunds or discounts recorded.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Operator</th>
                        <th className="text-right">Voids</th>
                        <th className="text-right">Void value</th>
                        <th className="text-right">Refunds</th>
                        <th className="text-right">Discounts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.staffId ?? 'unattributed'}>
                          <td className="font-bold">{row.staffName}</td>
                          <td className="text-right font-mono">{row.voids}</td>
                          <td
                            className={cx(
                              'text-right font-mono',
                              row.voidValue > 0 ? 'text-error' : ''
                            )}>
                            {formatVnd(row.voidValue)}
                          </td>
                          <td className="text-right font-mono">
                            {row.refunds} ({formatVnd(row.refundValue)})
                          </td>
                          <td className="text-right font-mono">
                            {formatVnd(row.discounts)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Usage variance</h2>
            {(() => {
              const rows = usageVariance(data).slice(0, 10);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No consumption data yet.
                  </p>
                );
              }
              return (
                <>
                  <p className="text-base-content/50 mt-2 text-xs">
                    Recorded usage minus theoretical recipe consumption —
                    positive variance means over-use or unrecorded waste.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Ingredient</th>
                          <th className="text-right">Theoretical</th>
                          <th className="text-right">Actual</th>
                          <th className="text-right">Variance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.ingredientId}>
                            <td>{row.name}</td>
                            <td className="text-right font-mono">
                              {row.theoretical.toFixed(1)} {row.unit}
                            </td>
                            <td className="text-right font-mono">
                              {row.actualUsage.toFixed(1)} {row.unit}
                            </td>
                            <td className="text-right">
                              <span
                                className={cx(
                                  'badge badge-sm',
                                  row.variancePercent !== null &&
                                    row.variancePercent > 10
                                    ? 'badge-error'
                                    : row.variance > 0
                                      ? 'badge-warning'
                                      : 'badge-ghost'
                                )}>
                                {row.variance > 0 ? '+' : ''}
                                {row.variance.toFixed(1)}
                                {row.variancePercent !== null
                                  ? ` (${row.variancePercent.toFixed(0)}%)`
                                  : ''}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Stock depletion forecast</h2>
            {(() => {
              const rows = stockDepletion(data, now).slice(0, 10);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No ingredients configured.
                  </p>
                );
              }
              return (
                <>
                  <p className="text-base-content/50 mt-2 text-xs">
                    Days of stock remaining at the trailing 14-day usage rate.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <table className="table-xs table">
                      <thead>
                        <tr>
                          <th>Ingredient</th>
                          <th className="text-right">On hand</th>
                          <th className="text-right">Daily use</th>
                          <th className="text-right">Days left</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.ingredientId}>
                            <td>{row.name}</td>
                            <td className="text-right font-mono">
                              {row.onHand} {row.unit}
                            </td>
                            <td className="text-right font-mono">
                              {row.dailyUsage.toFixed(1)}
                            </td>
                            <td className="text-right">
                              {row.daysRemaining === null ? (
                                <span className="badge badge-ghost badge-sm">
                                  no usage
                                </span>
                              ) : (
                                <span
                                  className={cx(
                                    'badge badge-sm',
                                    row.daysRemaining < 3
                                      ? 'badge-error'
                                      : row.daysRemaining < 7
                                        ? 'badge-warning'
                                        : 'badge-ghost'
                                  )}>
                                  {row.daysRemaining.toFixed(1)}d
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Item velocity — 7d vs prior 7d</h2>
            {(() => {
              const rows = itemVelocity(data.orders, now).slice(0, 10);
              if (rows.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed sales in the last two weeks.
                  </p>
                );
              }
              return (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-xs table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th className="text-right">This week</th>
                        <th className="text-right">Prior</th>
                        <th className="text-right">Trend</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.menuItemId}>
                          <td>{row.name}</td>
                          <td className="text-right font-mono">
                            {row.currentUnits}
                          </td>
                          <td className="text-right font-mono">
                            {row.previousUnits}
                          </td>
                          <td className="text-right">
                            {row.changePercent === null ? (
                              <span className="badge badge-success badge-sm">
                                new
                              </span>
                            ) : (
                              <span
                                className={cx(
                                  'badge badge-sm',
                                  row.changePercent > 10
                                    ? 'badge-success'
                                    : row.changePercent < -10
                                      ? 'badge-error'
                                      : 'badge-ghost'
                                )}>
                                {row.changePercent > 0 ? '+' : ''}
                                {row.changePercent.toFixed(0)}%
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
        </div>
        <Card>
          <h2 className="text-lg font-black">Losses — waste, voids & refunds</h2>
          {(() => {
            const losses = buildLossReport(data);
            if (losses.total === 0) {
              return (
                <p className="text-base-content/50 mt-4 text-sm">
                  No recorded losses — waste, voided lines and refunds appear
                  here.
                </p>
              );
            }
            return (
              <>
                <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="text-base-content/50 text-xs">Waste</p>
                    <p className="font-mono font-bold">
                      {formatVnd(losses.wasteCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">
                      Voided lines ({losses.voidedLineCount})
                    </p>
                    <p className="font-mono font-bold">
                      {formatVnd(losses.voidedValue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-base-content/50 text-xs">
                      Refunds ({losses.refundCount})
                    </p>
                    <p className="font-mono font-bold">
                      {formatVnd(losses.refundAmount)}
                    </p>
                  </div>
                </div>
                <div className="border-base-300 mt-3 flex justify-between border-t border-dashed pt-2 text-sm font-black">
                  <span>Total losses</span>
                  <span className="text-error font-mono">
                    {formatVnd(losses.total)}
                  </span>
                </div>
                {losses.wasteByIngredient.length > 0 ? (
                  <div className="mt-3 space-y-1">
                    {losses.wasteByIngredient.slice(0, 6).map((row) => (
                      <div
                        key={row.ingredientId}
                        className="flex justify-between text-xs">
                        <span>
                          {data.ingredients.find(
                            (ingredient) => ingredient.id === row.ingredientId
                          )?.name ?? row.ingredientId}{' '}
                          <span className="text-base-content/45">
                            ×{row.quantity}
                          </span>
                        </span>
                        <span className="font-mono">
                          {formatVnd(row.cost)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {(() => {
                  const reasons = wasteByReason(data);
                  if (reasons.length === 0) return null;
                  return (
                    <div className="border-base-300 mt-3 border-t border-dashed pt-2">
                      <p className="text-base-content/50 mb-1 text-xs font-bold">
                        Waste by reason
                      </p>
                      <div className="space-y-1">
                        {reasons.map((row) => (
                          <div
                            key={row.reason}
                            className="flex justify-between text-xs">
                            <span>
                              {row.reason}{' '}
                              <span className="text-base-content/45">
                                ×{row.movements}
                              </span>
                            </span>
                            <span className="font-mono">
                              {formatVnd(row.cost)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </>
            );
          })()}
        </Card>
        <Card>
          <h2 className="text-lg font-black">Sales by hour of day</h2>
          {(() => {
            const rows = salesByHour(data.orders);
            const totalSales = rows.reduce((sum, row) => sum + row.netSales, 0);
            if (totalSales === 0) {
              return (
                <p className="text-base-content/50 mt-4 text-sm">
                  No completed sales yet.
                </p>
              );
            }
            const max = Math.max(...rows.map((row) => row.netSales), 1);
            const peak = rows.reduce((best, row) =>
              row.netSales > best.netSales ? row : best
            );
            return (
              <>
                <p className="text-base-content/55 mt-2 text-xs">
                  Peak hour{' '}
                  <span className="font-mono font-bold">
                    {String(peak.hour).padStart(2, '0')}:00
                  </span>{' '}
                  — {formatVnd(peak.netSales)} across {peak.orders} order(s)
                </p>
                <div className="mt-3 flex h-28 items-end gap-px">
                  {rows.map((row) => (
                    <div
                      key={row.hour}
                      className="group relative flex-1"
                      title={`${String(row.hour).padStart(2, '0')}:00 — ${formatVnd(row.netSales)} · ${row.orders} order(s)`}>
                      <div
                        className="bg-neutral/70 group-hover:bg-neutral w-full rounded-t-sm"
                        style={{
                          height: `${Math.max(
                            (row.netSales / max) * 100,
                            row.netSales > 0 ? 4 : 1
                          )}%`,
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="text-base-content/40 mt-1 flex justify-between font-mono text-[10px]">
                  <span>00</span>
                  <span>06</span>
                  <span>12</span>
                  <span>18</span>
                  <span>23</span>
                </div>
              </>
            );
          })()}
        </Card>
        <Card>
          <h2 className="text-lg font-black">Sales — last 14 days</h2>
          {(() => {
            const trend = dailySalesTrend(data.orders, 14);
            const max = Math.max(...trend.map((row) => row.total), 1);
            const totalSales = trend.reduce((sum, row) => sum + row.total, 0);
            if (totalSales === 0) {
              return (
                <p className="text-base-content/50 mt-4 text-sm">
                  No completed sales in the last 14 days.
                </p>
              );
            }
            return (
              <div className="mt-4 flex h-36 items-end gap-1">
                {trend.map((row) => (
                  <div
                    key={row.date}
                    className="group relative flex-1"
                    title={`${row.date}: ${formatVnd(row.total)} · ${row.count} order(s)`}>
                    <div
                      className="bg-neutral/80 group-hover:bg-neutral w-full rounded-t"
                      style={{
                        height: `${Math.max((row.total / max) * 100, row.total > 0 ? 4 : 1)}%`,
                        minHeight: row.total > 0 ? '4px' : '1px',
                      }}
                    />
                    <span className="text-base-content/40 mt-1 block rotate-45 font-mono text-[9px]">
                      {row.date.slice(5)}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}
        </Card>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-black">Kitchen prep time</h2>
            {(() => {
              const prep = prepTimeByStation(data.orders);
              if (prep.length === 0) {
                return (
                  <p className="text-base-content/50 mt-4 text-sm">
                    No completed production yet — averages appear once items
                    reach ready.
                  </p>
                );
              }
              return (
                <div className="mt-4 space-y-3">
                  {prep.map((row) => (
                    <div
                      key={row.station}
                      className="flex items-center justify-between text-sm">
                      <span>
                        {stationLabel(row.station)}
                        <span className="text-base-content/40 ml-2 text-xs">
                          {row.count} items
                        </span>
                      </span>
                      <span className="font-mono font-bold">
                        {row.averageMinutes} min
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>
          <Card>
            <h2 className="text-lg font-black">Shift X/Z-reports</h2>
            {data.shifts.length === 0 ? (
              <p className="text-base-content/50 mt-4 text-sm">
                No shifts recorded yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {[...data.shifts]
                  .sort(
                    (a, b) =>
                      new Date(b.openedAt).getTime() -
                      new Date(a.openedAt).getTime()
                  )
                  .slice(0, 6)
                  .map((shift) => (
                    <div
                      key={shift.id}
                      className="border-base-300 flex items-center justify-between rounded-xl border px-3 py-2">
                      <div>
                        <div className="text-sm font-bold">
                          {shift.label}
                          <span
                            className={`badge badge-xs ml-2 ${shift.status === 'open' ? 'badge-success' : 'badge-ghost'}`}>
                            {shift.status}
                          </span>
                        </div>
                        <div className="text-base-content/45 text-xs">
                          {shift.cashier} · {formatTime(shift.openedAt)}
                        </div>
                        {shift.handoverNote ? (
                          <div className="mt-1 text-xs italic">
                            → {shift.handoverNote}
                          </div>
                        ) : null}
                      </div>
                      <button
                        className="btn btn-outline btn-xs"
                        onClick={() => setZReportShiftId(shift.id)}>
                        <PiPrinter />{' '}
                        {shift.status === 'open' ? 'X-report' : 'Z-report'}
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </Card>
        </div>
        <Card>
          <h2 className="text-lg font-black">Cash pay-ins & pay-outs</h2>
          {currentShift ? (
            <>
              <form
                className="mt-4 grid gap-2 sm:grid-cols-[110px_120px_1fr_auto]"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      pos.recordCashEvent({
                        shiftId: currentShift.id,
                        type: cashType,
                        amount: Number(cashAmount),
                        note: cashNote,
                      }),
                    cashType === 'noSale' ? 'No-sale drawer open recorded.' : cashType === 'payIn' ? 'Pay-in recorded.' : 'Pay-out recorded.'
                  );
                  setCashAmount('');
                  setCashNote('');
                }}>
                <select
                  className="select select-bordered select-sm"
                  aria-label="Cash event type"
                  value={cashType}
                  onChange={(event) =>
                    setCashType(event.target.value as 'payIn' | 'payOut' | 'noSale')
                  }>
                  <option value="payOut">Pay-out</option>
                  <option value="payIn">Pay-in</option>
                  <option value="noSale">No-sale open</option>
                </select>
                <input
                  className="input input-bordered input-sm"
                  type="number"
                  min="0"
                  placeholder="Amount"
                  disabled={cashType === 'noSale'}
                  value={cashType === 'noSale' ? '' : cashAmount}
                  onChange={(event) => setCashAmount(event.target.value)}
                />
                <input
                  className="input input-bordered input-sm"
                  placeholder={
                    cashType === 'noSale'
                      ? 'Reason required — e.g. change for a customer'
                      : 'Reason (e.g. supplier COD, float top-up)'
                  }
                  value={cashNote}
                  onChange={(event) => setCashNote(event.target.value)}
                />
                <button className="btn btn-primary btn-sm" type="submit">
                  Record
                </button>
              </form>
              <div className="mt-3 space-y-1">
                {(data.cashEvents ?? [])
                  .filter((event) => event.shiftId === currentShift.id)
                  .slice(0, 8)
                  .map((event) => (
                    <div
                      key={event.id}
                      className="flex items-center justify-between text-sm">
                      <span>
                        <span
                          className={cx(
                            'badge badge-xs mr-2',
                            event.type === 'payIn'
                              ? 'badge-success'
                              : event.type === 'noSale'
                                ? 'badge-error'
                                : 'badge-warning'
                          )}>
                          {event.type === 'payIn'
                            ? 'in'
                            : event.type === 'noSale'
                              ? 'no-sale'
                              : 'out'}
                        </span>
                        {event.note || '—'}
                        <span className="text-base-content/40 ml-2 text-xs">
                          {formatTime(event.createdAt)}
                        </span>
                      </span>
                      <span className="font-mono">
                        {event.type === 'noSale'
                          ? '—'
                          : `${event.type === 'payIn' ? '+' : '−'}${formatVnd(event.amount)}`}
                      </span>
                    </div>
                  ))}
                {(data.cashEvents ?? []).filter(
                  (event) => event.shiftId === currentShift.id
                ).length === 0 ? (
                  <p className="text-base-content/45 text-sm">
                    No cash events recorded this shift.
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <p className="text-base-content/50 mt-4 text-sm">
              Open a shift to record pay-ins and pay-outs.
            </p>
          )}
        </Card>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-black">Open shift</h2>
            <form
              className="mt-4 grid gap-3 sm:grid-cols-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  () => pos.openShift(cashier, Number(openingCash)),
                  'Shift opened.'
                );
              }}>
              <input
                className="input input-bordered input-sm"
                placeholder="Cashier"
                value={cashier}
                onChange={(event) => setCashier(event.target.value)}
              />
              <input
                className="input input-bordered input-sm"
                type="number"
                min="0"
                value={openingCash}
                onChange={(event) => setOpeningCash(event.target.value)}
              />
              <button
                className="btn btn-primary btn-sm"
                type="submit"
                disabled={Boolean(currentShift)}>
                Open
              </button>
            </form>
          </Card>
          <Card>
            <h2 className="text-lg font-black">Close shift</h2>
            {(() => {
              if (!currentShift) return null;
              const warnings: string[] = [];
              const openChecks = data.orders.filter(
                (order) =>
                  order.status !== 'completed' && order.status !== 'cancelled'
              ).length;
              if (openChecks > 0) {
                warnings.push(
                  `${openChecks} check(s) still open — close or cancel them first`
                );
              }
              const clockedIn = (data.timeClock ?? []).filter(
                (entry) => !entry.clockOutAt
              ).length;
              if (clockedIn > 0) {
                warnings.push(`${clockedIn} staff still clocked in`);
              }
              const exposure = data.customers.reduce((sum, customer) => {
                const balance = customerTabBalance(
                  data.orders,
                  data.tabSettlements ?? [],
                  customer.id
                );
                return sum + (balance > 0 ? balance : 0);
              }, 0);
              if (exposure > 0) {
                warnings.push(
                  `${formatVnd(exposure)} outstanding on house accounts`
                );
              }
              if (warnings.length === 0) {
                return (
                  <p className="text-success mt-2 text-xs font-bold">
                    ✓ Nothing outstanding — safe to close
                  </p>
                );
              }
              return (
                <ul className="mt-2 space-y-0.5">
                  {warnings.map((warning) => (
                    <li
                      key={warning}
                      className="text-warning text-xs font-bold"
                    >
                      ⚠ {warning}
                    </li>
                  ))}
                </ul>
              );
            })()}
            <form
              className="mt-4 grid gap-3 sm:grid-cols-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!currentShift) return;
                const entries = CASH_DENOMINATIONS.map((denomination) => ({
                  denomination,
                  count: Number(denomCounts[denomination] ?? 0) || 0,
                })).filter((entry) => entry.count > 0);
                run(
                  () =>
                    pos.closeShift(
                      currentShift.id,
                      Number(closingCash),
                      entries.length > 0 ? entries : undefined,
                      handoverNote
                    ),
                  'Shift closed.'
                );
                setDenomCounts({});
                setShowDenomCount(false);
                setHandoverNote('');
              }}>
              <input
                className="input input-bordered input-sm sm:col-span-2"
                type="number"
                min="0"
                placeholder="Counted closing cash"
                value={closingCash}
                onChange={(event) => setClosingCash(event.target.value)}
              />
              <input
                className="input input-bordered input-sm sm:col-span-3"
                placeholder="Handover note for the next shift (optional)"
                aria-label="Handover note"
                value={handoverNote}
                onChange={(event) => setHandoverNote(event.target.value)}
              />
              <button
                className="btn btn-outline btn-sm"
                type="submit"
                disabled={!currentShift}>
                Close
              </button>
              <div className="sm:col-span-3">
                <button
                  className="btn btn-ghost btn-xs"
                  type="button"
                  disabled={!currentShift}
                  onClick={() => setShowDenomCount((open) => !open)}>
                  {showDenomCount ? 'Hide' : 'Count by denominations'}
                </button>
                {showDenomCount ? (
                  <div className="mt-2 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      {CASH_DENOMINATIONS.map((denomination) => (
                        <label
                          key={denomination}
                          className="flex items-center gap-1 text-xs">
                          <span className="w-16 text-right font-mono">
                            {formatVnd(denomination)}
                          </span>
                          <span>×</span>
                          <input
                            className="input input-bordered input-xs w-14 font-mono"
                            type="number"
                            min="0"
                            value={denomCounts[denomination] ?? ''}
                            onChange={(event) => {
                              const next = {
                                ...denomCounts,
                                [denomination]: event.target.value,
                              };
                              setDenomCounts(next);
                              const total = CASH_DENOMINATIONS.reduce(
                                (sum, denom) =>
                                  sum +
                                  denom * (Number(next[denom] ?? 0) || 0),
                                0
                              );
                              setClosingCash(String(total));
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    <p className="text-base-content/55 text-xs">
                      Counted total auto-fills the closing cash above.
                    </p>
                  </div>
                ) : null}
              </div>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  function renderSettingsScreen() {
    return (
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-black">Restaurant profile</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Printed on every receipt and ticket.
          </p>
          <form
            className="mt-4 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              run(
                () =>
                  pos.updateRestaurantProfile({
                    name: String(form.get('restaurantName') ?? ''),
                    address: String(form.get('restaurantAddress') ?? ''),
                    phone: String(form.get('restaurantPhone') ?? ''),
                    receiptFooter: String(
                      form.get('receiptFooter') ?? ''
                    ).trim(),
                    blindClose: form.get('blindClose') === 'on',
                    discountApprovalThreshold:
                      Number(form.get('discountApprovalThreshold')) || 0,
                  }),
                'Profile updated.'
              );
            }}>
            <label className="block text-sm">
              <span className="text-base-content/50">Name</span>
              <input
                className="input input-bordered input-sm mt-1 w-full"
                name="restaurantName"
                required
                defaultValue={data.restaurant.name}
                key={`name-${data.restaurant.name}`}
              />
            </label>
            <label className="block text-sm">
              <span className="text-base-content/50">Address</span>
              <input
                className="input input-bordered input-sm mt-1 w-full"
                name="restaurantAddress"
                defaultValue={data.restaurant.address}
                key={`addr-${data.restaurant.address}`}
              />
            </label>
            <label className="block text-sm">
              <span className="text-base-content/50">Phone</span>
              <input
                className="input input-bordered input-sm mt-1 w-full"
                name="restaurantPhone"
                defaultValue={data.restaurant.phone}
                key={`phone-${data.restaurant.phone}`}
              />
            </label>
            <label className="block text-sm">
              <span className="text-base-content/50">
                Receipt footer message
              </span>
              <input
                className="input input-bordered input-sm mt-1 w-full"
                name="receiptFooter"
                placeholder="Thank you — see you again!"
                defaultValue={data.restaurant.receiptFooter ?? ''}
                key={`footer-${data.restaurant.receiptFooter ?? ''}`}
              />
            </label>
            <label className="block text-sm">
              <span className="text-base-content/50">
                Discount approval threshold (đ — 0 disables)
              </span>
              <input
                className="input input-bordered input-sm mt-1 w-full text-right font-mono"
                name="discountApprovalThreshold"
                type="number"
                min="0"
                step="1000"
                defaultValue={data.restaurant.discountApprovalThreshold ?? 0}
                key={`thresh-${data.restaurant.discountApprovalThreshold ?? 0}`}
              />
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                name="blindClose"
                defaultChecked={data.restaurant.blindClose ?? false}
                key={`blind-${data.restaurant.blindClose ?? false}`}
              />
              Blind close — hide expected cash until the shift is counted
            </label>
            <button className="btn btn-primary btn-sm" type="submit">
              Save profile
            </button>
          </form>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Delivery zones</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Flat per-zone delivery fees. Assign a zone on any delivery check —
            the fee is snapshotted onto the order and itemized on the receipt.
          </p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              run(
                () =>
                  pos.upsertDeliveryZone({
                    name: String(form.get('zoneName') ?? ''),
                    fee: Number(form.get('zoneFee') ?? 0),
                  }),
                'Delivery zone saved.'
              );
              event.currentTarget.reset();
            }}>
            <input
              className="input input-bordered input-sm w-full"
              name="zoneName"
              placeholder="Zone name — inner city, suburbs..."
              aria-label="Zone name"
              required
            />
            <input
              className="input input-bordered input-sm w-28 text-right font-mono"
              name="zoneFee"
              type="number"
              min="0"
              placeholder="Fee"
              aria-label="Zone fee"
              required
            />
            <button className="btn btn-neutral btn-sm" type="submit">
              <PiPlus /> Add
            </button>
          </form>
          <div className="mt-3 space-y-1">
            {(data.restaurant.deliveryZones ?? []).map((zone) => (
              <div
                key={zone.id}
                className="flex items-center justify-between gap-2 text-sm">
                <span className="font-bold">{zone.name}</span>
                <span className="flex items-center gap-2">
                  <span className="font-mono">{formatVnd(zone.fee)}</span>
                  <button
                    className="btn btn-ghost btn-xs"
                    aria-label={`Remove zone ${zone.name}`}
                    onClick={() =>
                      run(
                        () => pos.removeDeliveryZone(zone.id),
                        'Delivery zone removed.'
                      )
                    }>
                    Remove
                  </button>
                </span>
              </div>
            ))}
            {(data.restaurant.deliveryZones ?? []).length === 0 ? (
              <p className="text-base-content/40 text-sm">
                No zones yet — delivery orders carry no fee until zones exist.
              </p>
            ) : null}
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Service charge by channel</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            The default rate applies to dine-in service. Set a percentage on a
            channel to override it, or clear the field to fall back.
          </p>
          <div className="mt-4 space-y-2">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="font-bold">Default (dine-in)</span>
              <span className="flex items-center gap-1">
                <input
                  className="input input-bordered input-xs w-16 text-right font-mono"
                  type="number"
                  min="0"
                  max="100"
                  key={`default-${data.restaurant.serviceChargeRate}`}
                  defaultValue={Math.round(
                    data.restaurant.serviceChargeRate * 100
                  )}
                  onBlur={(event) => {
                    const percent = Number(event.target.value) || 0;
                    if (
                      percent !==
                      Math.round(data.restaurant.serviceChargeRate * 100)
                    ) {
                      run(
                        () =>
                          pos.updateServiceChargeConfig({
                            defaultRate: percent / 100,
                            byChannel:
                              data.restaurant.serviceChargeByChannel ?? {},
                          }),
                        'Service charge updated.'
                      );
                    }
                  }}
                />
                <span className="text-xs">%</span>
              </span>
            </label>
            {(Object.keys(CHANNEL_LABELS) as OrderChannel[]).map((channel) => {
              const override =
                data.restaurant.serviceChargeByChannel?.[channel];
              return (
                <label
                  key={channel}
                  className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-base-content/60">
                    {CHANNEL_LABELS[channel]}
                  </span>
                  <span className="flex items-center gap-1">
                    <input
                      className="input input-bordered input-xs w-16 text-right font-mono"
                      type="number"
                      min="0"
                      max="100"
                      placeholder={
                        channel === 'dineIn'
                          ? String(
                              Math.round(data.restaurant.serviceChargeRate * 100)
                            )
                          : '0'
                      }
                      key={`${channel}-${override ?? 'none'}`}
                      defaultValue={
                        override !== undefined
                          ? Math.round(override * 100)
                          : ''
                      }
                      aria-label={`${CHANNEL_LABELS[channel]} service charge`}
                      onBlur={(event) => {
                        const raw = event.target.value.trim();
                        const percent = raw === '' ? undefined : Number(raw) || 0;
                        const current =
                          override !== undefined
                            ? Math.round(override * 100)
                            : undefined;
                        if (percent !== current) {
                          run(
                            () =>
                              pos.updateServiceChargeConfig({
                                defaultRate: data.restaurant.serviceChargeRate,
                                byChannel: {
                                  ...data.restaurant.serviceChargeByChannel,
                                  [channel]: percent === undefined
                                    ? undefined
                                    : percent / 100,
                                },
                              }),
                            'Service charge updated.'
                          );
                        }
                      }}
                    />
                    <span className="text-xs">%</span>
                  </span>
                </label>
              );
            })}
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Team & PIN access</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Staff sign in with a 4-digit PIN at the terminal. New orders are
            attributed to the signed-in operator.
          </p>
          <form
            className="mt-4 grid grid-cols-[1fr_110px_90px_auto] items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              run(() => {
                pos.createStaff({
                  name: staffName,
                  role: staffRole,
                  pin: staffPin,
                });
                setStaffName('');
                setStaffPin('');
              }, 'Team member added.');
            }}>
            <input
              className="input input-bordered input-sm"
              placeholder="Name"
              value={staffName}
              onChange={(event) => setStaffName(event.target.value)}
            />
            <select
              className="select select-bordered select-sm"
              value={staffRole}
              aria-label="Staff role"
              onChange={(event) => setStaffRole(event.target.value as StaffRole)}>
              {(['manager', 'cashier', 'server', 'kitchen'] as StaffRole[]).map(
                (role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                )
              )}
            </select>
            <input
              className="input input-bordered input-sm font-mono"
              placeholder="PIN"
              inputMode="numeric"
              maxLength={4}
              value={staffPin}
              aria-label="Staff PIN"
              onChange={(event) => setStaffPin(event.target.value)}
            />
            <button className="btn btn-primary btn-sm" type="submit">
              <PiPlus /> Add
            </button>
          </form>
          <div className="mt-4 space-y-2">
            {(data.staff ?? []).map((member) => {
              const clockedIn = (data.timeClock ?? []).some(
                (entry) => entry.staffId === member.id && !entry.clockOutAt
              );
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    <span className="font-bold">{member.name}</span>
                    <span className="text-base-content/45 ml-2 text-xs">
                      {member.role}
                    </span>
                    {clockedIn ? (
                      <span className="badge badge-success badge-xs ml-2">
                        clocked in
                      </span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-1">
                    <button
                      className={cx(
                        'btn btn-xs',
                        clockedIn ? 'btn-warning' : 'btn-outline'
                      )}
                      disabled={!member.active}
                      aria-label={`${clockedIn ? 'Clock out' : 'Clock in'} ${member.name}`}
                      onClick={() =>
                        run(
                          () =>
                            clockedIn
                              ? pos.clockOut(member.id)
                              : pos.clockIn(member.id),
                          clockedIn ? 'Clocked out.' : 'Clocked in.'
                        )
                      }>
                      {clockedIn ? 'Clock out' : 'Clock in'}
                    </button>
                    <button
                      className={cx(
                        'btn btn-xs',
                        member.active ? 'btn-success' : 'btn-ghost'
                      )}
                      onClick={() =>
                        run(
                          () => pos.toggleStaff(member.id),
                          member.active
                            ? 'Staff deactivated.'
                            : 'Staff activated.'
                        )
                      }>
                      {member.active ? 'active' : 'inactive'}
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Shift schedule</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Plan upcoming staff shifts — informational rota for the team.
          </p>
          <form
            className="mt-3 grid grid-cols-2 gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              run(
                () =>
                  pos.addShiftPlan({
                    staffId: String(form.get('staffId') ?? ''),
                    date: String(form.get('date') ?? ''),
                    startTime: String(form.get('startTime') ?? ''),
                    endTime: String(form.get('endTime') ?? ''),
                    note: String(form.get('note') ?? '') || undefined,
                  }),
                'Shift planned.'
              );
              event.currentTarget.reset();
            }}>
            <select
              className="select select-bordered select-xs"
              name="staffId"
              aria-label="Shift staff member"
              required
            >
              <option value="">Staff member…</option>
              {(data.staff ?? [])
                .filter((member) => member.active)
                .map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
            </select>
            <input
              className="input input-bordered input-xs"
              type="date"
              name="date"
              aria-label="Shift date"
              required
            />
            <input
              className="input input-bordered input-xs"
              type="time"
              name="startTime"
              aria-label="Shift start"
              required
            />
            <input
              className="input input-bordered input-xs"
              type="time"
              name="endTime"
              aria-label="Shift end"
              required
            />
            <input
              className="input input-bordered input-xs col-span-2"
              name="note"
              placeholder="Note (optional)"
              aria-label="Shift note"
            />
            <button
              className="btn btn-neutral btn-xs col-span-2"
              type="submit">
              Plan shift
            </button>
          </form>
          <ul className="mt-3 space-y-1">
            {(data.shiftPlans ?? [])
              .slice()
              .sort((a, b) =>
                `${a.date}T${a.startTime}`.localeCompare(
                  `${b.date}T${b.startTime}`
                )
              )
              .slice(0, 12)
              .map((plan) => (
                <li
                  key={plan.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-bold">
                      {data.staff?.find((member) => member.id === plan.staffId)
                        ?.name ?? plan.staffId}
                    </span>{' '}
                    <span className="text-base-content/50 font-mono text-xs">
                      {plan.date.slice(5)} {plan.startTime}–{plan.endTime}
                    </span>
                    {plan.note && (
                      <span className="text-base-content/40 text-xs">
                        {' '}
                        · {plan.note}
                      </span>
                    )}
                  </span>
                  <button
                    className="btn btn-ghost btn-xs text-error"
                    aria-label={`Remove shift for ${data.staff?.find((member) => member.id === plan.staffId)?.name ?? plan.staffId}`}
                    onClick={() =>
                      run(() => pos.removeShiftPlan(plan.id), 'Shift removed.')
                    }>
                    ×
                  </button>
                </li>
              ))}
            {(data.shiftPlans ?? []).length === 0 && (
              <li className="text-base-content/50 text-sm">
                No shifts planned yet.
              </li>
            )}
          </ul>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Punch correction</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Fix missed or wrong clock punches — edits are immediate, so
            correct them with the staff member present.
          </p>
          <div className="mt-3 space-y-2">
            {[...(data.timeClock ?? [])]
              .sort((a, b) => b.clockInAt.localeCompare(a.clockInAt))
              .slice(0, 6)
              .map((entry) => {
                const member = (data.staff ?? []).find(
                  (candidate) => candidate.id === entry.staffId
                );
                return (
                  <form
                    key={entry.id}
                    className="border-base-300 flex flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5 text-xs"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      const clockIn = String(form.get('clockIn') ?? '');
                      const clockOut = String(form.get('clockOut') ?? '');
                      run(
                        () =>
                          pos.correctTimePunch(
                            entry.id,
                            new Date(clockIn).toISOString(),
                            clockOut ? new Date(clockOut).toISOString() : undefined
                          ),
                        'Punch corrected.'
                      );
                    }}>
                    <span className="w-24 font-bold">
                      {member?.name ?? 'Unknown'}
                    </span>
                    <input
                      className="input input-bordered input-xs font-mono"
                      type="datetime-local"
                      name="clockIn"
                      aria-label="Punch clock-in"
                      defaultValue={entry.clockInAt.slice(0, 16)}
                      required
                    />
                    <span>→</span>
                    <input
                      className="input input-bordered input-xs font-mono"
                      type="datetime-local"
                      name="clockOut"
                      aria-label="Punch clock-out"
                      defaultValue={entry.clockOutAt?.slice(0, 16) ?? ''}
                    />
                    <button className="btn btn-ghost btn-xs" type="submit">
                      Save
                    </button>
                  </form>
                );
              })}
            {(data.timeClock ?? []).length === 0 ? (
              <p className="text-base-content/40 text-sm">
                No punches recorded yet.
              </p>
            ) : null}
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Workspace data</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Export a portable JSON workspace, import a backup, or reset the
            demo. Data stays in localStorage unless exported.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button className="btn btn-outline btn-sm" onClick={exportFile}>
              <PiDownloadSimple /> Export JSON
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={exportAccounting}
              title="Invoice-shaped export of completed orders for accounting handoff">
              <PiReceipt /> Accounting export
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() =>
                requireManager(() => fileInputRef.current?.click())
              }>
              <PiUploadSimple /> Import JSON
            </button>
            <button
              className="btn btn-error btn-outline btn-sm"
              onClick={() =>
                requireManager(() =>
                  run(() => pos.resetWorkspace(), 'Demo workspace reset.')
                )
              }>
              <PiArrowCounterClockwise /> Reset demo
            </button>
          </div>
          <div className="border-base-300 mt-4 border-t pt-4">
            <p className="text-base-content/55 text-sm font-bold">
              Customer display
            </p>
            <p className="text-base-content/45 mt-1 text-xs">
              Open the second-screen customer view — in the desktop shell it
              opens as a native always-on-top window; in a browser it opens a
              new tab.
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm mt-2"
              onClick={() => {
                const tauri = (
                  window as unknown as {
                    __TAURI__?: { core?: { invoke?: (cmd: string) => Promise<unknown> } };
                  }
                ).__TAURI__;
                const invoke = tauri?.core?.invoke;
                if (invoke) {
                  void invoke('open_customer_display');
                  setNotice({
                    kind: 'success',
                    text: 'Customer display opened.',
                  });
                } else {
                  window.open('/?display', '_blank');
                }
              }}>
              <PiMonitor /> Open customer display
            </button>
          </div>
          <div className="border-base-300 mt-4 border-t pt-4">
            <p className="text-base-content/55 text-sm font-bold">
              Encrypted backup
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                className="input input-bordered input-sm w-48 font-mono"
                type="password"
                placeholder="Passphrase"
                aria-label="Backup passphrase"
                value={backupPassphrase}
                onChange={(event) => setBackupPassphrase(event.target.value)}
              />
              <button
                className="btn btn-outline btn-sm"
                onClick={exportEncrypted}>
                <PiLockKey /> Export encrypted
              </button>
            </div>
            <p className="text-base-content/45 mt-2 text-xs">
              AES-GCM encryption with a PBKDF2-derived key. Encrypted backups
              are detected automatically on import and ask for the passphrase.
            </p>
          </div>
          <div className="alert alert-warning mt-5 text-sm">
            <PiWarningCircle />
            <span>
              Approved or paid operational records should be corrected with new
              records rather than edited in place.
            </span>
          </div>
        </Card>
      </div>
    );
  }

  const moduleMeta: Record<ModuleId, { title: string; description: string }> = {
    dashboard: {
      title: 'Operations overview',
      description:
        'Real-time sales, service, kitchen and inventory signals for the current restaurant workspace.',
    },
    pos: {
      title: 'Register',
      description:
        'Create orders, configure menu items, send production work and close payments.',
    },
    menu: {
      title: 'Menu management',
      description:
        'Create items, tune prices and availability, and attach modifier groups or recipe lines.',
    },
    tables: {
      title: 'Tables & floor',
      description:
        'Seat parties, open checks, transfer tables and merge checks without losing kitchen state.',
    },
    kitchen: {
      title: 'Kitchen display',
      description:
        'Station-level production queues for hot kitchen, cold kitchen, bar and pass.',
    },
    inventory: {
      title: 'Inventory',
      description:
        'Ingredient stock, recipe-driven usage, receiving and reorder alerts.',
    },
    purchasing: {
      title: 'Purchasing',
      description:
        'Suppliers, purchase orders and delivery receiving with weighted-average costing.',
    },
    customers: {
      title: 'Customers',
      description:
        'Customer profiles, visit history, spend, tiers, favorites and loyalty points.',
    },
    reservations: {
      title: 'Reservations',
      description:
        'Book tables, capture occasion notes and seat guests directly into service.',
    },
    orders: {
      title: 'Online orders & history',
      description:
        'Review imported aggregator and web orders before they enter service, and reprint past receipts.',
    },
    reports: {
      title: 'Reports & shifts',
      description:
        'Channel mix, item performance, payment totals and transparent shift reconciliation.',
    },
    settings: {
      title: 'Settings & data',
      description:
        'Restaurant profile and portable local-first workspace controls.',
    },
  };

  const content =
    activeModule === 'dashboard'
      ? renderDashboardScreen()
      : activeModule === 'pos'
        ? renderRegisterScreen()
        : activeModule === 'menu'
          ? renderMenuScreen()
          : activeModule === 'tables'
            ? renderTablesScreen()
            : activeModule === 'kitchen'
              ? renderKitchenScreen()
              : activeModule === 'inventory'
                ? renderInventoryScreen()
                : activeModule === 'purchasing'
                  ? renderPurchasingScreen()
                  : activeModule === 'customers'
                    ? renderCustomersScreen()
                    : activeModule === 'reservations'
                      ? renderReservationsScreen()
                      : activeModule === 'orders'
                        ? renderOrdersScreen()
                        : activeModule === 'reports'
                          ? renderReportsScreen()
                          : renderSettingsScreen();

  if (displayMode) {
    return <CustomerDisplay />;
  }

  if (!pos.hydrated) {
    return <LoadingSkeleton />;
  }

  if (pos.hydrationError) {
    const downloadCorrupted = () => {
      if (!pos.corruptedPayload) return;
      const blob = new Blob([pos.corruptedPayload], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'open-pos-corrupted-workspace.json';
      anchor.click();
      URL.revokeObjectURL(url);
    };
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="card bg-base-100 border-base-300 w-full max-w-lg border shadow-xl">
          <div className="card-body items-center text-center">
            <PiWarningCircle className="text-error size-10" />
            <h1 className="text-xl font-black">Workspace data unreadable</h1>
            <p className="text-base-content/60 text-sm">{pos.hydrationError}</p>
            <p className="text-base-content/50 text-sm">
              Nothing has been overwritten yet. Download the unreadable data
              for manual repair, or start again with a fresh demo workspace.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {pos.corruptedPayload ? (
                <button
                  className="btn btn-outline btn-sm"
                  onClick={downloadCorrupted}>
                  <PiDownloadSimple /> Download data
                </button>
              ) : null}
              <button
                className="btn btn-outline btn-sm"
                onClick={() => fileInputRef.current?.click()}>
                <PiUploadSimple /> Import backup
              </button>
              <button
                className="btn btn-error btn-sm"
                onClick={() => pos.recoverWorkspace()}>
                Start fresh demo
              </button>
            </div>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            void file.text().then((json) => {
              try {
                pos.importWorkspace(json);
                pos.clearHydrationError();
              } catch {
                setNotice({
                  kind: 'error',
                  text: 'That file is not a valid workspace backup either.',
                });
              }
            });
          }}
        />
        {notice?.kind === 'error' ? (
          <div className="toast toast-top toast-end z-[60]">
            <div className="alert alert-error text-sm">
              <span>{notice.text}</span>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="bg-base-100 flex h-dvh overflow-hidden">
      <aside className="border-base-300 bg-base-200 hidden w-72 shrink-0 flex-col border-r lg:flex">
        <div className="border-base-300 flex h-16 items-center gap-3 border-b px-5">
          <span className="bg-neutral text-neutral-content grid size-10 place-items-center rounded-xl">
            <PiStorefront className="size-6" />
          </span>
          <div>
            <p className="leading-none font-black">Open POS</p>
            <p className="text-base-content/45 mt-1 text-xs">
              local-first F&B operations
            </p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {MODULES.map((module) => (
            <button
              key={module.id}
              className={cx(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition',
                activeModule === module.id
                  ? 'bg-neutral text-neutral-content'
                  : 'text-base-content/65 hover:bg-base-100 hover:text-base-content'
              )}
              onClick={() => setActiveModule(module.id)}>
              <module.icon className="size-5" />
              {module.label}
              {module.id === 'kitchen' ? (
                <span className="badge badge-sm ml-auto">
                  {openKitchenLines(data.orders).length}
                </span>
              ) : null}
              {module.id === 'inventory' && lowStock.length > 0 ? (
                <span className="badge badge-warning badge-sm ml-auto">
                  {lowStock.length}
                </span>
              ) : null}
            </button>
          ))}
        </nav>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="border-base-300 flex h-16 shrink-0 items-center gap-3 border-b px-4">
          <button
            className="btn btn-ghost btn-sm btn-square lg:hidden"
            aria-label="Toggle navigation"
            onClick={() => setMobileNavOpen((open) => !open)}>
            <PiCaretLeft />
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-black">
              {data.restaurant.name}
            </p>
            <p className="text-base-content/45 font-mono text-xs">
              {data.restaurant.phone} · offline-ready
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {currentShift ? (
              <span className="badge badge-success hidden sm:inline-flex">
                {currentShift.label} open
              </span>
            ) : (
              <span className="badge badge-warning hidden sm:inline-flex">
                no open shift
              </span>
            )}
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                setOperatorPickId(operatorId);
                setOperatorPin('');
                setOperatorModalOpen(true);
              }}>
              <PiUserCircle />
              {data.staff?.find((member) => member.id === operatorId)?.name ??
                'Sign in'}
            </button>
            <button
              className="btn btn-ghost btn-sm btn-square"
              aria-label="Toggle theme"
              onClick={() => changeTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? <PiMoon /> : <PiSun />}
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setActiveModule('pos')}>
              <PiPlus /> New sale
            </button>
          </div>
        </header>
        {notice ? (
          <div
            className={cx(
              'alert mx-4 mt-4 text-sm md:mx-6',
              notice.kind === 'error' ? 'alert-error' : 'alert-success'
            )}>
            <span>{notice.text}</span>
            <button
              className="btn btn-ghost btn-xs"
              onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
          <ModuleHeader
            title={moduleMeta[activeModule].title}
            description={moduleMeta[activeModule].description}
          />
          {content}
        </div>
      </main>
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            className="absolute inset-0 bg-black/35"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
          />
          <nav className="bg-base-100 border-base-300 relative h-full w-72 border-r p-3 shadow-2xl">
            <div className="mb-3 flex items-center gap-3 px-2 py-2">
              <span className="bg-neutral text-neutral-content grid size-9 place-items-center rounded-xl">
                <PiStorefront className="size-5" />
              </span>
              <span className="font-black">Open POS</span>
            </div>
            {MODULES.map((module) => (
              <button
                key={module.id}
                className={cx(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold',
                  activeModule === module.id
                    ? 'bg-neutral text-neutral-content'
                    : 'text-base-content/65 hover:bg-base-200'
                )}
                onClick={() => {
                  setActiveModule(module.id);
                  setMobileNavOpen(false);
                }}>
                <module.icon className="size-5" />
                {module.label}
              </button>
            ))}
          </nav>
        </div>
      ) : null}
      {ticketOrderId
        ? (() => {
            const order = data.orders.find(
              (candidate) => candidate.id === ticketOrderId
            );
            if (!order) return null;
            const groups = kitchenTicketLines(order);
            return (
              <div className="fixed inset-0 z-50 grid place-items-center p-4">
                <button
                  className="absolute inset-0 bg-black/35"
                  aria-label="Close kitchen ticket"
                  onClick={() => setTicketOrderId(null)}
                />
                <div className="card bg-base-100 border-base-300 print-area relative max-h-[90dvh] w-full max-w-md overflow-y-auto border shadow-2xl">
                  <div className="card-body">
                    <div className="text-center">
                      <h2 className="text-xl font-black">Kitchen ticket</h2>
                      <p className="font-mono text-sm font-bold">
                        {order.number}
                      </p>
                      <p className="text-base-content/50 font-mono text-xs">
                        {formatTime(order.openedAt)} ·{' '}
                        {CHANNEL_LABELS[order.channel]}
                        {order.tableId
                          ? ` · ${data.tables.find((table) => table.id === order.tableId)?.label ?? ''}`
                          : ''}
                        {order.guestCount ? ` · ${order.guestCount} guests` : ''}
                      </p>
                      {order.note ? (
                        <p className="mt-1 rounded bg-warning/15 px-2 py-1 text-xs font-bold">
                          {order.note}
                        </p>
                      ) : null}
                      {order.rush ? (
                        <p className="text-error mt-1 text-xs font-black">
                          RUSH ORDER
                        </p>
                      ) : null}
                    </div>
                    {groups.length === 0 ? (
                      <p className="text-base-content/50 mt-4 text-center text-sm">
                        No production items on this check.
                      </p>
                    ) : (
                      groups.map((group) => (
                        <div
                          key={group.station}
                          className="border-base-300 mt-4 border-t border-dashed pt-3">
                          <h3 className="text-sm font-black uppercase tracking-wide">
                            {stationLabel(group.station)}
                          </h3>
                          <div className="mt-2 space-y-2">
                            {group.lines.map((line) => (
                              <div key={line.id} className="text-sm">
                                <div className="flex justify-between gap-2">
                                  <span className="font-bold">
                                    {line.quantity} × {line.name}
                                  </span>
                                  <span className="text-base-content/40 font-mono text-xs">
                                    {line.status}
                                  </span>
                                </div>
                                {line.modifiers.length > 0 || line.note ? (
                                  <p className="text-base-content/55 text-xs">
                                    {line.modifiers
                                      .map((modifier) => modifier.name)
                                      .join(' · ')}
                                    {line.note ? ` · ${line.note}` : ''}
                                  </p>
                                ) : null}
                                {(() => {
                                  const allergens =
                                    data.menuItems.find(
                                      (item) => item.id === line.menuItemId
                                    )?.allergens ?? [];
                                  if (allergens.length === 0) return null;
                                  return (
                                    <p className="text-error text-xs font-black uppercase">
                                      ⚠ {allergens.join(' · ')}
                                    </p>
                                  );
                                })()}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                    {data.restaurant.receiptFooter ? (
                      <p className="text-base-content/55 mt-4 text-center text-xs italic">
                        {data.restaurant.receiptFooter}
                      </p>
                    ) : null}
                    <div className="print-hidden mt-5 grid grid-cols-2 gap-2">
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => window.print()}>
                        <PiPrinter /> Print
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => setTicketOrderId(null)}>
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        : null}
      {refundTargetId
        ? (() => {
            const order = data.orders.find(
              (candidate) => candidate.id === refundTargetId
            );
            if (!order) return null;
            const refundableLines = order.lines.filter(
              (line) => refundableQuantity(line, order) > 0
            );
            const requested = refundableLines
              .map((line) => ({
                lineId: line.id,
                quantity: Number(refundQuantities[line.id] ?? 0),
              }))
              .filter((entry) => entry.quantity > 0);
            const amount = refundAmountForLines(order, requested);
            return (
              <div className="fixed inset-0 z-50 grid place-items-center p-4">
                <button
                  className="absolute inset-0 bg-black/35"
                  aria-label="Close refund"
                  onClick={() => setRefundTargetId(null)}
                />
                <div className="card bg-base-100 border-base-300 print-area relative max-h-[90dvh] w-full max-w-md overflow-y-auto border shadow-2xl">
                  <div className="card-body">
                    <h2 className="text-lg font-black">
                      Refund {order.number}
                    </h2>
                    <p className="text-base-content/50 text-xs">
                      Choose quantities to refund. Inventory is restocked from
                      recipes and the payment is recorded as a negative
                      tender.
                    </p>
                    {refundableLines.length === 0 ? (
                      <p className="text-base-content/50 mt-4 text-sm">
                        Nothing remains refundable on this check.
                      </p>
                    ) : (
                      <form
                        className="mt-4 space-y-3"
                        onSubmit={(event) => {
                          event.preventDefault();
                          requireManager(() => {
                            run(
                              () =>
                                pos.refundOrder({
                                  orderId: order.id,
                                  lines: requested,
                                  method: refundMethod,
                                  note: refundNote,
                                  reason: refundReason,
                                }),
                              `Refunded ${formatVnd(amount)}.`
                            );
                            setRefundTargetId(null);
                          });
                        }}>
                        {refundableLines.map((line) => {
                          const max = refundableQuantity(line, order);
                          return (
                            <div
                              key={line.id}
                              className="grid grid-cols-[1fr_96px] items-center gap-2">
                              <span className="text-sm">
                                {line.name}
                                <span className="text-base-content/40 ml-2 text-xs">
                                  {max} refundable
                                </span>
                              </span>
                              <input
                                className="input input-bordered input-xs"
                                type="number"
                                min="0"
                                max={max}
                                aria-label={`Refund quantity for ${line.name}`}
                                placeholder="0"
                                value={refundQuantities[line.id] ?? ''}
                                onChange={(event) =>
                                  setRefundQuantities((current) => ({
                                    ...current,
                                    [line.id]: event.target.value,
                                  }))
                                }
                              />
                            </div>
                          );
                        })}
                        <select
                          className="select select-bordered select-sm w-full"
                          aria-label="Refund payment method"
                          value={refundMethod}
                          onChange={(event) =>
                            setRefundMethod(
                              event.target.value as PaymentMethod
                            )
                          }>
                          <option value="cash">Cash</option>
                          <option value="card">Card</option>
                          <option value="bankTransfer">Bank transfer</option>
                          <option value="eWallet">E-wallet</option>
                        </select>
                        <select
                          className="select select-bordered select-sm w-full"
                          aria-label="Refund reason"
                          value={refundReason}
                          onChange={(event) =>
                            setRefundReason(event.target.value)
                          }>
                          {REFUND_REASONS.map((reason) => (
                            <option key={reason} value={reason}>
                              {refundReasonLabel(reason)}
                            </option>
                          ))}
                        </select>
                        <input
                          className="input input-bordered input-sm w-full"
                          placeholder="Detail (optional)"
                          value={refundNote}
                          onChange={(event) => setRefundNote(event.target.value)}
                        />
                        <div className="flex items-center justify-between text-sm font-bold">
                          <span>Refund amount</span>
                          <span className="font-mono">{formatVnd(amount)}</span>
                        </div>
                        <button
                          className="btn btn-error btn-sm w-full"
                          type="submit"
                          disabled={amount <= 0}>
                          Confirm refund
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            );
          })()
        : null}
      {digestOpen ? (
        <div className="modal modal-open">
          <div className="modal-box max-w-lg">
            <h2 className="text-xl font-black">End-of-day digest</h2>
            <div className="print-area">
              {(() => {
                const isToday = (iso: string) => {
                  const when = new Date(iso);
                  const now = new Date();
                  return (
                    when.getFullYear() === now.getFullYear() &&
                    when.getMonth() === now.getMonth() &&
                    when.getDate() === now.getDate()
                  );
                };
                const todaysOrders = data.orders.filter((order) =>
                  isToday(order.openedAt)
                );
                const digest = dayDigest(data.orders, new Date());
                const paymentsToday = paymentTotals(
                  todaysOrders.filter((order) => order.status === 'completed')
                );
                const vat = vatSummary(
                  todaysOrders.filter((order) => order.status === 'completed')
                );
                const items = topMenuItems(todaysOrders).slice(0, 5);
                return (
                  <div className="mt-3">
                    <p className="text-base-content/50 text-xs">
                      {data.restaurant.name} —{' '}
                      {new Date().toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      {(
                        [
                          ['Net sales', formatVnd(digest.netSales)],
                          ['Orders', String(digest.orderCount)],
                          [
                            'Avg ticket',
                            formatVnd(Math.round(digest.averageTicket)),
                          ],
                          ['Items sold', String(digest.itemsSold)],
                          ['Tips', formatVnd(digest.tips)],
                          [
                            'vs yesterday',
                            digest.salesDeltaPercent === null
                              ? '—'
                              : `${digest.salesDeltaPercent > 0 ? '+' : ''}${digest.salesDeltaPercent}%`,
                          ],
                        ] as const
                      ).map(([label, value]) => (
                        <div
                          key={label}
                          className="border-base-300 rounded-lg border p-2">
                          <p className="text-base-content/50 text-xs">{label}</p>
                          <p className="font-mono text-sm font-black">{value}</p>
                        </div>
                      ))}
                    </div>
                    <div className="border-base-300 mt-3 border-t border-dashed pt-2">
                      <h3 className="text-xs font-black uppercase tracking-wide">
                        Payments
                      </h3>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs">
                        {Object.entries(paymentsToday).map(([method, amount]) => (
                          <span key={method} className="font-mono">
                            {method}: <b>{formatVnd(amount)}</b>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="border-base-300 mt-3 border-t border-dashed pt-2">
                      <h3 className="text-xs font-black uppercase tracking-wide">
                        VAT collected
                      </h3>
                      <div className="mt-1 space-y-1 text-xs">
                        {vat.map((row) => (
                          <div
                            key={row.vatRate}
                            className="flex justify-between font-mono">
                            <span>
                              {row.vatRate}% on {formatVnd(row.taxableSales)}
                            </span>
                            <span className="font-bold">
                              {formatVnd(row.vatCollected)}
                            </span>
                          </div>
                        ))}
                        {vat.length === 0 ? (
                          <p className="text-base-content/40">
                            No taxable sales.
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {items.length > 0 ? (
                      <div className="border-base-300 mt-3 border-t border-dashed pt-2">
                        <h3 className="text-xs font-black uppercase tracking-wide">
                          Top items
                        </h3>
                        <div className="mt-1 space-y-1 text-xs">
                          {items.map((item) => (
                            <div
                              key={item.name}
                              className="flex justify-between font-mono">
                              <span>
                                {item.quantity} × {item.name}
                              </span>
                              <span className="font-bold">
                                {formatVnd(item.total)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </div>
            <div className="modal-action">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setDigestOpen(false)}>
                Close
              </button>
              <button
                className="btn btn-neutral btn-sm"
                onClick={() => window.print()}>
                <PiPrinter /> Print
              </button>
            </div>
          </div>
          <div
            className="modal-backdrop"
            onClick={() => setDigestOpen(false)}
          />
        </div>
      ) : null}

      {ratingOrderId
        ? (() => {
            const order = data.orders.find(
              (candidate) => candidate.id === ratingOrderId
            );
            if (!order) return null;
            return (
              <div className="fixed inset-0 z-50 grid place-items-center p-4">
                <button
                  className="absolute inset-0 bg-black/35"
                  aria-label="Close rating"
                  onClick={() => setRatingOrderId(null)}
                />
                <div className="card bg-base-100 border-base-300 relative w-full max-w-xs border shadow-2xl">
                  <div className="card-body">
                    <h2 className="text-lg font-black">
                      Rate {order.number}
                    </h2>
                    <form
                      className="mt-2 space-y-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        run(
                          () =>
                            pos.recordFeedback(
                              order.id,
                              Number(form.get('rating')),
                              String(form.get('note') ?? '')
                            ),
                          'Feedback recorded.'
                        );
                        setRatingOrderId(null);
                      }}>
                      <div
                        className="flex justify-center gap-1"
                        role="radiogroup"
                        aria-label="Star rating"
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <label key={star} className="cursor-pointer text-2xl">
                            <input
                              type="radio"
                              name="rating"
                              value={star}
                              className="peer sr-only"
                              defaultChecked={order.rating === star}
                              required
                            />
                            <span className="text-base-300 peer-checked:text-warning">
                              ★
                            </span>
                          </label>
                        ))}
                      </div>
                      <input
                        className="input input-bordered input-sm w-full"
                        name="note"
                        placeholder="Comment (optional)"
                        aria-label="Feedback comment"
                        defaultValue={order.feedbackNote ?? ''}
                        maxLength={200}
                      />
                      <button className="btn btn-neutral btn-sm w-full" type="submit">
                        Save rating
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })()
        : null}
      {auditOrderId
        ? (() => {
            const order = data.orders.find(
              (candidate) => candidate.id === auditOrderId
            );
            if (!order) return null;
            const events = orderTimeline(order);
            return (
              <div className="fixed inset-0 z-50 grid place-items-center p-4">
                <button
                  className="absolute inset-0 bg-black/35"
                  aria-label="Close audit view"
                  onClick={() => setAuditOrderId(null)}
                />
                <div className="card bg-base-100 border-base-300 relative max-h-[90dvh] w-full max-w-md overflow-y-auto border shadow-2xl">
                  <div className="card-body">
                    <h2 className="text-lg font-black">
                      Audit — {order.number}
                    </h2>
                    <p className="text-base-content/50 text-xs">
                      {CHANNEL_LABELS[order.channel]} ·{' '}
                      {STATUS_LABELS[order.status]} · {events.length} events
                    </p>
                    <ol className="mt-4 space-y-2">
                      {events.map((event, index) => (
                        <li
                          key={index}
                          className="border-base-300 flex items-start justify-between gap-2 border-l-2 pl-3">
                          <div>
                            <p className="text-sm font-bold">{event.label}</p>
                            {event.detail ? (
                              <p className="text-base-content/50 text-xs">
                                {event.detail}
                              </p>
                            ) : null}
                          </div>
                          <div className="text-right">
                            <p className="text-base-content/50 font-mono text-xs">
                              {formatTime(event.at)}
                            </p>
                            {event.amount !== undefined ? (
                              <p
                                className={cx(
                                  'font-mono text-xs font-bold',
                                  event.amount < 0 ? 'text-error' : ''
                                )}>
                                {event.amount < 0 ? '−' : ''}
                                {formatVnd(Math.abs(event.amount))}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ol>
                    <div className="card-actions mt-4 justify-end">
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setAuditOrderId(null)}>
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        : null}
      {zReportShiftId
        ? (() => {
            const shift = data.shifts.find(
              (candidate) => candidate.id === zReportShiftId
            );
            if (!shift) return null;
            const metrics = shiftMetrics(data.orders, shift, data.cashEvents ?? []);
            const variance =
              shift.closingCash != null
                ? shift.closingCash - metrics.expectedCash
                : null;
            return (
              <div className="fixed inset-0 z-50 grid place-items-center p-4">
                <button
                  className="absolute inset-0 bg-black/35"
                  aria-label="Close Z-report"
                  onClick={() => setZReportShiftId(null)}
                />
                <div className="card bg-base-100 border-base-300 print-area relative max-h-[90dvh] w-full max-w-md overflow-y-auto border shadow-2xl">
                  <div className="card-body">
                    <div className="text-center">
                      <h2 className="text-xl font-black">
                        {data.restaurant.name}
                      </h2>
                      <p className="text-base-content/50 text-xs">
                        {shift.status === 'open'
                          ? 'Shift X-report — interim reading, not final'
                          : 'Shift Z-report'}
                      </p>
                      <p className="mt-2 font-mono text-sm font-bold">
                        {shift.label}
                      </p>
                      <p className="text-base-content/50 font-mono text-xs">
                        {shift.cashier} · opened {formatTime(shift.openedAt)}
                        {shift.closedAt
                          ? ` · closed ${formatTime(shift.closedAt)}`
                          : ' · still open'}
                      </p>
                    </div>
                    <div className="border-base-300 mt-4 space-y-1 border-t border-dashed pt-4 text-sm">
                      <div className="flex justify-between">
                        <span>Orders completed</span>
                        <span className="font-mono">{metrics.orderCount}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Gross sales</span>
                        <span className="font-mono">
                          {formatVnd(metrics.grossSales)}
                        </span>
                      </div>
                      <div className="flex justify-between font-bold">
                        <span>Net sales</span>
                        <span className="font-mono">
                          {formatVnd(metrics.netSales)}
                        </span>
                      </div>
                      {metrics.refunds > 0 ? (
                        <div className="flex justify-between text-error">
                          <span>Refunded</span>
                          <span className="font-mono">
                            −{formatVnd(metrics.refunds)}
                          </span>
                        </div>
                      ) : null}
                      {metrics.payIns > 0 ? (
                        <div className="flex justify-between">
                          <span>Cash pay-ins</span>
                          <span className="font-mono">
                            +{formatVnd(metrics.payIns)}
                          </span>
                        </div>
                      ) : null}
                      {metrics.payOuts > 0 ? (
                        <div className="flex justify-between">
                          <span>Cash pay-outs</span>
                          <span className="font-mono">
                            −{formatVnd(metrics.payOuts)}
                          </span>
                        </div>
                      ) : null}
                      {metrics.noSaleCount > 0 ? (
                        <div className="flex justify-between">
                          <span className="text-error">No-sale drawer opens</span>
                          <span className="font-mono font-bold">
                            {metrics.noSaleCount}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex justify-between">
                        <span>Average ticket</span>
                        <span className="font-mono">
                          {formatVnd(metrics.averageTicket)}
                        </span>
                      </div>
                    </div>
                    <div className="border-base-300 mt-2 space-y-1 border-t border-dashed pt-3 text-sm">
                      {(Object.entries(metrics.payments) as Array<
                        [PaymentMethod, number]
                      >).map(([method, amount]) => (
                        <div key={method} className="flex justify-between">
                          <span>{paymentLabel(method)}</span>
                          <span className="font-mono">
                            {formatVnd(amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-base-300 mt-2 space-y-1 border-t border-dashed pt-3 text-sm">
                      <div className="flex justify-between">
                        <span>Opening cash</span>
                        <span className="font-mono">
                          {formatVnd(shift.openingCash)}
                        </span>
                      </div>
                      {metrics.tipsTotal > 0 ? (
                        <div className="flex justify-between">
                          <span>Tips (all methods)</span>
                          <span className="font-mono">
                            {formatVnd(metrics.tipsTotal)}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex justify-between font-bold">
                        <span>Expected cash</span>
                        <span className="font-mono">
                          {formatVnd(metrics.expectedCash)}
                        </span>
                      </div>
                      {shift.closingCash != null ? (
                        <>
                          <div className="flex justify-between">
                            <span>Counted cash</span>
                            <span className="font-mono">
                              {formatVnd(shift.closingCash)}
                            </span>
                          </div>
                          {shift.cashCounts?.length ? (
                            <div className="text-base-content/55 space-y-0.5 text-xs">
                              {shift.cashCounts.map((entry) => (
                                <div
                                  key={entry.denomination}
                                  className="flex justify-between">
                                  <span>
                                    {formatVnd(entry.denomination)} ×{' '}
                                    {entry.count}
                                  </span>
                                  <span className="font-mono">
                                    {formatVnd(
                                      entry.denomination * entry.count
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : null}
                          <div
                            className={`flex justify-between font-bold ${variance === 0 ? '' : 'text-error'}`}>
                            <span>Variance</span>
                            <span className="font-mono">
                              {variance != null && variance > 0 ? '+' : ''}
                              {formatVnd(variance ?? 0)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <p className="text-base-content/45 text-xs">
                          Shift not yet closed — count cash at close to
                          reconcile variance.
                        </p>
                      )}
                    </div>
                    {data.restaurant.receiptFooter ? (
                      <p className="text-base-content/55 mt-4 text-center text-xs italic">
                        {data.restaurant.receiptFooter}
                      </p>
                    ) : null}
                    <div className="print-hidden mt-5 grid grid-cols-2 gap-2">
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => window.print()}>
                        <PiPrinter /> Print
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => setZReportShiftId(null)}>
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        : null}
      {receiptOrderId
        ? (() => {
            const order = data.orders.find(
              (candidate) => candidate.id === receiptOrderId
            );
            if (!order) return null;
            const totals = calculateOrderTotals(order);
            const change = changeDue(totals.total, totals.paid);
            return (
              <div className="fixed inset-0 z-50 grid place-items-center p-4">
                <button
                  className="absolute inset-0 bg-black/35"
                  aria-label="Close receipt"
                  onClick={() => setReceiptOrderId(null)}
                />
                <div className="card bg-base-100 border-base-300 print-area relative max-h-[90dvh] w-full max-w-md overflow-y-auto border shadow-2xl">
                  <div className="card-body">
                    <div className="text-center">
                      <h2 className="text-xl font-black">
                        {data.restaurant.name}
                      </h2>
                      <p className="text-base-content/50 text-xs">
                        {data.restaurant.address}
                      </p>
                      <p className="mt-2 font-mono text-sm font-bold">
                        {order.number}
                      </p>
                      <p className="text-base-content/50 font-mono text-xs">
                        {formatTime(order.closedAt ?? order.openedAt)} ·{' '}
                        {CHANNEL_LABELS[order.channel]}
                      </p>
                    </div>
                    <div className="border-base-300 mt-4 space-y-2 border-t border-dashed pt-4">
                      {order.lines
                        .filter((line) => line.status !== 'cancelled')
                        .map((line) => (
                          <div key={line.id} className="text-sm">
                            <div className="flex justify-between gap-2">
                              <span>
                                {line.quantity} × {line.name}
                              </span>
                              <span className="font-mono">
                                {formatVnd(calculateLineAmount(line))}
                              </span>
                            </div>
                            {line.modifiers.length > 0 || line.note ? (
                              <p className="text-base-content/45 text-xs">
                                {line.modifiers
                                  .map((modifier) => modifier.name)
                                  .join(' · ')}
                                {line.note ? ` · ${line.note}` : ''}
                              </p>
                            ) : null}
                            {line.discountAmount ? (
                              <p className="text-error/80 text-xs">
                                Line discount −{formatVnd(line.discountAmount)}
                              </p>
                            ) : null}
                          </div>
                        ))}
                    </div>
                    <div className="border-base-300 mt-2 space-y-1 border-t border-dashed pt-3 text-sm">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="font-mono">
                          {formatVnd(totals.subtotal)}
                        </span>
                      </div>
                      {totals.discount > 0 ? (
                        <div className="flex justify-between">
                          <span>Discount</span>
                          <span className="font-mono">
                            −{formatVnd(totals.discount)}
                          </span>
                        </div>
                      ) : null}
                      {totals.appliedPromotions.map((promotion) => (
                        <div
                          key={promotion.id}
                          className="flex justify-between text-xs">
                          <span>⚡ {promotion.name}</span>
                          <span className="font-mono">
                            −{formatVnd(promotion.amount)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between">
                        <span>Service charge</span>
                        <span className="font-mono">
                          {formatVnd(totals.serviceCharge)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>VAT</span>
                        <span className="font-mono">
                          {formatVnd(totals.vat)}
                        </span>
                      </div>
                      {order.deliveryFee ? (
                        <div className="flex justify-between">
                          <span>Delivery fee</span>
                          <span className="font-mono">
                            {formatVnd(order.deliveryFee)}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex justify-between text-lg font-black">
                        <span>Total</span>
                        <span className="font-mono">
                          {formatVnd(totals.total)}
                        </span>
                      </div>
                      {order.payments.map((payment) => (
                        <div key={payment.id} className="flex justify-between">
                          <span>{paymentLabel(payment.method)}</span>
                          <span className="font-mono">
                            {formatVnd(payment.amount)}
                          </span>
                        </div>
                      ))}
                      {(order.tips ?? []).map((tip) => (
                        <div
                          key={tip.id}
                          className="text-base-content/60 flex justify-between text-xs">
                          <span>Tip ({paymentLabel(tip.method)})</span>
                          <span className="font-mono">
                            {formatVnd(tip.amount)}
                          </span>
                        </div>
                      ))}
                      {change > 0 ? (
                        <div className="flex justify-between font-bold">
                          <span>Change</span>
                          <span className="font-mono">{formatVnd(change)}</span>
                        </div>
                      ) : null}
                    </div>
                    {data.restaurant.receiptFooter ? (
                      <p className="text-base-content/55 mt-4 text-center text-xs italic">
                        {data.restaurant.receiptFooter}
                      </p>
                    ) : null}
                    <div className="print-hidden mt-5 grid grid-cols-2 gap-2">
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => window.print()}>
                        <PiPrinter /> Print
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => setReceiptOrderId(null)}>
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        : null}
      {customizingItem ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <button
            className="absolute inset-0 bg-black/35"
            aria-label="Close item customizer"
            onClick={() => setCustomizingItemId(null)}
          />
          <div className="card bg-base-100 border-base-300 print-area relative max-h-[90dvh] w-full max-w-xl overflow-y-auto border shadow-2xl">
            <div className="card-body">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">{customizingItem.name}</h2>
                  {(customizingItem.allergens ?? []).length > 0 ? (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(customizingItem.allergens ?? []).map((tag) => (
                        <span key={tag} className="badge badge-warning badge-xs">
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <p className="text-base-content/50 text-sm">
                    {formatVnd(customizingItem.price)} ·{' '}
                    {stationLabel(customizingItem.station)}
                  </p>
                </div>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCustomizingItemId(null)}>
                  Close
                </button>
              </div>
              <label className="form-control mt-2">
                <span className="label-text mb-1 text-xs font-bold">
                  Quantity
                </span>
                <input
                  className="input input-bordered input-sm w-28"
                  type="number"
                  min="1"
                  value={customQuantity}
                  onChange={(event) => setCustomQuantity(event.target.value)}
                />
              </label>
              {data.modifierGroups
                .filter((group) =>
                  customizingItem.modifierGroupIds.includes(group.id)
                )
                .map((group) => (
                  <div key={group.id} className="mt-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold">{group.name}</h3>
                      <span className="text-base-content/45 text-xs">
                        {group.minSelections}–{group.maxSelections} selections
                      </span>
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {group.options.map((option) => {
                        const active = customModifierIds.includes(option.id);
                        return (
                          <button
                            key={option.id}
                            className={cx(
                              'btn btn-sm justify-between font-normal',
                              active ? 'btn-neutral' : 'btn-outline'
                            )}
                            onClick={() =>
                              toggleCustomModifier(group, option.id)
                            }>
                            <span>{option.name}</span>
                            <span className="font-mono">
                              {option.priceDelta > 0
                                ? `+${formatVnd(option.priceDelta)}`
                                : 'included'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              <label className="form-control mt-4">
                <span className="label-text mb-1 text-xs font-bold">
                  Kitchen or service note
                </span>
                <textarea
                  className="textarea textarea-bordered"
                  placeholder="Less ice, allergy, serve after mains..."
                  value={customNote}
                  onChange={(event) => setCustomNote(event.target.value)}
                />
              </label>
              <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={customHeld}
                  onChange={(event) => setCustomHeld(event.target.checked)}
                />
                Hold — fire this course later
              </label>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <span className="text-xs font-bold">Course</span>
                <select
                  className="select select-bordered select-xs"
                  aria-label="Course number"
                  value={customCourse}
                  onChange={(event) => setCustomCourse(event.target.value)}>
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((course) => (
                    <option key={course} value={course}>
                      {course}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="btn btn-primary mt-5"
                disabled={!selectedOrder}
                onClick={addCustomizedLine}>
                {customHeld ? 'Add as held' : 'Add to check'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {pendingEncryptedImport ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <button
            className="absolute inset-0 bg-black/35"
            aria-label="Close decrypt dialog"
            onClick={() => setPendingEncryptedImport(null)}
          />
          <div className="card bg-base-100 border-base-300 relative w-full max-w-sm border shadow-2xl">
            <div className="card-body">
              <h2 className="text-lg font-black">Encrypted backup</h2>
              <p className="text-base-content/50 text-sm">
                Enter the passphrase used when this backup was exported.
              </p>
              <input
                className="input input-bordered input-sm mt-3 w-full font-mono"
                type="password"
                placeholder="Passphrase"
                aria-label="Decrypt passphrase"
                value={decryptPassphrase}
                onChange={(event) => setDecryptPassphrase(event.target.value)}
              />
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPendingEncryptedImport(null)}>
                  Cancel
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={!decryptPassphrase}
                  onClick={() => {
                    const payload = pendingEncryptedImport;
                    const passphrase = decryptPassphrase;
                    void decryptWorkspaceJson(payload, passphrase)
                      .then((json) => {
                        run(() => {
                          pos.importWorkspace(json);
                          setPendingEncryptedImport(null);
                        }, 'Encrypted backup imported.');
                      })
                      .catch((error: unknown) =>
                        setNotice({
                          kind: 'error',
                          text:
                            error instanceof Error
                              ? error.message
                              : 'Decryption failed.',
                        })
                      );
                  }}>
                  Decrypt & import
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {operatorModalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <button
            className="absolute inset-0 bg-black/35"
            aria-label="Close operator switch"
            onClick={() => setOperatorModalOpen(false)}
          />
          <div className="card bg-base-100 border-base-300 relative w-full max-w-sm border shadow-2xl">
            <div className="card-body">
              <h2 className="text-lg font-black">Switch operator</h2>
              <p className="text-base-content/50 text-xs">
                New orders are attributed to the signed-in operator.
              </p>
              <div className="mt-3 space-y-2">
                {(data.staff ?? [])
                  .filter((member) => member.active)
                  .map((member) => (
                    <button
                      key={member.id}
                      className={cx(
                        'btn btn-sm w-full justify-between font-normal',
                        operatorPickId === member.id
                          ? 'btn-neutral'
                          : 'btn-outline'
                      )}
                      onClick={() => setOperatorPickId(member.id)}>
                      <span>{member.name}</span>
                      <span className="badge badge-ghost badge-sm">
                        {member.role}
                      </span>
                    </button>
                  ))}
                {(data.staff ?? []).filter((member) => member.active)
                  .length === 0 ? (
                  <p className="text-base-content/45 text-sm">
                    No active staff — add team members in Settings.
                  </p>
                ) : null}
              </div>
              <label className="form-control mt-3">
                <span className="label-text mb-1 text-xs font-bold">
                  <PiLockKey className="mr-1 inline" /> PIN
                </span>
                <input
                  className="input input-bordered input-sm font-mono"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 digits"
                  value={operatorPin}
                  onChange={(event) => setOperatorPin(event.target.value)}
                />
              </label>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {operatorId ? (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setOperatorId('');
                      window.localStorage.removeItem('open-pos.operator');
                      setOperatorModalOpen(false);
                      setNotice({ kind: 'success', text: 'Signed out.' });
                    }}>
                    Sign out
                  </button>
                ) : (
                  <span />
                )}
                <button
                  className="btn btn-primary btn-sm"
                  disabled={!operatorPickId || operatorPin.length !== 4}
                  onClick={() => {
                    const member = data.staff?.find(
                      (candidate) => candidate.id === operatorPickId
                    );
                    if (!member) return;
                    if (member.pin !== operatorPin) {
                      setNotice({ kind: 'error', text: 'Wrong PIN.' });
                      return;
                    }
                    setOperatorId(member.id);
                    window.localStorage.setItem('open-pos.operator', member.id);
                    setOperatorModalOpen(false);
                    setNotice({
                      kind: 'success',
                      text: `Signed in as ${member.name}.`,
                    });
                  }}>
                  Sign in
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {voidTarget ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <button
            className="absolute inset-0 bg-black/35"
            aria-label="Close void dialog"
            onClick={() => setVoidTarget(null)}
          />
          <div className="card bg-base-100 border-base-300 relative w-full max-w-sm border shadow-2xl">
            <div className="card-body">
              <h2 className="text-lg font-black">
                Void {voidTarget.kind === 'order' ? 'order' : 'item'}
              </h2>
              <p className="text-base-content/50 text-sm">
                {voidTarget.kind === 'order'
                  ? `Cancel ${voidTarget.label}? The reason is recorded in the audit trail.`
                  : `Void ${voidTarget.label}? The reason is recorded in the audit trail.`}
              </p>
              <input
                className="input input-bordered input-sm mt-3 w-full"
                placeholder="Reason e.g. customer changed mind, wrong item"
                aria-label="Void reason"
                value={voidReason}
                onChange={(event) => setVoidReason(event.target.value)}
              />
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setVoidTarget(null)}>
                  Keep
                </button>
                <button
                  className="btn btn-error btn-sm"
                  onClick={() =>
                    run(() => {
                      if (voidTarget.kind === 'order') {
                        pos.cancelOrder(voidTarget.orderId, voidReason);
                      } else {
                        pos.cancelLine(
                          voidTarget.orderId,
                          voidTarget.lineId!,
                          voidReason
                        );
                      }
                      setVoidTarget(null);
                    }, 'Voided with reason recorded.')
                  }>
                  Confirm void
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={importFile}
      />
    </div>
  );
}
