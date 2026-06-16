import { useState, useEffect } from 'react';
import { accountAPI } from '../api';
import toast from 'react-hot-toast';

function formatNPR(amount) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(amount || 0);
}

export default function LedgersPage() {
  const [balances, setBalances] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingLedger, setLoadingLedger] = useState(false);

  useEffect(() => {
    loadBalances();
  }, []);

  async function loadBalances() {
    try {
      const res = await accountAPI.getBalances();
      setBalances(res.data.balances || []);
    } catch {
      toast.error('Failed to load accounts');
    } finally {
      setLoading(false);
    }
  }

  async function viewLedger(account) {
    setSelectedAccount(account);
    setLoadingLedger(true);
    try {
      const res = await accountAPI.getLedger(account.id);
      setLedgerData(res.data);
    } catch {
      toast.error('Failed to load ledger');
    } finally {
      setLoadingLedger(false);
    }
  }

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Ledgers</h1>
          <p className="page-description">View double-entry transaction history and balances for each account</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-6)' }}>
        {/* Accounts List */}
        <div className="card">
          <div className="card-header"><h3 className="card-title">Chart of Accounts</h3></div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr><th>Code</th><th>Name</th><th className="text-right">Balance</th></tr>
                  </thead>
                  <tbody>
                    {balances.map(acc => (
                      <tr key={acc.id} onClick={() => viewLedger(acc)} style={{ cursor: 'pointer', background: selectedAccount?.id === acc.id ? 'var(--primary-50)' : undefined }}>
                        <td className="text-muted font-mono">{acc.code}</td>
                        <td className="font-bold">{acc.name}</td>
                        <td className="text-right font-mono font-bold">{formatNPR(acc.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Ledger Details */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              {selectedAccount ? `Ledger — ${selectedAccount.name}` : 'Select an account to view ledger'}
            </h3>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {!selectedAccount ? (
              <div className="empty-state">📋<h3>No account selected</h3><p>Click on an account from the left pane.</p></div>
            ) : loadingLedger ? (
              <div className="loading-spinner"><div className="spinner"></div></div>
            ) : !ledgerData ? (
              <div className="empty-state"><h3>Failed to load ledger</h3></div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr><th>Date</th><th>Description</th><th className="text-right">Debit (DR)</th><th className="text-right">Credit (CR)</th><th className="text-right">Balance</th></tr>
                  </thead>
                  <tbody>
                    {ledgerData.ledger?.map((line, i) => (
                      <tr key={i}>
                        <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>{line.date}</td>
                        <td>{line.narration || 'Journal entry'}</td>
                        <td className="text-right font-mono text-success">{parseFloat(line.debit) > 0 ? formatNPR(line.debit) : ''}</td>
                        <td className="text-right font-mono text-danger">{parseFloat(line.credit) > 0 ? formatNPR(line.credit) : ''}</td>
                        <td className="text-right font-mono font-bold">{formatNPR(line.balance)}</td>
                      </tr>
                    ))}
                    {(!ledgerData.ledger || ledgerData.ledger.length === 0) && (
                      <tr><td colSpan="5" className="text-center text-muted" style={{ padding: 'var(--space-8)' }}>No transactions recorded yet</td></tr>
                    )}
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
