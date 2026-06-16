import { useState, useEffect } from 'react';
import { transactionAPI, expenseAPI } from '../api';
import toast from 'react-hot-toast';

export default function ExpensesPage() {
  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState({ category: '', amount: '', paymentMethod: 'cash', paidTo: '', remarks: '' });
  const [saving, setSaving] = useState(false);
  const [recentExpenses, setRecentExpenses] = useState([]);

  useEffect(() => {
    loadCategories();
    loadRecent();
  }, []);

  async function loadCategories() {
    try {
      const res = await expenseAPI.getCategories();
      setCategories(res.data || []);
      if (res.data?.length > 0) setFormData(prev => ({ ...prev, category: res.data[0].name }));
    } catch (err) { console.error(err); }
  }

  async function loadRecent() {
    try {
      const today = new Date().toISOString().split('T')[0];
      const res = await transactionAPI.list({ date: today, type: 'expense', limit: 20 });
      setRecentExpenses(res.data.rows || []);
    } catch (err) { console.error(err); }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const amount = parseFloat(formData.amount);
    if (!amount || amount <= 0) { toast.error('Enter valid amount'); return; }
    if (!formData.category) { toast.error('Select a category'); return; }
    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await transactionAPI.create({
        type: 'expense', date: today, amount,
        expenseAccount: formData.category,
        expenseCategory: formData.category,
        paymentMethod: formData.paymentMethod,
        paymentAccount: formData.paymentMethod === 'cash' ? 'Counter Cash' : 'Bank Account',
        remarks: [formData.paidTo ? `Paid to: ${formData.paidTo}` : '', formData.remarks].filter(Boolean).join(' | ') || undefined
      });
      toast.success(`Expense of NPR ${amount} recorded!`);
      setFormData(prev => ({ ...prev, amount: '', paidTo: '', remarks: '' }));
      loadRecent();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  }

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-description">Record shop expenses</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>
        <div className="card">
          <div className="card-header"><h3 className="card-title">New Expense</h3></div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Category <span className="required">*</span></label>
                <select className="form-select" value={formData.category} onChange={(e) => setFormData(p => ({...p, category: e.target.value}))}>
                  <option value="">Select category</option>
                  {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Amount (NPR) <span className="required">*</span></label>
                <input className="form-input" type="number" step="0.01" placeholder="Expense amount"
                  value={formData.amount} onChange={(e) => setFormData(p => ({...p, amount: e.target.value}))} style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700 }} />
              </div>
              <div className="form-group">
                <label className="form-label">Payment Method</label>
                <select className="form-select" value={formData.paymentMethod} onChange={(e) => setFormData(p => ({...p, paymentMethod: e.target.value}))}>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Paid To</label>
                <input className="form-input" placeholder="Optional" value={formData.paidTo} onChange={(e) => setFormData(p => ({...p, paidTo: e.target.value}))} />
              </div>
              <div className="form-group">
                <label className="form-label">Remarks</label>
                <input className="form-input" placeholder="Optional" value={formData.remarks} onChange={(e) => setFormData(p => ({...p, remarks: e.target.value}))} />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-danger btn-lg" disabled={saving}>{saving ? 'Saving...' : '📝 Record Expense'}</button>
              </div>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Today's Expenses</h3>
            <span className="badge badge-danger">{recentExpenses.length} entries</span>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {recentExpenses.length === 0 ? (
              <div className="empty-state"><div className="empty-state-icon">📋</div><h3>No expenses today</h3></div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead><tr><th>Time</th><th>Category</th><th className="text-right">Amount</th></tr></thead>
                  <tbody>
                    {recentExpenses.map(exp => (
                      <tr key={exp.id}>
                        <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                          {new Date(exp.created_at || exp.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td>{exp.remarks?.split('|')[0] || 'Expense'}</td>
                        <td className="text-right font-mono font-bold text-danger">{parseFloat(exp.amount).toLocaleString()}</td>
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
