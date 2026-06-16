/**
 * formatLabel.js — Global display label formatter.
 *
 * Converts raw database/enum values (snake_case, camelCase, lowercase)
 * into clean, human-readable Title Case strings for display in the UI.
 *
 * Usage:
 *   import { formatLabel } from '../utils/formatLabel';
 *   formatLabel('book_supplier')   → "Book Supplier"
 *   formatLabel('cash_shop_sale')  → "Cash Shop Sale"
 *   formatLabel('super_admin')     → "Super Admin"
 */

/** Curated overrides for values that need specific branding or phrasing */
const LABEL_MAP = {
  // ── Roles ──
  super_admin: 'Owner',
  admin: 'Manager',
  staff: 'Counter Staff',
  accountant: 'Accountant',
  viewer: 'Viewer',

  // ── Supplier Types ──
  book_supplier: 'Book Supplier',
  stationery_wholesaler: 'Stationery Wholesaler',
  paper_supplier: 'Paper Supplier',
  printing_material: 'Printing Material',
  binding_material: 'Binding Material',
  maintenance: 'Maintenance',
  service_provider: 'Service Provider',
  other: 'Other',

  // ── Customer Types ──
  regular: 'Regular',
  wholesale: 'Wholesale',
  school: 'School',
  institution: 'Institution',

  // ── Transaction Types ──
  cash_shop_sale: 'Cash Shop Sale',
  online_shop_sale: 'Online Shop Sale',
  credit_shop_sale: 'Credit Shop Sale',
  customer_payment: 'Customer Payment',
  cash_exchange_no_charge: 'Cash Exchange (No Charge)',
  cash_exchange_with_charge: 'Cash Exchange (With Charge)',
  esewa_load: 'eSewa Load',
  mobile_recharge: 'Mobile Recharge',
  failed_recharge_or_load: 'Failed Recharge / Load',
  cash_deposit: 'Cash Deposit',
  fonepay_settlement: 'Fonepay Settlement',
  purchase_bill: 'Purchase Bill',
  supplier_payment: 'Supplier Payment',
  expense: 'Expense',
  owner_capital_added: 'Owner Capital Added',
  owner_withdrawal: 'Owner Withdrawal',
  used_book_seller_credit: 'Used Book Seller Credit',
  customer_payout: 'Customer Payout',

  // ── Payment Methods ──
  cash: 'Cash',
  bank: 'Bank Transfer',
  fonepay: 'Fonepay',
  esewa: 'eSewa',
  khalti: 'Khalti',
  cheque: 'Cheque',
  credit: 'Credit',

  // ── Statuses ──
  open: 'Open',
  closed: 'Closed',
  reopened: 'Reopened',
  available: 'Available',
  sold: 'Sold',
  void: 'Voided',
  pending: 'Pending',
  paid: 'Paid',
  active: 'Active',
  inactive: 'Inactive',

  // ── Book Conditions ──
  new: 'New / Pristine',
  like_new: 'Like New',
  very_good: 'Very Good',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',

  // ── Audit Modules ──
  auth: 'Authentication',
  users: 'Users',
  customers: 'Customers',
  suppliers: 'Suppliers',
  transactions: 'Transactions',
  settings: 'Settings',
  daily_period: 'Daily Period',
  used_books: 'Used Books',
  purchases: 'Purchases',
  reports: 'Reports',

  // ── Audit Actions ──
  login: 'Login',
  logout: 'Logout',
  failed_login: 'Failed Login',
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
  undo: 'Undone',
  export: 'Exported',
  import: 'Imported',

  // ── Account Types ──
  asset: 'Asset',
  liability: 'Liability',
  equity: 'Equity',
  income: 'Income',
};

/**
 * Converts a raw value to a clean, human-readable label.
 * Falls back to splitting on underscores/hyphens and Title Casing each word.
 *
 * @param {string|null|undefined} value - Raw DB / enum value
 * @returns {string} - Clean, displayable label
 */
export function formatLabel(value) {
  if (value === null || value === undefined || value === '') return '—';
  const str = String(value).trim();
  // Check lookup map first (exact match, case-insensitive key)
  const mapped = LABEL_MAP[str] ?? LABEL_MAP[str.toLowerCase()];
  if (mapped) return mapped;
  // Smart fallback: replace _ and - with space, then Title Case each word
  return str
    .replace(/[_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Formats option items for a <select> from an array of raw values.
 * Returns an array of { value, label } objects.
 *
 * @param {string[]} values - Array of raw enum values
 * @returns {{ value: string, label: string }[]}
 */
export function formatOptions(values) {
  return values.map((v) => ({ value: v, label: formatLabel(v) }));
}
