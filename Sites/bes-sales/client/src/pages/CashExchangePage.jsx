import { useState } from 'react';
import { transactionAPI } from '../api';
import toast from 'react-hot-toast';

export default function CashExchangePage() {
  const [formData, setFormData] = useState({
    onlineChannel: 'fonepay',
    onlineAmount: '',
    cashGiven: '',
    serviceCharge: '0',
    reference: '',
    remarks: ''
  });
  const [saving, setSaving] = useState(false);

  const channels = [
    { value: 'fonepay', label: 'Fonepay', account: 'Fonepay Settlement' },
    { value: 'esewa', label: 'eSewa', account: 'eSewa Wallet' },
    { value: 'khalti', label: 'Khalti', account: 'Khalti Wallet' },
    { value: 'bank', label: 'Bank', account: 'Bank Account' },
  ];

  async function handleSubmit(e) {
    e.preventDefault();
    const cashGiven = parseFloat(formData.cashGiven);
    const serviceCharge = parseFloat(formData.serviceCharge) || 0;

    if (!cashGiven || cashGiven <= 0) {
      toast.error('Enter the cash amount given');
      return;
    }

    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const channel = channels.find(c => c.value === formData.onlineChannel);
      const type = serviceCharge > 0 ? 'cash_exchange_with_charge' : 'cash_exchange_no_charge';

      await transactionAPI.create({
        type,
        date: today,
        amount: cashGiven,
        fee: serviceCharge,
        paymentMethod: formData.onlineChannel,
        paymentAccount: channel?.account || 'Fonepay Settlement',
        reference: formData.reference || undefined,
        remarks: formData.remarks || undefined
      });

      toast.success(`Cash exchange recorded! Cash: NPR ${cashGiven}, Fee: NPR ${serviceCharge}`);
      setFormData({ onlineChannel: 'fonepay', onlineAmount: '', cashGiven: '', serviceCharge: '0', reference: '', remarks: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record exchange');
    } finally {
      setSaving(false);
    }
  }

  const cashGiven = parseFloat(formData.cashGiven) || 0;
  const serviceCharge = parseFloat(formData.serviceCharge) || 0;
  const onlineReceived = cashGiven + serviceCharge;

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cash Exchange</h1>
          <p className="page-description">Customer sends money online, takes cash from counter</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: '600px' }}>
        <div className="card-header">
          <h3 className="card-title">New Cash Exchange</h3>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Online Channel</label>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                {channels.map(ch => (
                  <button
                    key={ch.value}
                    type="button"
                    className={`btn ${formData.onlineChannel === ch.value ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                    onClick={() => setFormData(prev => ({ ...prev, onlineChannel: ch.value }))}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="cash-given">
                  Cash Given <span className="required">*</span>
                </label>
                <input
                  id="cash-given"
                  className="form-input"
                  type="number"
                  step="0.01"
                  placeholder="Cash handed to customer"
                  value={formData.cashGiven}
                  onChange={(e) => setFormData(prev => ({ ...prev, cashGiven: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="service-charge">Service Charge</label>
                <input
                  id="service-charge"
                  className="form-input"
                  type="number"
                  step="0.01"
                  placeholder="0"
                  value={formData.serviceCharge}
                  onChange={(e) => setFormData(prev => ({ ...prev, serviceCharge: e.target.value }))}
                />
              </div>
            </div>

            {cashGiven > 0 && (
              <div style={{ background: 'var(--gray-50)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-4)' }}>
                <div className="closing-row"><span>Cash given out</span><span className="font-mono">NPR {cashGiven.toLocaleString()}</span></div>
                <div className="closing-row"><span>Service charge (income)</span><span className="font-mono text-success">NPR {serviceCharge.toLocaleString()}</span></div>
                <div className="closing-row" style={{ borderBottom: 'none' }}><span>Online received</span><span className="font-mono font-bold">NPR {onlineReceived.toLocaleString()}</span></div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="exchange-ref">Reference / Transaction ID</label>
              <input
                id="exchange-ref"
                className="form-input"
                type="text"
                placeholder="Optional reference"
                value={formData.reference}
                onChange={(e) => setFormData(prev => ({ ...prev, reference: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="exchange-remarks">Remarks</label>
              <input
                id="exchange-remarks"
                className="form-input"
                type="text"
                placeholder="Optional"
                value={formData.remarks}
                onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
              />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                {saving ? 'Saving...' : '🔄 Record Exchange'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
