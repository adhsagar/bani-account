import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { VisibilityProvider } from './components/PrivacyToggle';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AnalyticsPage from './pages/AnalyticsPage';
import DailyPage from './pages/DailyPage';
import CashAuditPage from './pages/CashAuditPage';
import SalesPage from './pages/SalesPage';
import CashExchangePage from './pages/CashExchangePage';
import EsewaRechargePage from './pages/EsewaRechargePage';
import CustomersPage from './pages/CustomersPage';
import ExpensesPage from './pages/ExpensesPage';
import SuppliersPage from './pages/SuppliersPage';
import PurchasesPage from './pages/PurchasesPage';
import SupplierPaymentsPage from './pages/SupplierPaymentsPage';
import DepositsPage from './pages/DepositsPage';
import LedgersPage from './pages/LedgersPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import UsedBooksPage from './pages/UsedBooksPage';
import BackDatePage from './pages/BackDatePage';

// ── Spinner ──────────────────────────────────────────────────
function FullScreenSpinner() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
      <div className="spinner"></div>
    </div>
  );
}

// ── Route guard: must be logged in ───────────────────────────
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

// ── Route guard: must be logged in AND have page permission ──
function RoleRoute({ path, children }) {
  const { user, loading, userCanVisit } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/login" replace />;

  if (!userCanVisit(path || location.pathname)) {
    return (
      <Layout>
        <div className="empty-state" style={{ marginTop: '10vh' }}>
          <div className="empty-state-icon">🔒</div>
          <h3>Access Restricted</h3>
          <p>You don't have permission to view this page.<br />
            Contact the shop owner to request access.</p>
          <button className="btn btn-primary" style={{ marginTop: 'var(--space-4)' }}
            onClick={() => window.history.back()}>
            Go Back
          </button>
        </div>
      </Layout>
    );
  }

  return children;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenSpinner />;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />

      {/* Dashboard — all logged-in users */}
      <Route path="/" element={
        <ProtectedRoute><Layout><DashboardPage /></Layout></ProtectedRoute>
      } />

      <Route path="/analytics" element={
        <RoleRoute path="/analytics"><Layout><AnalyticsPage /></Layout></RoleRoute>
      } />

      {/* staff+ */}
      <Route path="/daily" element={
        <RoleRoute path="/daily"><Layout><DailyPage /></Layout></RoleRoute>
      } />
      <Route path="/sales" element={
        <RoleRoute path="/sales"><Layout><SalesPage /></Layout></RoleRoute>
      } />
      <Route path="/cash-exchange" element={
        <RoleRoute path="/cash-exchange"><Layout><CashExchangePage /></Layout></RoleRoute>
      } />
      <Route path="/esewa-recharge" element={
        <RoleRoute path="/esewa-recharge"><Layout><EsewaRechargePage /></Layout></RoleRoute>
      } />
      <Route path="/customers" element={
        <RoleRoute path="/customers"><Layout><CustomersPage /></Layout></RoleRoute>
      } />
      <Route path="/used-books" element={
        <RoleRoute path="/used-books"><Layout><UsedBooksPage /></Layout></RoleRoute>
      } />
      <Route path="/expenses" element={
        <RoleRoute path="/expenses"><Layout><ExpensesPage /></Layout></RoleRoute>
      } />

      {/* admin+ */}
      <Route path="/suppliers" element={
        <RoleRoute path="/suppliers"><Layout><SuppliersPage /></Layout></RoleRoute>
      } />
      <Route path="/purchases" element={
        <RoleRoute path="/purchases"><Layout><PurchasesPage /></Layout></RoleRoute>
      } />
      <Route path="/supplier-payments" element={
        <RoleRoute path="/supplier-payments"><Layout><SupplierPaymentsPage /></Layout></RoleRoute>
      } />
      <Route path="/deposits" element={
        <RoleRoute path="/deposits"><Layout><DepositsPage /></Layout></RoleRoute>
      } />
      <Route path="/settings" element={
        <RoleRoute path="/settings"><Layout><SettingsPage /></Layout></RoleRoute>
      } />
      <Route path="/audit-logs" element={
        <RoleRoute path="/audit-logs"><Layout><AuditLogsPage /></Layout></RoleRoute>
      } />
      <Route path="/cash-audit" element={
        <RoleRoute path="/cash-audit"><Layout><CashAuditPage /></Layout></RoleRoute>
      } />

      {/* accountant+ */}
      <Route path="/ledgers" element={
        <RoleRoute path="/ledgers"><Layout><LedgersPage /></Layout></RoleRoute>
      } />
      <Route path="/reports" element={
        <ProtectedRoute><Navigate to="/analytics?tab=historical" replace /></ProtectedRoute>
      } />

      {/* super_admin only */}
      <Route path="/users" element={
        <RoleRoute path="/users"><Layout><UsersPage /></Layout></RoleRoute>
      } />
      <Route path="/backdate" element={
        <RoleRoute path="/backdate"><Layout><BackDatePage /></Layout></RoleRoute>
      } />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <VisibilityProvider>
          <AppRoutes />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3000,
              style: {
                fontFamily: 'Inter, sans-serif',
                fontSize: '0.875rem',
                borderRadius: '12px',
                padding: '12px 16px',
              },
            }}
          />
        </VisibilityProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
