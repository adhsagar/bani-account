/**
 * Role-Based Access Control Middleware
 * 
 * Roles hierarchy (from spec):
 * - super_admin (Owner): Full access
 * - admin (Manager): All daily ops + reports, no hard-delete or owner settings
 * - accountant: Journals, ledgers, reports, exports
 * - staff (Counter User): Daily entries only
 * - viewer: Read-only
 */

const ROLE_HIERARCHY = {
  super_admin: 5,
  admin: 4,
  accountant: 3,
  staff: 2,
  viewer: 1
};

/**
 * Check if user has at least the minimum required role level.
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

/**
 * Check if user has at least a certain role level.
 */
function requireMinRole(minRole) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userLevel = ROLE_HIERARCHY[req.user.role] || 0;
    const requiredLevel = ROLE_HIERARCHY[minRole] || 0;

    if (userLevel < requiredLevel) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

/**
 * Owner-only access.
 */
const ownerOnly = requireRole('super_admin');

/**
 * Admin and above.
 */
const adminUp = requireMinRole('admin');

/**
 * Staff and above (daily ops).
 */
const staffUp = requireMinRole('staff');

/**
 * Accountant and above.
 */
const accountantUp = requireMinRole('accountant');

module.exports = {
  requireRole,
  requireMinRole,
  ownerOnly,
  adminUp,
  staffUp,
  accountantUp,
  ROLE_HIERARCHY
};
