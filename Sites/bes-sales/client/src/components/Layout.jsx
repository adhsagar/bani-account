import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { canVisit } from '../utils/permissions';
import SecureImage from './SecureImage';
import {
  HiOutlineHome, HiOutlineCalendar, HiOutlineCurrencyDollar,
  HiOutlineSwitchHorizontal, HiOutlineDeviceMobile, HiOutlineUsers,
  HiOutlineTruck, HiOutlineShoppingCart, HiOutlineCreditCard,
  HiOutlineReceiptTax, HiOutlineArrowsExpand, HiOutlineDocumentReport,
  HiOutlineClipboardList, HiOutlineCog, HiOutlineShieldCheck,
  HiOutlineLogout, HiOutlineMenu, HiOutlineX, HiOutlineUserGroup, HiOutlineBookOpen,
  HiOutlineCash
} from 'react-icons/hi';

// All nav items — visibility is computed from permissions.js automatically
const NAV_STRUCTURE = [
  {
    section: 'Overview',
    items: [
      { path: '/', label: 'Dashboard', icon: HiOutlineHome },
      { path: '/analytics', label: 'Reports & Analytics', icon: HiOutlineDocumentReport },
    ]
  },
  {
    section: 'Daily Operations',
    items: [
      { path: '/daily', label: 'Open / Close Day', icon: HiOutlineCalendar },
      { path: '/sales', label: 'Sales', icon: HiOutlineCurrencyDollar },
      { path: '/cash-exchange', label: 'Cash Exchange', icon: HiOutlineSwitchHorizontal },
      { path: '/esewa-recharge', label: 'eSewa & Recharge', icon: HiOutlineDeviceMobile },
      { path: '/used-books', label: 'Used Books', icon: HiOutlineBookOpen },
    ]
  },
  {
    section: 'Purchases & Expenses',
    items: [
      { path: '/purchases', label: 'Purchases', icon: HiOutlineShoppingCart },
      { path: '/expenses', label: 'Expenses', icon: HiOutlineReceiptTax },
      { path: '/supplier-payments', label: 'Supplier Payments', icon: HiOutlineCreditCard },
    ]
  },
  {
    section: 'Customers & Suppliers',
    items: [
      { path: '/customers', label: 'Customers', icon: HiOutlineUsers },
      { path: '/suppliers', label: 'Suppliers', icon: HiOutlineTruck },
      { path: '/ledgers', label: 'Customer & Supplier Ledgers', icon: HiOutlineClipboardList },
    ]
  },
  {
    section: 'Cash Management',
    items: [
      { path: '/deposits', label: 'Deposits & Transfers', icon: HiOutlineArrowsExpand },
      { path: '/cash-audit', label: 'Cash Verification', icon: HiOutlineCash },
    ]
  },
  {
    section: 'Administration',
    items: [
      { path: '/users', label: 'Users & Roles', icon: HiOutlineUserGroup },
      { path: '/audit-logs', label: 'Audit Logs', icon: HiOutlineShieldCheck },
      { path: '/settings', label: 'Settings', icon: HiOutlineCog },
      { path: '/backdate', label: 'Back-Date Entry', icon: HiOutlineCalendar },
    ]
  },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const currentItem = NAV_STRUCTURE
    .flatMap(s => s.items)
    .find(item => item.path === location.pathname);
  const pageTitle = currentItem?.label || 'Dashboard';

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  const userRole = user?.role;

  const userInitials = user?.full_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'U';

  const roleLabel = {
    super_admin: 'Owner',
    admin:       'Manager',
    staff:       'Counter Staff',
    accountant:  'Accountant',
    viewer:      'Viewer',
  };

  return (
    <div className="app-layout">
      {/* Mobile overlay */}
      <div
        className={`sidebar-overlay ${mobileOpen ? 'visible' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">B</div>
          <div className="sidebar-brand">
            <h2>Bani Edu Store</h2>
            <span>Business Control</span>
          </div>
          <button
            className="btn-icon btn-ghost"
            onClick={() => setMobileOpen(false)}
            style={{ marginLeft: 'auto', color: 'var(--gray-400)', display: mobileOpen ? 'flex' : 'none' }}
          >
            <HiOutlineX />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_STRUCTURE.map((section) => {
            // Filter nav items by role using central permissions map
            const visibleItems = section.items.filter(item =>
              canVisit(userRole, item.path)
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.section} className="sidebar-section">
                <div className="sidebar-section-title">{section.section}</div>
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                    end={item.path === '/'}
                  >
                    <span className="sidebar-link-icon"><item.icon /></span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user" onClick={logout} title="Click to logout">
            <div className="sidebar-user-avatar" style={{
              padding: 0, overflow: 'hidden',
              background: user?.avatar_url ? 'transparent' : undefined
            }}>
              {user?.avatar_url ? (
                <SecureImage
                  filePath={user.avatar_url}
                  alt={user?.full_name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
                />
              ) : userInitials}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.full_name}</div>
              <div className="sidebar-user-role">{roleLabel[userRole] || userRole}</div>
            </div>
            <HiOutlineLogout style={{ marginLeft: 'auto', opacity: 0.5 }} />
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="topbar-toggle" onClick={() => setMobileOpen(true)}>
              <HiOutlineMenu />
            </button>
            <div>
              <div className="topbar-title">{pageTitle}</div>
            </div>
          </div>
          <div className="topbar-right">
            <span style={{
              fontSize: 'var(--font-size-xs)', background: 'var(--gray-100)',
              color: 'var(--text-secondary)', borderRadius: 'var(--radius-md)',
              padding: '4px 10px', fontWeight: 600
            }}>
              {roleLabel[userRole]}
            </span>
            <span className="topbar-date">{today}</span>
          </div>
        </header>

        <main className="app-content animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
