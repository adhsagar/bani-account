import { useState } from 'react';
import { transactionAPI } from '../api';
import toast from 'react-hot-toast';

export default function EsewaRechargePage() {
  const [serviceType, setServiceType] = useState('esewa_load');
  const [formData, setFormData] = useState({
    customerPhone: '',
    loadAmount: '',
    serviceCharge: '',
    walletAccount: 'eSewa Wallet',
    reference: '',
    remarks: ''
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const loadAmount = parseFloat(formData.loadAmount);
    const fee = parseFloat(formData.serviceCharge) || 0;

    if (!loadAmount || loadAmount <= 0) {
      toast.error('Enter the load/recharge amount');
      return;
    }

    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const data = serviceType === 'esewa_load'
        ? { type: 'esewa_load', date: today, loadAmount, fee, walletAccount: formData.walletAccount, reference: formData.reference, remarks: formData.remarks }
        : { type: 'mobile_recharge', date: today, rechargeAmount: loadAmount, fee, walletAccount: formData.walletAccount, reference: formData.reference, remarks: formData.remarks };

      await transactionAPI.create(data);
      toast.success(`${serviceType === 'esewa_load' ? 'eSewa load' : 'Mobile recharge'} recorded! Amount: NPR ${loadAmount}, Fee: NPR ${fee}`);
      setFormData({ customerPhone: '', loadAmount: '', serviceCharge: '', walletAccount: 'eSewa Wallet', reference: '', remarks: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record');
    } finally {
      setSaving(false);
    }
  }

  const loadAmount = parseFloat(formData.loadAmount) || 0;
  const fee = parseFloat(formData.serviceCharge) || 0;
  const cashReceived = loadAmount + fee;

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">eSewa / Mobile Recharge</h1>
          <p className="page-description">Load eSewa or recharge mobile — only commission is income</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: '600px' }}>
        <div className="card-header">
          <h3 className="card-title">New Service Transaction</h3>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Service Type</label>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button type="button" className={`btn ${serviceType === 'esewa_load' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setServiceType('esewa_load')}>eSewa Load</button>
                <button type="button" className={`btn ${serviceType === 'mobile_recharge' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setServiceType('mobile_recharge')}>Mobile Recharge</button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cust-phone">Customer Phone / Account</label>
              <input id="cust-phone" className="form-input" type="text" placeholder="Phone number"
                value={formData.customerPhone} onChange={(e) => setFormData(prev => ({ ...prev, customerPhone: e.target.value }))} />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="load-amount">
                  {serviceType === 'esewa_load' ? 'Load Amount' : 'Recharge Amount'} <span className="required">*</span>
                </label>
                <input id="load-amount" className="form-input" type="number" step="1" placeholder="Amount loaded/recharged"
                  value={formData.loadAmount} onChange={(e) => setFormData(prev => ({ ...prev, loadAmount: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="svc-charge">Service Charge / Commission</label>
                <input id="svc-charge" className="form-input" type="number" step="0.01" placeholder="Fee"
                  value={formData.serviceCharge} onChange={(e) => setFormData(prev => ({ ...prev, serviceCharge: e.target.value }))} />
              </div>
            </div>

            {loadAmount > 0 && (
              <div style={{ background: 'var(--accent-50)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-4)', border: '1px solid var(--accent-200)' }}>
                <div className="closing-row"><span>Cash received from customer</span><span className="font-mono font-bold">NPR {cashReceived.toLocaleString()}</span></div>
                <div className="closing-row"><span>{serviceType === 'esewa_load' ? 'Load to eSewa' : 'Recharge amount'} (pass-through)</span><span className="font-mono">NPR {loadAmount.toLocaleString()}</span></div>
                <div className="closing-row" style={{ borderBottom: 'none' }}><span>Your income (fee only)</span><span className="font-mono text-success font-bold">NPR {fee.toLocaleString()}</span></div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="load-ref">Transaction Reference</label>
              <input id="load-ref" className="form-input" type="text" placeholder="Reference ID"
                value={formData.reference} onChange={(e) => setFormData(prev => ({ ...prev, reference: e.target.value }))} />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                {saving ? 'Saving...' : '📱 Record Service'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
