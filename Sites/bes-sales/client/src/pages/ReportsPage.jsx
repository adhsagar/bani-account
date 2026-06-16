import { useState, useEffect } from 'react';
import { reportAPI } from '../api';
import toast from 'react-hot-toast';
import PrivacyToggle, { HiddenValue, useFinancialVisibility } from '../components/PrivacyToggle';

function formatNPR(amount) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(amount || 0);
}

export default function ReportsPage() {
  useFinancialVisibility();
  const [reportType, setReportType] = useState('daily'); // daily | range
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (reportType === 'daily') {
      loadDailyReport();
    }
  }, [date, reportType]);

  async function loadDailyReport() {
    setLoading(true);
    try {
      const res = await reportAPI.getDaily(date);
      setData(res.data);
    } catch {
      toast.error('Failed to load daily report');
    } finally {
      setLoading(false);
    }
  }

  async function handleRangeSubmit(e) {
    e.preventDefault();
    if (!startDate || !endDate) {
      toast.error('Please select both start and end dates');
      return;
    }
    setLoading(true);
    try {
      const res = await reportAPI.getRange(startDate, endDate);
      setData(res.data);
    } catch {
      toast.error('Failed to load range report');
    } finally {
      setLoading(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  const transactionTypeLabels = {
    cash_shop_sale: 'Cash Sales',
    online_shop_sale: 'Online Sales',
    credit_shop_sale: 'Credit Sales',
    customer_payment: 'Customer Payments',
    cash_exchange_no_charge: 'Cash Swaps (No Charge)',
    cash_exchange_with_charge: 'Cash Swaps (With Charge)',
    esewa_load: 'eSewa Load',
    mobile_recharge: 'Mobile Recharge',
    cash_deposit: 'Cash Deposit to Bank/Sahakari',
    fonepay_settlement: 'Fonepay Settlement',
    purchase_bill: 'Purchase Bills',
    supplier_payment: 'Supplier Payments',
    expense: 'Expenses',
    owner_capital_added: 'Capital Injections',
    owner_withdrawal: 'Owner Withdrawals'
  };

  return (
    <div className="animate-slide-up print-container">
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-description">View daily logs and filter performance reports</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <PrivacyToggle />
          <button className="btn btn-secondary" onClick={handlePrint}>Print / Save PDF</button>
        </div>
      </div>

      {/* Filter Options */}
      <div className="card no-print" style={{ marginBottom: 'var(--space-6)' }}>
        <div className="card-body">
          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Report View</label>
              <select className="form-select" value={reportType} onChange={(e) => { setReportType(e.target.value); setData(null); }}>
                <option value="daily">Daily Log Summary</option>
                <option value="range">Custom Date Range</option>
              </select>
            </div>

            {reportType === 'daily' ? (
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Select Date</label>
                <input className="form-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            ) : (
              <form onSubmit={handleRangeSubmit} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-end' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Start Date</label>
                  <input className="form-input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">End Date</label>
                  <input className="form-input" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </div>
                <button type="submit" className="btn btn-primary">Generate</button>
              </form>
            )}
          </div>
        </div>
      </div>

      {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : !data ? (
        <div className="empty-state">📋<h3>No report generated</h3><p>Choose filters above to view financial breakdown.</p></div>
      ) : reportType === 'daily' ? (
        /* Daily Report UI */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Daily Closing Status ({data.date})</h3>
            </div>
            <div className="card-body">
              <div className="stats-grid" style={{ marginBottom: 'var(--space-4)' }}>
                <div className="stat-card primary">
                  <div className="stat-card-label">Opening Cash</div>
                  <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(data.period?.opening_cash)} /></div>
                </div>
                <div className="stat-card success">
                  <div className="stat-card-label">Closing Actual Cash</div>
                  <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(data.period?.actual_cash)} /></div>
                </div>
                <div className="stat-card warning">
                  <div className="stat-card-label">Mismatch Difference</div>
                  <div className="stat-card-value" style={{ color: parseFloat(data.period?.difference) !== 0 ? 'var(--warning-600)' : undefined }}>
                    NPR <HiddenValue type="system" value={formatNPR(data.period?.difference)} />
                  </div>
                </div>
              </div>
              {data.period?.mismatch_reason && (
                <div style={{ background: 'var(--warning-50)', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)', border: '1px solid var(--warning-200)' }}>
                  <strong>Mismatch Reason:</strong> {data.period.mismatch_reason}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>
            {/* Cash Flow Summary */}
            <div className="card">
              <div className="card-header"><h3 className="card-title">Cash Movement Summary</h3></div>
              <div className="card-body" style={{ padding: 0 }}>
                <div className="table-container" style={{ border: 'none' }}>
                  <table>
                    <tbody>
                      <tr style={{ fontWeight: 700, background: 'var(--success-50)' }}><td>Total Cash Inflow</td><td className="text-right font-mono text-success">NPR <HiddenValue type="system" value={formatNPR(data.cashIn)} /></td></tr>
                      <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Cash Sales</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.cashIn?.sales)} /></td></tr>
                      <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Customer Payments (Cash)</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.cashIn?.customerPayments)} /></td></tr>
                      <tr><td style={{ paddingLeft: 'var(--space-6)' }}>eSewa / Mobile Recharge Collection</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.cashIn?.serviceCollections)} /></td></tr>
                      <tr style={{ fontWeight: 700, background: 'var(--danger-50)' }}><td>Total Cash Outflow</td><td className="text-right font-mono text-danger">NPR <HiddenValue type="system" value={formatNPR(data.cashOut)} /></td></tr>
                      <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Cash Expenses</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.cashOut?.expenses)} /></td></tr>
                      <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Supplier Payments (Cash)</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.cashOut?.supplierPayments)} /></td></tr>
                      <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Cash Swaps Given</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.cashOut?.cashExchange)} /></td></tr>
                      <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Bank / Sahakari Deposits</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.cashOut?.deposits)} /></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Income & Commissions */}
            <div className="card">
              <div className="card-header"><h3 className="card-title">Real Income Breakdown</h3></div>
              <div className="card-body" style={{ padding: 0 }}>
                <div className="table-container" style={{ border: 'none' }}>
                  <table>
                    <tbody>
                      <tr><td>Shop Sales (Cash + Online + Credit)</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.income?.shopSales)} /></td></tr>
                      <tr><td>eSewa Load Commission</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.income?.esewaFee)} /></td></tr>
                      <tr><td>Mobile Recharge Commission</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.income?.rechargeFee)} /></td></tr>
                      <tr><td>Cash Exchange Charges</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(data.summary?.income?.exchangeFee)} /></td></tr>
                      <tr style={{ fontWeight: 700, background: 'var(--primary-50)' }}><td>Total Net Earned Income</td><td className="text-right font-mono" style={{ color: 'var(--primary-600)' }}>NPR <HiddenValue type="system" value={formatNPR(data.summary?.income?.total)} /></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Transactions Log */}
          <div className="card">
            <div className="card-header"><h3 className="card-title">Transactions Activity Trail</h3></div>
            <div className="card-body" style={{ padding: 0 }}>
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr><th>Time</th><th>Type</th><th>Ref / Customer / Supplier</th><th className="text-right">Primary Amount</th></tr>
                  </thead>
                  <tbody>
                    {data.transactions?.map(t => (
                      <tr key={t.id}>
                        <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                          {new Date(t.created_at || t.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="font-bold">{transactionTypeLabels[t.type] || t.type}</td>
                        <td>{t.customer?.name || t.supplier?.name || t.reference || '—'}</td>
                        <td className="text-right font-mono font-bold"><HiddenValue type="system" value={formatNPR(t.amount)} /></td>
                      </tr>
                    ))}
                    {data.transactions?.length === 0 && (
                      <tr><td colSpan="4" className="text-center text-muted" style={{ padding: 'var(--space-8)' }}>No transactions recorded for this day</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Custom Date Range Report UI */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="stats-grid">
            <div className="stat-card primary">
              <div className="stat-card-label">Total Shop Sales</div>
              <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(data.totals?.sales)} /></div>
            </div>
            <div className="stat-card success">
              <div className="stat-card-label">Total Real Income (Sales + Fees)</div>
              <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(data.totals?.real_income)} /></div>
            </div>
            <div className="stat-card danger">
              <div className="stat-card-label">Total Shop Expenses</div>
              <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(data.totals?.expenses)} /></div>
            </div>
            <div className="stat-card warning">
              <div className="stat-card-label">Supplier Purchases</div>
              <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(data.totals?.purchases)} /></div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title">Aggregated Activity Logs</h3></div>
            <div className="card-body" style={{ padding: 0 }}>
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr><th>Transaction Type</th><th className="text-right">Transaction Count</th><th className="text-right">Aggregated Amount</th></tr>
                  </thead>
                  <tbody>
                    {Object.entries(data.summary || {}).map(([type, stats]) => (
                      <tr key={type}>
                        <td className="font-bold">{transactionTypeLabels[type] || type}</td>
                        <td className="text-right font-mono">{stats.count}</td>
                        <td className="text-right font-mono font-bold">NPR <HiddenValue type="system" value={formatNPR(stats.total)} /></td>
                      </tr>
                    ))}
                    {Object.keys(data.summary || {}).length === 0 && (
                      <tr><td colSpan="3" className="text-center text-muted" style={{ padding: 'var(--space-8)' }}>No activity recorded in this range</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
