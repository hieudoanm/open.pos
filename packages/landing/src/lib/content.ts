export interface ModuleCard {
  title: string;
  summary: string;
  points: string[];
  tone: string;
}

export interface WorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export const modules: ModuleCard[] = [
  {
    title: 'Register and order capture',
    summary:
      'Take dine-in, counter, takeaway, delivery and web orders from one touch-friendly register.',
    points: [
      'Channel-aware checks',
      'Modifier-aware menu buttons',
      'Split tender preparation',
    ],
    tone: 'bg-emerald-500',
  },
  {
    title: 'Tables and floor service',
    summary:
      'See table state at a glance, seat guests, transfer checks and combine parties during service.',
    points: [
      'Table status board',
      'Transfer and merge flows',
      'Reservation-to-seat handoff',
    ],
    tone: 'bg-sky-500',
  },
  {
    title: 'Kitchen display',
    summary:
      'Route items to hot kitchen, cold kitchen, bar and pass with explicit preparation states.',
    points: [
      'Station queues',
      'Prep and ready transitions',
      'Order notes and aging',
    ],
    tone: 'bg-orange-500',
  },
  {
    title: 'Menu and modifiers',
    summary:
      'Model categories, sizes, sweetness, toppings, station routing and VAT-aware item pricing.',
    points: [
      'Required modifier rules',
      'Station routing',
      'Menu availability control',
    ],
    tone: 'bg-violet-500',
  },
  {
    title: 'Inventory and recipes',
    summary:
      'Deduct ingredient quantities from sold items and surface low-stock or near-expiry risks.',
    points: [
      'Recipe explosions',
      'Automatic usage movements',
      'Reorder-point alerts',
    ],
    tone: 'bg-amber-500',
  },
  {
    title: 'Customers and loyalty',
    summary:
      'Remember visit frequency, favorite items, spend, tiers, notes and points without a cloud service.',
    points: ['Customer memory', 'Points accrual', 'VIP and regular tiers'],
    tone: 'bg-rose-500',
  },
  {
    title: 'Reservations and channels',
    summary:
      'Capture table bookings and represent delivery, web-order and marketplace-style order channels.',
    points: ['Party-size booking', 'Online order source', 'Seating workflow'],
    tone: 'bg-teal-500',
  },
  {
    title: 'Reports and shifts',
    summary:
      'Reconcile cash, payment methods, category mix, best sellers and shift performance transparently.',
    points: [
      'Open and close shift',
      'Channel and item mix',
      'Expected cash control',
    ],
    tone: 'bg-fuchsia-500',
  },
];

export const workflow: WorkflowStep[] = [
  {
    step: '01',
    title: 'Order',
    detail:
      'Staff capture items, modifiers, notes, customer context and channel-specific service details.',
  },
  {
    step: '02',
    title: 'Route',
    detail:
      'The register sends each line to the right station while table and check state update together.',
  },
  {
    step: '03',
    title: 'Prepare',
    detail:
      'Kitchen and bar teams move work through sent, preparing, ready and served states with corrections controlled.',
  },
  {
    step: '04',
    title: 'Close and learn',
    detail:
      'Payment consumes recipe inventory, accrues loyalty, reconciles the shift and feeds operating reports.',
  },
];

export const integrations = [
  'Delivery marketplace order intake',
  'Web table ordering and QR menus',
  'E-wallet, card and bank-transfer tenders',
  'Receipt printers and kitchen displays',
  'Accounting export handoff',
  'Spreadsheet import and export',
];

export const reportFamilies = [
  'Hourly sales',
  'Channel mix',
  'Item performance',
  'Ingredient consumption',
  'Shift reconciliation',
  'Payment methods',
  'Table turnover',
  'Customer retention',
];
