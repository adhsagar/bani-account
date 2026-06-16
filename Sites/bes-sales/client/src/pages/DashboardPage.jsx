import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dailyPeriodAPI } from '../api';
import { canVisit } from '../utils/permissions';
import {
  HiOutlineCurrencyDollar, HiOutlineCash, HiOutlineTrendingUp,
  HiOutlineCreditCard, HiOutlineReceiptTax, HiOutlineShoppingCart,
  HiOutlineSwitchHorizontal, HiOutlineUsers, HiOutlineTruck,
  HiOutlineCalendar, HiOutlineDeviceMobile, HiOutlineArrowsExpand,
  HiOutlineExclamationCircle, HiOutlineBookOpen,
  HiOutlineClipboardList, HiOutlineDocumentReport, HiOutlineCog,
  HiOutlineShieldCheck, HiOutlineUserGroup
} from 'react-icons/hi';

export default function DashboardPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState(null);
  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState('Welcome');

  useEffect(() => {
    loadDashboardData();
    determineGreeting();
  }, []);

  async function loadDashboardData() {
    try {
      const periodRes = await dailyPeriodAPI.getToday();
      setPeriod(periodRes.data);
    } catch (err) {
      console.error('Dashboard session load error:', err);
    } finally {
      setLoading(false);
    }
  }

  function determineGreeting() {
    const hr = new Date().getHours();
    if (hr < 12) setGreeting('Good morning');
    else if (hr < 17) setGreeting('Good afternoon');
    else setGreeting('Good evening');
  }

  if (loading) {
    return <div className="loading-spinner"><div className="spinner"></div></div>;
  }

  const periodStatus = period?.status || 'not_opened';
  const statusLabel = {
    open: 'Active Session Open',
    closed: 'Session Closed',
    not_opened: 'Session Not Opened',
    reopened: 'Active Session Reopened'
  };
  const statusClass = periodStatus === 'open' || periodStatus === 'reopened' ? 'open' : periodStatus === 'closed' ? 'closed' : 'not-opened';

  // Structured shortcut categories
  const SHORTCUT_CATEGORIES = [
    {
      title: 'Daily Operations',
      description: 'Manage sales, used books intake/sales, exchanges, and recharge loads',
      shortcuts: [
        { path: '/sales', label: 'Add Sale', icon: HiOutlineCurrencyDollar, colorClass: 'primary' },
        { path: '/used-books', label: 'Used Books', icon: HiOutlineBookOpen, colorClass: 'success' },
        { path: '/cash-exchange', label: 'Cash Exchange', icon: HiOutlineSwitchHorizontal, colorClass: 'accent' },
        { path: '/esewa-recharge', label: 'eSewa & Recharge', icon: HiOutlineDeviceMobile, colorClass: 'warning' },
        { path: '/customers', label: 'Customer Payments', icon: HiOutlineUsers, colorClass: 'info' },
        { path: '/daily', label: 'Daily Session', icon: HiOutlineCalendar, colorClass: 'danger' }
      ]
    },
    {
      title: 'Business Performance',
      description: 'Analyze financial records, print ledger logs, and view business health summaries',
      shortcuts: [
        { path: '/analytics', label: 'Business Overview', icon: HiOutlineTrendingUp, colorClass: 'featured', isFeatured: true },
        { path: '/reports', label: 'Reports Dashboard', icon: HiOutlineDocumentReport, colorClass: 'primary' },
        { path: '/ledgers', label: 'Account Ledgers', icon: HiOutlineClipboardList, colorClass: 'accent' }
      ]
    },
    {
      title: 'Expenses & Procurement',
      description: 'Log shop expenses, supplier invoices, book purchases, and vendor payments',
      shortcuts: [
        { path: '/expenses', label: 'Add Expense', icon: HiOutlineReceiptTax, colorClass: 'danger' },
        { path: '/suppliers', label: 'Supplier List', icon: HiOutlineTruck, colorClass: 'info' },
        { path: '/purchases', label: 'Book Purchases', icon: HiOutlineShoppingCart, colorClass: 'primary' },
        { path: '/supplier-payments', label: 'Supplier Payments', icon: HiOutlineCreditCard, colorClass: 'success' }
      ]
    },
    {
      title: 'Administration & Control',
      description: 'Configure integrations, reconcile cash counters, audit logs, and manage team accounts',
      shortcuts: [
        { path: '/cash-audit', label: 'Cash Verification', icon: HiOutlineCash, colorClass: 'success' },
        { path: '/deposits', label: 'Deposits / Transfers', icon: HiOutlineArrowsExpand, colorClass: 'accent' },
        { path: '/settings', label: 'System Settings', icon: HiOutlineCog, colorClass: 'primary' },
        { path: '/audit-logs', label: 'Audit Logs', icon: HiOutlineShieldCheck, colorClass: 'warning' },
        { path: '/users', label: 'Manage Users', icon: HiOutlineUserGroup, colorClass: 'danger' }
      ]
    }
  ];

  // Dynamic filter based on role permissions
  const userRole = user?.role;
  const filteredCategories = SHORTCUT_CATEGORIES.map(category => ({
    ...category,
    shortcuts: category.shortcuts.filter(sc => canVisit(userRole, sc.path))
  })).filter(category => category.shortcuts.length > 0);

  return (
    <div className="animate-slide-up">
      {/* Welcome Banner */}
      <div className="dashboard-welcome-banner">
        <h1>{greeting}, {user?.full_name}!</h1>
        <p>Welcome to Bani Edu Store workspace control panel. Access your tasks and actions cleanly via shortcuts below.</p>
      </div>

      {/* Session Status Summary */}
      <div className="dashboard-session-card">
        <div className="dashboard-session-info">
          <div className={`dashboard-session-indicator ${statusClass}`}></div>
          <div>
            <h4 style={{ margin: 0, fontWeight: 700, fontSize: 'var(--font-size-base)', color: 'var(--text-primary)' }}>
              {statusLabel[periodStatus]}
            </h4>
            <p style={{ margin: 'var(--space-1) 0 0 0', fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>
              {periodStatus === 'open' || periodStatus === 'reopened' ? (
                <>Opened on <strong>{period?.date}</strong> at {new Date(period?.createdAt || period?.created_at).toLocaleTimeString('en-NP', { hour: '2-digit', minute: '2-digit' })}</>
              ) : periodStatus === 'closed' ? (
                <>Last active session was closed on {period?.date}</>
              ) : (
                <>No session currently open. Please open the session to record today's transactions.</>
              )}
            </p>
          </div>
        </div>
        <div>
          {periodStatus === 'not_opened' ? (
            <Link to="/daily" className="btn btn-warning btn-sm">
              <HiOutlineExclamationCircle /> Open Session
            </Link>
          ) : (
            <Link to="/daily" className="btn btn-secondary btn-sm">
              Manage Session
            </Link>
          )}
        </div>
      </div>

      {/* Shortcut Sections */}
      {filteredCategories.map((category, idx) => (
        <div key={idx} className="shortcut-group">
          <div className="shortcut-group-header">
            <h3 className="shortcut-group-title">{category.title}</h3>
            <p className="shortcut-group-desc">{category.description}</p>
          </div>
          <div className="quick-actions">
            {category.shortcuts.map((sc, sIdx) => {
              const IconComp = sc.icon;
              return (
                <Link
                  key={sIdx}
                  to={sc.path}
                  className={`quick-action-btn ${sc.isFeatured ? 'featured' : ''}`}
                >
                  <div className={`quick-action-icon ${sc.colorClass}`}>
                    <IconComp />
                  </div>
                  <span className="quick-action-label">{sc.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
