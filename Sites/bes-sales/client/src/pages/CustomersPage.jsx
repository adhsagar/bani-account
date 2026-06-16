import { useState, useEffect } from 'react';
import { customerAPI, transactionAPI } from '../api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineEye, HiOutlineCash, HiOutlineMail } from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';
import PrivacyToggle, { HiddenValue, useFinancialVisibility } from '../components/PrivacyToggle';
import { formatLabel } from '../utils/formatLabel';

function formatNPR(amount) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(amount || 0);
}

export default function CustomersPage() {
  const { userCan } = useAuth();
  useFinancialVisibility();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showPayment, setShowPayment] = useState(null);
  const [showLedger, setShowLedger] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', address: '', institution: '', type: 'regular', opening_balance: '0', credit_limit: '', notes: '' });
  const [paymentData, setPaymentData] = useState({ amount: '', paymentMethod: 'cash', remarks: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadCustomers(); }, [search]);

  async function loadCustomers() {
    try {
      const res = await customerAPI.list({ search, active: 'true', limit: 100 });
      setCustomers(res.data.rows || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  function openAddForm() {
    setEditingCustomer(null);
    setFormData({ name: '', phone: '', email: '', address: '', institution: '', type: 'regular', opening_balance: '0', credit_limit: '', notes: '' });
    setShowForm(true);
  }

  function openEditForm(c) {
    setEditingCustomer(c);
    setFormData({ name: c.name, phone: c.phone || '', email: c.email || '', address: c.address || '', institution: c.institution || '', type: c.type || 'regular', opening_balance: String(c.opening_balance || 0), credit_limit: c.credit_limit || '', notes: c.notes || '' });
    setShowForm(true);
  }

  async function handleSaveCustomer(e) {
    e.preventDefault();
    if (!formData.name) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      if (editingCustomer) {
        await customerAPI.update(editingCustomer.id, formData);
        toast.success('Customer updated!');
      } else {
        await customerAPI.create({ ...formData, opening_balance: parseFloat(formData.opening_balance) || 0 });
        toast.success('Customer added!');
      }
      setShowForm(false);
      setFormData({ name: '', phone: '', email: '', address: '', institution: '', type: 'regular', opening_balance: '0', credit_limit: '', notes: '' });
      loadCustomers();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  }

  async function handlePayment(e) {
    e.preventDefault();
    const amount = parseFloat(paymentData.amount);
    if (!amount || amount <= 0) { toast.error('Enter valid amount'); return; }
    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await transactionAPI.create({
        type: 'customer_payment', date: today, amount,
        paymentMethod: paymentData.paymentMethod,
        customerId: showPayment.id,
        remarks: paymentData.remarks || undefined
      });
      toast.success(`Payment of NPR ${amount} received!`);
      setShowPayment(null);
      setPaymentData({ amount: '', paymentMethod: 'cash', remarks: '' });
      loadCustomers();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  }

  async function viewLedger(customer) {
    setShowLedger(customer);
    try {
      const res = await customerAPI.getLedger(customer.id);
      setLedgerData(res.data);
    } catch { toast.error('Failed to load ledger'); }
  }

  const customerTypes = ['walk_in', 'regular', 'student', 'teacher', 'school', 'college', 'office', 'organization', 'other'];

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-description">Manage customers and credit accounts</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <PrivacyToggle />
          {userCan('customer_create') && (
            <button className="btn btn-primary" onClick={openAddForm}>
              <HiOutlinePlus /> Add Customer
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <input className="form-input" style={{ maxWidth: '300px' }} placeholder="Search by name or phone..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
            <div className="table-container" style={{ border: 'none' }}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th><th>Phone</th><th>Email</th><th>Type</th><th className="text-right">Balance</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map(c => (
                    <tr key={c.id}>
                      <td className="font-bold">{c.name}</td>
                      <td className="text-muted" style={{ fontSize: 'var(--font-size-sm)' }}>{c.phone || '—'}</td>
                      <td>
                        {c.email
                          ? <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--success-600)', fontSize: 'var(--font-size-xs)' }}><HiOutlineMail /> {c.email}</span>
                          : <span className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>—</span>}
                      </td>
                      <td><span className="badge badge-gray">{formatLabel(c.type)}</span></td>
                      <td className={`text-right font-mono ${parseFloat(c.current_balance) > 0 ? 'text-danger' : 'text-success'}`}>
                        <HiddenValue type="customers" value={formatNPR(c.current_balance)} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => viewLedger(c)} title="View Ledger"><HiOutlineEye /></button>
                          {userCan('customer_payment') && (
                            <button className="btn btn-success btn-sm" onClick={() => setShowPayment(c)} title="Receive Payment"><HiOutlineCash /></button>
                          )}
                          {userCan('customer_edit') && (
                            <button className="btn btn-ghost btn-sm" onClick={() => openEditForm(c)} title="Edit">Edit</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {customers.length === 0 && (
                    <tr><td colSpan="5" className="text-center text-muted" style={{ padding: 'var(--space-8)' }}>No customers found</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h3 className="modal-title">{editingCustomer ? 'Edit Customer' : 'Add Customer'}</h3>
              <button className="modal-close" onClick={() => setShowForm(false)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSaveCustomer}>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Name <span className="required">*</span></label>
                    <input className="form-input" value={formData.name} onChange={(e) => setFormData(p => ({...p, name: e.target.value}))} autoFocus />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input className="form-input" value={formData.phone} onChange={(e) => setFormData(p => ({...p, phone: e.target.value}))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                    <HiOutlineMail /> Email
                    <span style={{ color: 'var(--success-600)', fontWeight: 400, fontSize: 'var(--font-size-xs)', marginLeft: 4 }}>
                      — statement emails will be sent here automatically
                    </span>
                  </label>
                  <input className="form-input" type="email" placeholder="customer@email.com" value={formData.email} onChange={(e) => setFormData(p => ({...p, email: e.target.value}))} />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Type</label>
                    <select className="form-select" value={formData.type} onChange={(e) => setFormData(p => ({...p, type: e.target.value}))}>
                      {customerTypes.map(t => <option key={t} value={t}>{formatLabel(t)}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Credit Limit (NPR)</label>
                    <input className="form-input" type="number" step="0.01" placeholder="Leave blank for unlimited" value={formData.credit_limit} onChange={(e) => setFormData(p => ({...p, credit_limit: e.target.value}))} />
                  </div>
                </div>
                {!editingCustomer && (
                  <div className="form-group">
                    <label className="form-label">Opening Balance (NPR)</label>
                    <input className="form-input" type="number" step="0.01" value={formData.opening_balance} onChange={(e) => setFormData(p => ({...p, opening_balance: e.target.value}))} />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Address</label>
                  <input className="form-input" value={formData.address} onChange={(e) => setFormData(p => ({...p, address: e.target.value}))} />
                </div>
                <div className="modal-footer" style={{ padding: 0, border: 'none', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPayment && (
        <div className="modal-overlay" onClick={() => setShowPayment(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Receive Payment — {showPayment.name}</h3>
              <button className="modal-close" onClick={() => setShowPayment(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                  Outstanding: <strong className="text-danger">NPR <HiddenValue type="customers" value={formatNPR(showPayment.current_balance)} /></strong>
                </p>
                {showPayment.email
                  ? <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--success-600)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <HiOutlineMail /> Statement will auto-email to {showPayment.email}
                    </span>
                  : <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--warning-600)' }}>⚠ No email on file — customer won't receive a statement</span>}
              </div>
              <form onSubmit={handlePayment}>
                <div className="form-group">
                  <label className="form-label">Amount (NPR) <span className="required">*</span></label>
                  <input className="form-input" type="number" step="0.01" value={paymentData.amount}
                    onChange={(e) => setPaymentData(p => ({...p, amount: e.target.value}))} autoFocus />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Method</label>
                  <select className="form-select" value={paymentData.paymentMethod}
                    onChange={(e) => setPaymentData(p => ({...p, paymentMethod: e.target.value}))}>
                    <option value="cash">Cash</option>
                    <option value="fonepay">Fonepay</option>
                    <option value="esewa">eSewa</option>
                    <option value="bank">Bank</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Remarks</label>
                  <input className="form-input" value={paymentData.remarks} onChange={(e) => setPaymentData(p => ({...p, remarks: e.target.value}))} />
                </div>
                <div className="modal-footer" style={{ padding: 0, border: 'none', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowPayment(null)}>Cancel</button>
                  <button type="submit" className="btn btn-success" disabled={saving}>{saving ? 'Saving...' : 'Receive Payment'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Ledger Modal */}
      {showLedger && (
        <div className="modal-overlay" onClick={() => { setShowLedger(null); setLedgerData(null); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '700px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Ledger — {showLedger.name}</h3>
              <button className="modal-close" onClick={() => { setShowLedger(null); setLedgerData(null); }}>×</button>
            </div>
            <div className="modal-body" style={{ padding: 0 }}>
              {!ledgerData ? <div className="loading-spinner"><div className="spinner"></div></div> : (
                <div className="table-container" style={{ border: 'none' }}>
                  <table>
                    <thead>
                      <tr><th>Date</th><th>Details</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="text-right">Balance</th></tr>
                    </thead>
                    <tbody>
                      {ledgerData.ledger?.map((entry, i) => (
                        <tr key={i}>
                          <td className="text-muted">{entry.date}</td>
                          <td>{entry.details}</td>
                          <td className="text-right font-mono">{entry.debit > 0 ? <HiddenValue type="customers" value={formatNPR(entry.debit)} /> : ''}</td>
                          <td className="text-right font-mono">{entry.credit > 0 ? <HiddenValue type="customers" value={formatNPR(entry.credit)} /> : ''}</td>
                          <td className="text-right font-mono font-bold"><HiddenValue type="customers" value={formatNPR(entry.balance)} /></td>
                        </tr>
                      ))}
                      {(!ledgerData.ledger || ledgerData.ledger.length === 0) && (
                        <tr><td colSpan="5" className="text-center text-muted" style={{ padding: 'var(--space-6)' }}>No transactions yet</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
