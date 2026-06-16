import { useState, useEffect, useCallback } from 'react';
import { transactionAPI, customerAPI } from '../api';
import toast from 'react-hot-toast';

function formatNPR(v) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(v || 0);
}

function CustomerLedger({ customerId, triggerRefresh }) {
  const [ledger, setLedger] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!customerId) { setLedger([]); setCustomer(null); return; }
    setLoading(true);
    try {
      const res = await customerAPI.getLedger(customerId);
      setCustomer(res.data.customer);
      // Reverse for descending order
      setLedger([...(res.data.ledger || [])].reverse());
    } catch {
      setLedger([]);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => { load(); }, [load, triggerRefresh]);

  if (!customerId) return null;

  const balance = customer ? parseFloat(customer.current_balance) : 0;

  return (
    <div className="card" style={{ marginBottom: 'var(--space-6)', gridColumn: '1 / -1' }}>
      <div className="card-header">
        <div>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            📒 {customer?.name || 'Customer'} — Ledger
          </h3>
          {customer?.phone && (
            <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>
              {customer.phone}{customer.institution ? ` · ${customer.institution}` : ''}
            </p>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginBottom: 2 }}>Outstanding Balance</div>
          <div style={{
            fontSize: 'var(--font-size-xl)', fontWeight: 700,
            color: balance > 0 ? 'var(--danger-600)' : balance < 0 ? 'var(--success-600)' : 'var(--text-primary)'
          }}>
            NPR {formatNPR(Math.abs(balance))}
            {balance > 0 && <span style={{ fontSize: 'var(--font-size-xs)', marginLeft: 4, color: 'var(--danger-500)' }}>Due</span>}
            {balance < 0 && <span style={{ fontSize: 'var(--font-size-xs)', marginLeft: 4, color: 'var(--success-500)' }}>Overpaid</span>}
          </div>
        </div>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        {loading ? (
          <div className="loading-spinner"><div className="spinner"></div></div>
        ) : ledger.length === 0 ? (
          <div style={{ padding: 'var(--space-5)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)' }}>
            No transactions yet for this customer.
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', maxHeight: '280px', overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Details</th>
                  <th>Ref</th>
                  <th className="text-right" style={{ color: 'var(--danger-600)' }}>Debit (Sale)</th>
                  <th className="text-right" style={{ color: 'var(--success-600)' }}>Credit (Payment)</th>
                  <th className="text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((row, i) => (
                  <tr key={i} style={{ fontSize: 'var(--font-size-sm)' }}>
                    <td className="text-muted" style={{ whiteSpace: 'nowrap' }}>{row.date}</td>
                    <td style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.details}
                    </td>
                    <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>{row.reference || '—'}</td>
                    <td className="text-right font-mono" style={{ color: row.debit > 0 ? 'var(--danger-600)' : 'var(--gray-300)' }}>
                      {row.debit > 0 ? formatNPR(row.debit) : '—'}
                    </td>
                    <td className="text-right font-mono" style={{ color: row.credit > 0 ? 'var(--success-600)' : 'var(--gray-300)' }}>
                      {row.credit > 0 ? formatNPR(row.credit) : '—'}
                    </td>
                    <td className="text-right font-mono font-bold" style={{
                      color: row.balance > 0.01 ? 'var(--danger-600)' : row.balance < -0.01 ? 'var(--success-600)' : ''
                    }}>
                      {formatNPR(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SalesPage() {
  const [formData, setFormData] = useState({
    amount: '',
    paymentMethod: 'cash',
    paymentAccount: '',
    customerId: '',
    remarks: ''
  });
  const [customers, setCustomers] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [ledgerRefresh, setLedgerRefresh] = useState(0);

  useEffect(() => {
    loadRecent();
    loadCustomers();
  }, []);

  async function loadRecent() {
    try {
      const today = new Date().toISOString().split('T')[0];
      const [cashRes, onlineRes, creditRes] = await Promise.all([
        transactionAPI.list({ date: today, type: 'cash_shop_sale', limit: 20 }),
        transactionAPI.list({ date: today, type: 'online_shop_sale', limit: 20 }),
        transactionAPI.list({ date: today, type: 'credit_shop_sale', limit: 20 })
      ]);
      const all = [
        ...(cashRes.data.rows || []),
        ...(onlineRes.data.rows || []),
        ...(creditRes.data.rows || [])
      ].sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt));
      setRecentSales(all.slice(0, 20));
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRecent(false);
    }
  }

  async function loadCustomers() {
    try {
      const res = await customerAPI.list({ active: 'true', limit: 200 });
      setCustomers(res.data.rows || []);
    } catch { /* ignore */ }
  }

  function getTransactionType() {
    if (formData.paymentMethod === 'credit') return 'credit_shop_sale';
    if (formData.paymentMethod === 'cash') return 'cash_shop_sale';
    return 'online_shop_sale';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    const type = getTransactionType();
    if (type === 'credit_shop_sale' && !formData.customerId) {
      toast.error('Please select a customer for credit sales');
      return;
    }
    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await transactionAPI.create({
        type,
        date: today,
        amount: parseFloat(formData.amount),
        paymentMethod: formData.paymentMethod,
        paymentAccount: formData.paymentAccount || undefined,
        customerId: formData.customerId ? parseInt(formData.customerId) : undefined,
        remarks: formData.remarks || undefined
      });
      toast.success(`Sale of NPR ${formData.amount} recorded!`);
      const prevCustomer = formData.customerId;
      setFormData({ amount: '', paymentMethod: 'cash', paymentAccount: '', customerId: prevCustomer, remarks: '' });
      loadRecent();
      // Refresh the ledger panel if a customer was selected
      if (prevCustomer) setLedgerRefresh(r => r + 1);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record sale');
    } finally {
      setSaving(false);
    }
  }

  const paymentMethods = [
    { value: 'cash', label: '💵 Cash' },
    { value: 'fonepay', label: '📱 Fonepay' },
    { value: 'esewa', label: 'eSewa' },
    { value: 'khalti', label: 'Khalti' },
    { value: 'bank', label: 'Bank' },
    { value: 'credit', label: '📋 Credit (Udhari)' }
  ];

  const typeLabels = {
    cash_shop_sale: 'Cash', online_shop_sale: 'Online', credit_shop_sale: 'Credit'
  };

  const totalToday = recentSales.reduce((s, r) => s + parseFloat(r.amount), 0);

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Sales Entry</h1>
          <p className="page-description">Record shop sales — cash, online, or credit</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>

        {/* Customer ledger — spans full width when visible */}
        {formData.customerId && (
          <CustomerLedger
            customerId={formData.customerId}
            triggerRefresh={ledgerRefresh}
          />
        )}

        {/* ── Sale Form ── */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">New Sale</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="sale-amount">
                  Amount (NPR) <span className="required">*</span>
                </label>
                <input
                  id="sale-amount"
                  className="form-input"
                  type="number" step="0.01" min="0"
                  placeholder="Enter sale amount"
                  value={formData.amount}
                  onChange={e => setFormData(p => ({ ...p, amount: e.target.value }))}
                  autoFocus
                  style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, padding: 'var(--space-4)' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Payment Method</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                  {paymentMethods.map(pm => (
                    <button
                      key={pm.value} type="button"
                      className={`btn ${formData.paymentMethod === pm.value ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                      onClick={() => setFormData(p => ({ ...p, paymentMethod: pm.value }))}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Customer selector — always visible so ledger works for any payment type */}
              <div className="form-group">
                <label className="form-label" htmlFor="sale-customer">
                  Customer {formData.paymentMethod === 'credit' && <span className="required">*</span>}
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 400, marginLeft: 6, fontSize: 'var(--font-size-xs)' }}>
                    (select to see their ledger)
                  </span>
                </label>
                <select
                  id="sale-customer"
                  className="form-select"
                  value={formData.customerId}
                  onChange={e => setFormData(p => ({ ...p, customerId: e.target.value }))}
                >
                  <option value="">— No customer / walk-in —</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}{c.phone ? ` (${c.phone})` : ''}
                    </option>
                  ))}
                </select>
                {/* Email status indicator */}
                {formData.customerId && (() => {
                  const sel = customers.find(c => String(c.id) === String(formData.customerId));
                  if (!sel) return null;
                  return sel.email
                    ? <div style={{ marginTop: 4, fontSize: 'var(--font-size-xs)', color: 'var(--success-600)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        ✉ Statement will be emailed to <strong>{sel.email}</strong>
                      </div>
                    : formData.paymentMethod === 'credit'
                      ? <div style={{ marginTop: 4, fontSize: 'var(--font-size-xs)', color: 'var(--warning-600)' }}>
                          ⚠ No email on file — customer won't receive a statement. <a href="/customers" style={{ color: 'var(--primary-600)' }}>Add email →</a>
                        </div>
                      : null;
                })()}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="sale-remarks">Remarks</label>
                <input
                  id="sale-remarks"
                  className="form-input" type="text"
                  placeholder="Optional note"
                  value={formData.remarks}
                  onChange={e => setFormData(p => ({ ...p, remarks: e.target.value }))}
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                  {saving ? 'Saving...' : '💰 Record Sale'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* ── Today's Sales ── */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Today's Sales</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>
                Total: <strong style={{ color: 'var(--success-600)' }}>NPR {formatNPR(totalToday)}</strong>
              </span>
              <span className="badge badge-primary">{recentSales.length} entries</span>
            </div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loadingRecent ? (
              <div className="loading-spinner"><div className="spinner"></div></div>
            ) : recentSales.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">💸</div>
                <h3>No sales yet</h3>
                <p>Record your first sale for today.</p>
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Type</th>
                      <th>Customer</th>
                      <th className="text-right">Amount</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentSales.map(sale => (
                      <tr key={sale.id}>
                        <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)', whiteSpace: 'nowrap' }}>
                          {new Date(sale.created_at || sale.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td>
                          <span className={`badge ${sale.type === 'credit_shop_sale' ? 'badge-warning' : sale.type === 'online_shop_sale' ? 'badge-primary' : 'badge-success'}`}>
                            {typeLabels[sale.type] || sale.type}
                          </span>
                        </td>
                        <td className="text-muted" style={{ fontSize: 'var(--font-size-sm)' }}>
                          {sale.customer?.name || '—'}
                        </td>
                        <td className="text-right font-mono font-bold">
                          {formatNPR(sale.amount)}
                        </td>
                        <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {sale.remarks || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
