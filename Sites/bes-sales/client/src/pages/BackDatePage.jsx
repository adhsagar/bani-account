import { useState } from 'react';
import { backdateAPI } from '../api';
import toast from 'react-hot-toast';
import { HiOutlineCalendar, HiOutlineCash, HiOutlineDeviceMobile, HiOutlineReceiptTax, HiOutlineCreditCard } from 'react-icons/hi';

export default function BackDatePage() {
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    opening_cash: '',
    closing_cash: '',
    fonepay_total: '',
    total_cash_sales: '',
    total_credit_sales: '',
    total_expenses: ''
  });
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.date) {
      toast.error('Please select a date.');
      return;
    }

    setSaving(true);
    setResult(null);
    try {
      // Convert empty strings to null for the backend
      const payload = Object.fromEntries(
        Object.entries(formData).map(([key, value]) => [key, value === '' ? null : value])
      );
      const res = await backdateAPI.submitDay(payload);
      toast.success(res.data.message || `Successfully processed historical data for ${formData.date}.`);
      setResult(res.data.summary);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit historical data.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Back-Date Entry</h1>
          <p className="page-description">Enter historical daily totals for any past date. For authorized users only.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)', alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Historical Day Entry</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="date" className="form-label">Date <span className="required">*</span></label>
                <input
                  type="date"
                  id="date"
                  name="date"
                  className="form-input"
                  value={formData.date}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="opening_cash" className="form-label">Opening Cash</label>
                  <input type="number" id="opening_cash" name="opening_cash" className="form-input" placeholder="e.g. 5000" value={formData.opening_cash} onChange={handleInputChange} />
                </div>
                <div className="form-group">
                  <label htmlFor="closing_cash" className="form-label">Closing Cash</label>
                  <input type="number" id="closing_cash" name="closing_cash" className="form-input" placeholder="Counted cash" value={formData.closing_cash} onChange={handleInputChange} />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="fonepay_total" className="form-label">Fonepay / Online Total</label>
                <input type="number" id="fonepay_total" name="fonepay_total" className="form-input" placeholder="From merchant app" value={formData.fonepay_total} onChange={handleInputChange} />
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', margin: 'var(--space-6) 0' }}></div>

              <h4 style={{ fontWeight: 600, marginBottom: 'var(--space-4)' }}>Summary Transactions</h4>

              <div className="form-group">
                <label htmlFor="total_cash_sales" className="form-label">Total Cash Sales</label>
                <input type="number" id="total_cash_sales" name="total_cash_sales" className="form-input" placeholder="Sum of all cash sales" value={formData.total_cash_sales} onChange={handleInputChange} />
              </div>
              <div className="form-group">
                <label htmlFor="total_credit_sales" className="form-label">Total Credit (Udhari) Sales</label>
                <input type="number" id="total_credit_sales" name="total_credit_sales" className="form-input" placeholder="Sum of all credit sales" value={formData.total_credit_sales} onChange={handleInputChange} />
              </div>
              <div className="form-group">
                <label htmlFor="total_expenses" className="form-label">Total Expenses</label>
                <input type="number" id="total_expenses" name="total_expenses" className="form-input" placeholder="Sum of all cash expenses" value={formData.total_expenses} onChange={handleInputChange} />
              </div>
              
              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                  {saving ? 'Processing...' : '💾 Submit Historical Day'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {result && (
          <div className="card animate-slide-up" style={{ background: 'var(--gray-50)', borderStyle: 'dashed' }}>
            <div className="card-header">
              <h3 className="card-title">Processing Summary</h3>
            </div>
            <div className="card-body">
              <p>The following records were created for <strong>{result.date}</strong>:</p>
              <ul>
                <li><strong>Daily Period:</strong> {result.daily_period_status}</li>
                <li><strong>Cash Flow Difference:</strong> NPR {result.cash_difference} ({result.cash_difference_status})</li>
                <li><strong>Journal Entries Created:</strong> {result.journals_created}</li>
              </ul>
              <h4 style={{ marginTop: 'var(--space-4)'}}>Generated Transactions:</h4>
              <pre style={{ background: 'var(--gray-200)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-size-xs)'}}>
                {JSON.stringify(result.transactions, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
