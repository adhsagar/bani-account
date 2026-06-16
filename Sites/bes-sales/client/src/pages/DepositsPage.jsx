import { useState, useEffect } from 'react';
import { accountAPI, transactionAPI } from '../api';
import toast from 'react-hot-toast';

export default function DepositsPage() {
  const [accounts, setAccounts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [transferType, setTransferType] = useState('cash_deposit');
  const [formData, setFormData] = useState({
    amount: '',
    fromAccount: 'Counter Cash',
    toAccount: 'Bank Account',
    remarks: ''
  });

  useEffect(() => {
    loadAccounts();
  }, []);

  async function loadAccounts() {
    try {
      const res = await accountAPI.list();
      setAccounts(res.data.accounts || []);
    } catch (err) { console.error(err); }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const amount = parseFloat(formData.amount);
    if (!amount || amount <= 0) { toast.error('Enter valid amount'); return; }

    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await transactionAPI.create({
        type: transferType,
        date: today,
        amount,
        fromAccount: transferType === 'cash_deposit' ? formData.fromAccount : 'Fonepay Settlement',
        toAccount: formData.toAccount,
        remarks: formData.remarks || undefined
      });

      toast.success('Transfer recorded successfully!');
      setFormData(prev => ({ ...prev, amount: '', remarks: '' }));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record transfer');
    } finally {
      setSaving(false);
    }
  }

  // Filter destination accounts based on transfer type
  const destinationAccounts = accounts.filter(a => 
    a.type === 'asset' && 
    a.name !== 'Counter Cash' && 
    a.name !== 'Fonepay Settlement' && 
    a.name !== 'Customer Receivable' && 
    a.name !== 'Purchase/Stock'
  );

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Deposits & Transfers</h1>
          <p className="page-description">Transfer money between shop accounts (e.g., cash deposit to bank)</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: '600px' }}>
        <div className="card-header"><h3 className="card-title">New Transfer</h3></div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Transfer Type</label>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button type="button" className={`btn ${transferType === 'cash_deposit' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => { setTransferType('cash_deposit'); setFormData(p => ({ ...p, fromAccount: 'Counter Cash' })); }}>Cash Deposit</button>
                <button type="button" className={`btn ${transferType === 'fonepay_settlement' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => { setTransferType('fonepay_settlement'); setFormData(p => ({ ...p, fromAccount: 'Fonepay Settlement', toAccount: 'Bank Account' })); }}>Fonepay Settlement</button>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">From Account</label>
                <input className="form-input" value={transferType === 'cash_deposit' ? 'Counter Cash' : 'Fonepay Settlement'} disabled />
              </div>

              <div className="form-group">
                <label className="form-label">To Account <span className="required">*</span></label>
                {transferType === 'cash_deposit' ? (
                  <select className="form-select" value={formData.toAccount} onChange={(e) => setFormData(p => ({ ...p, toAccount: e.target.value }))}>
                    {destinationAccounts.map(a => <option key={a.id} value={a.name}>{a.name}</option>)}
                  </select>
                ) : (
                  <input className="form-input" value="Bank Account" disabled />
                )}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Amount (NPR) <span className="required">*</span></label>
              <input className="form-input" type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData(p => ({ ...p, amount: e.target.value }))} autoFocus />
            </div>

            <div className="form-group">
              <label className="form-label">Remarks</label>
              <input className="form-input" placeholder="Optional reference" value={formData.remarks} onChange={(e) => setFormData(p => ({ ...p, remarks: e.target.value }))} />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>{saving ? 'Saving...' : '🔄 Record Transfer'}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
