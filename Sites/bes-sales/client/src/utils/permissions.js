/**
 * permissions.js — Central RBAC source of truth for the frontend.
 *
 * Roles (ascending power):
 *   viewer < staff < accountant < admin < super_admin
 *
 * Each entry defines:
 *   - minRole: minimum role required to access the page / action
 *   - roles:   explicit whitelist (alternative to minRole)
 */

// Role hierarchy (mirrors backend rbac.js)
export const ROLE_HIERARCHY = {
  viewer:      1,
  staff:       2,
  accountant:  3,
  admin:       4,
  super_admin: 5,
};

export const ROLE_LABELS = {
  super_admin: 'Owner',
  admin:       'Manager',
  accountant:  'Accountant',
  staff:       'Counter Staff',
  viewer:      'Viewer',
};

/** Returns true if userRole satisfies minRole */
export function hasMinRole(userRole, minRole) {
  return (ROLE_HIERARCHY[userRole] || 0) >= (ROLE_HIERARCHY[minRole] || 0);
}

/** Returns true if userRole is one of the given roles */
export function hasRole(userRole, ...roles) {
  return roles.includes(userRole);
}

// ─────────────────────────────────────────────────────────────
// PAGE PERMISSIONS
// minRole = the minimum role that can visit this route
// ─────────────────────────────────────────────────────────────
export const PAGE_PERMISSIONS = {
  '/':                  'viewer',      // Dashboard — everyone
  '/analytics':         'viewer',      // Business Overview Metrics — everyone
  '/daily':             'staff',       // Daily open/close — staff+
  '/sales':             'staff',       // Sales entry — staff+
  '/cash-exchange':     'staff',       // Cash exchange — staff+
  '/esewa-recharge':    'staff',       // eSewa/Recharge — staff+
  '/customers':         'staff',       // Customers — staff+
  '/suppliers':         'admin',       // Suppliers — admin+
  '/purchases':         'admin',       // Purchases — admin+
  '/supplier-payments': 'admin',       // Supplier payments — admin+
  '/expenses':          'staff',       // Expenses — staff+
  '/deposits':          'admin',       // Deposits/Transfers — admin+
  '/ledgers':           'accountant',  // Ledgers — accountant+
  '/reports':           'accountant',  // Reports — accountant+
  '/users':             'super_admin', // Users & Roles — owner only
  '/settings':          'admin',       // Settings — admin+
  '/cash-audit':        'admin',       // Cash Verification Audit — admin+
  '/audit-logs':        'admin',       // Audit Logs — admin+
  '/used-books':        'staff',       // Used Books — staff+
  '/backdate':          'super_admin', // Back-Date Entry — owner only
};

// ─────────────────────────────────────────────────────────────
// ACTION PERMISSIONS  (granular UI-level controls)
// Use these in components to show/hide buttons/fields
// ─────────────────────────────────────────────────────────────
export const ACTIONS = {
  // Daily
  daily_open:            'staff',
  daily_close:           'staff',
  daily_update_totals:   'staff',      // Update fonepay/cash after close
  daily_reopen:          'admin',      // Reopen closed session

  // Sales
  sales_create:          'staff',
  sales_void:            'admin',

  // Customers
  customer_create:       'staff',
  customer_edit:         'staff',
  customer_delete:       'admin',
  customer_view_ledger:  'staff',
  customer_payment:      'staff',

  // Suppliers
  supplier_create:       'admin',
  supplier_edit:         'admin',

  // Purchases
  purchase_create:       'admin',
  purchase_void:         'admin',

  // Supplier Payments
  supplier_payment_create: 'admin',

  // Expenses
  expense_create:        'staff',
  expense_void:          'admin',

  // Deposits
  deposit_create:        'admin',

  // Ledgers / Reports
  ledger_view:           'accountant',
  reports_view:          'accountant',
  reports_export:        'admin',

  // Users
  user_create:           'super_admin',
  user_edit:             'super_admin',
  user_delete:           'super_admin',

  // Settings
  settings_edit:         'admin',
  settings_smtp:         'super_admin', // SMTP config
  settings_test_smtp:    'super_admin',

  // Cash Exchange / eSewa
  cash_exchange_create:  'staff',
  esewa_recharge_create: 'staff',

  // Used Books
  used_books_intake:     'staff',
  used_books_sell:       'staff',
  used_books_void:       'admin',

  // Void / sensitive
  void_any_transaction:  'admin',
  view_audit_logs:       'admin',
};

/**
 * Check whether a user (by role string) can perform an action.
 * @param {string} userRole  - e.g. 'staff'
 * @param {string} action    - key from ACTIONS map
 * @returns {boolean}
 */
export function can(userRole, action) {
  const required = ACTIONS[action];
  if (!required) return true; // unknown action → allow (fail-open for UI)
  return hasMinRole(userRole, required);
}

/**
 * Check whether a user can visit a page path.
 * @param {string} userRole  - e.g. 'staff'
 * @param {string} path      - e.g. '/reports'
 * @returns {boolean}
 */
export function canVisit(userRole, path) {
  const required = PAGE_PERMISSIONS[path];
  if (!required) return true;
  return hasMinRole(userRole, required);
}
