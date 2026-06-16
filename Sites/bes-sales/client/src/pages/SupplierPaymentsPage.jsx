import { useState, useEffect } from 'react';
import { supplierAPI, transactionAPI } from '../api';
import toast from 'react-hot-toast';
import { formatLabel } from '../utils/formatLabel';


export default function SupplierPaymentsPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [recentPayments, setRecentPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    supplierId: '',
    amount: '',
    paymentMethod: 'cash',
    remarks: ''
  });

  useEffect(() => {
    loadSuppliers();
    loadRecent();
  }, []);

  async function loadSuppliers() {
    try {
      const res = await supplierAPI.list({ limit: 100 });
      setSuppliers(res.data.rows || []);
    } catch (err) { console.error(err); }
  }

  async function loadRecent() {
    try {
      const today = new Date().toISOString().split('T')[0];
      const res = await transactionAPI.list({ date: today, type: 'supplier_payment', limit: 20 });
      setRecentPayments(res.data.rows || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const amount = parseFloat(formData.amount);
    if (!formData.supplierId) { toast.error('Please select a supplier'); return; }
    if (!amount || amount <= 0) { toast.error('Enter valid amount'); return; }

    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await transactionAPI.create({
        type: 'supplier_payment',
        date: today,
        amount,
        paymentMethod: formData.paymentMethod,
        paymentAccount: formData.paymentMethod === 'cash' ? 'Counter Cash' : 'Bank Account',
        supplierId: parseInt(formData.supplierId),
        remarks: formData.remarks || undefined
      });

      toast.success(`Payment of NPR ${amount} recorded successfully!`);
      setFormData({ supplierId: '', amount: '', paymentMethod: 'cash', remarks: '' });
      loadRecent();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Supplier Payments</h1>
          <p className="page-description">Record payments made to suppliers for outstanding balances</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>
        <div className="card">
          <div className="card-header"><h3 className="card-title">New Supplier Payment</h3></div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Supplier <span className="required">*</span></label>
                <select className="form-select" value={formData.supplierId} onChange={(e) => setFormData(p => ({...p, supplierId: e.target.value}))}>
                  <option value="">Select supplier</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Payable: NPR {parseFloat(s.current_balance || 0).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Amount Paid (NPR) <span className="required">*</span></label>
                <input className="form-input" type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData(p => ({...p, amount: e.target.value}))} />
              </div>

              <div className="form-group">
                <label className="form-label">Payment Method</label>
                <select className="form-select" value={formData.paymentMethod} onChange={(e) => setFormData(p => ({...p, paymentMethod: e.target.value}))}>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Remarks</label>
                <input className="form-input" placeholder="Optional" value={formData.remarks} onChange={(e) => setFormData(p => ({...p, remarks: e.target.value}))} />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-danger btn-lg" disabled={saving}>{saving ? 'Saving...' : '💸 Record Payment'}</button>
              </div>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Today's Payments</h3>
            <span className="badge badge-danger">{recentPayments.length} entries</span>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : recentPayments.length === 0 ? (
              <div className="empty-state">📋<h3>No payments today</h3></div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead><tr><th>Supplier</th><th>Amount</th><th>Method</th><th>Remarks</th></tr></thead>
                  <tbody>
                    {recentPayments.map(p => (
                      <tr key={p.id}>
                        <td className="font-bold">{p.supplier?.name}</td>
                        <td className="font-mono text-danger font-bold">{parseFloat(p.amount).toLocaleString()}</td>
                        <td><span className="badge badge-gray">{formatLabel(p.payment_method)}</span></td>
                        <td className="text-muted">{p.remarks || '—'}</td>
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
