import { useState, useEffect } from 'react';
import { supplierAPI, transactionAPI } from '../api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineEye, HiOutlineCash } from 'react-icons/hi';
import PrivacyToggle, { HiddenValue, useFinancialVisibility } from '../components/PrivacyToggle';
import { formatLabel } from '../utils/formatLabel';

function formatNPR(amount) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(amount || 0);
}

export default function SuppliersPage() {
  useFinancialVisibility();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showPayment, setShowPayment] = useState(null);
  const [showLedger, setShowLedger] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [formData, setFormData] = useState({ name: '', phone: '', address: '', type: 'book_supplier', opening_balance: '0', notes: '' });
  const [paymentData, setPaymentData] = useState({ amount: '', paymentMethod: 'cash', remarks: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadSuppliers(); }, [search]);

  async function loadSuppliers() {
    try {
      const res = await supplierAPI.list({ search, active: 'true', limit: 100 });
      setSuppliers(res.data.rows || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  async function handleCreateSupplier(e) {
    e.preventDefault();
    if (!formData.name) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      await supplierAPI.create({ ...formData, opening_balance: parseFloat(formData.opening_balance) || 0 });
      toast.success('Supplier added!');
      setShowForm(false);
      setFormData({ name: '', phone: '', address: '', type: 'book_supplier', opening_balance: '0', notes: '' });
      loadSuppliers();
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
        type: 'supplier_payment', date: today, amount,
        paymentMethod: paymentData.paymentMethod,
        paymentAccount: paymentData.paymentMethod === 'cash' ? 'Counter Cash' : 'Bank Account',
        supplierId: showPayment.id,
        remarks: paymentData.remarks || undefined
      });
      toast.success(`Payment of NPR ${amount} made to supplier!`);
      setShowPayment(null);
      setPaymentData({ amount: '', paymentMethod: 'cash', remarks: '' });
      loadSuppliers();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  }

  async function viewLedger(supplier) {
    setShowLedger(supplier);
    try {
      const res = await supplierAPI.getLedger(supplier.id);
      setLedgerData(res.data);
    } catch { toast.error('Failed to load ledger'); }
  }

  const supplierTypes = ['book_supplier', 'stationery_wholesaler', 'paper_supplier', 'printing_material', 'binding_material', 'maintenance', 'service_provider', 'other'];

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Suppliers</h1>
          <p className="page-description">Manage suppliers and payables</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <PrivacyToggle />
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <HiOutlinePlus /> Add Supplier
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <input className="form-input" style={{ maxWidth: '300px' }} placeholder="Search by name..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
            <div className="table-container" style={{ border: 'none' }}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th><th>Phone</th><th>Type</th><th className="text-right">Balance</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map(s => (
                    <tr key={s.id}>
                      <td className="font-bold">{s.name}</td>
                      <td className="text-muted">{s.phone || '—'}</td>
                      <td><span className="badge badge-gray">{formatLabel(s.type)}</span></td>
                      <td className={`text-right font-mono ${parseFloat(s.current_balance) > 0 ? 'text-danger' : 'text-success'}`}>
                        <HiddenValue type="suppliers" value={formatNPR(s.current_balance)} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => viewLedger(s)} title="View Ledger"><HiOutlineEye /></button>
                          <button className="btn btn-danger btn-sm" onClick={() => setShowPayment(s)} title="Make Payment"><HiOutlineCash /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {suppliers.length === 0 && (
                    <tr><td colSpan="5" className="text-center text-muted" style={{ padding: 'var(--space-8)' }}>No suppliers found</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Supplier Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Add Supplier</h3>
              <button className="modal-close" onClick={() => setShowForm(false)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleCreateSupplier}>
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
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Type</label>
                    <select className="form-select" value={formData.type} onChange={(e) => setFormData(p => ({...p, type: e.target.value}))}>
                      {supplierTypes.map(t => <option key={t} value={t}>{formatLabel(t)}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Opening Balance</label>
                    <input className="form-input" type="number" step="0.01" value={formData.opening_balance} onChange={(e) => setFormData(p => ({...p, opening_balance: e.target.value}))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Address</label>
                  <input className="form-input" value={formData.address} onChange={(e) => setFormData(p => ({...p, address: e.target.value}))} />
                </div>
                <div className="modal-footer" style={{ padding: 0, border: 'none', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Add Supplier'}</button>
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
              <h3 className="modal-title">Make Payment — {showPayment.name}</h3>
              <button className="modal-close" onClick={() => setShowPayment(null)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 'var(--space-4)', color: 'var(--text-secondary)' }}>
                Current balance: <strong className="text-danger">NPR <HiddenValue type="suppliers" value={formatNPR(showPayment.current_balance)} /></strong>
              </p>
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
                    <option value="bank">Bank</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Remarks</label>
                  <input className="form-input" value={paymentData.remarks} onChange={(e) => setPaymentData(p => ({...p, remarks: e.target.value}))} />
                </div>
                <div className="modal-footer" style={{ padding: 0, border: 'none', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowPayment(null)}>Cancel</button>
                  <button type="submit" className="btn btn-danger" disabled={saving}>{saving ? 'Saving...' : 'Make Payment'}</button>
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
                      <tr><th>Date</th><th>Details</th><th className="text-right">Debit (Paid)</th><th className="text-right">Credit (Bill)</th><th className="text-right">Balance</th></tr>
                    </thead>
                    <tbody>
                      {ledgerData.ledger?.map((entry, i) => (
                        <tr key={i}>
                          <td className="text-muted">{entry.date}</td>
                          <td>{entry.details}</td>
                          <td className="text-right font-mono">{entry.debit > 0 ? <HiddenValue type="suppliers" value={formatNPR(entry.debit)} /> : ''}</td>
                          <td className="text-right font-mono">{entry.credit > 0 ? <HiddenValue type="suppliers" value={formatNPR(entry.credit)} /> : ''}</td>
                          <td className="text-right font-mono font-bold"><HiddenValue type="suppliers" value={formatNPR(entry.balance)} /></td>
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
