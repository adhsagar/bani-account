import { useState, useEffect, useCallback, useMemo } from 'react';
import { dailyPeriodAPI } from '../api';
import toast from 'react-hot-toast';
import {
  HiOutlineCalendar, HiOutlineLockClosed, HiOutlineLockOpen,
  HiOutlineCash, HiOutlinePencil, HiOutlineCheck
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';

function formatNPR(amount) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(amount || 0);
}

function SummaryRow({ label, value, bold, color }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: 'var(--space-2) 0', borderBottom: '1px solid var(--gray-100)'
    }}>
      <span style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)' }}>{label}</span>
      <span style={{ fontFamily: 'monospace', fontWeight: bold ? 700 : 500, color: color || 'var(--text-primary)' }}>
        NPR {formatNPR(value)}
      </span>
    </div>
  );
}

// ── Denomination denominations (NPR notes + coins) ────────────────────────
const DENOMS = [1000, 500, 100, 50, 20, 10, 5, 2, 1];

function emptyDenoms() {
  const obj = {};
  DENOMS.forEach(d => { obj[d] = ''; });
  return obj;
}

function calcTotal(counts) {
  return DENOMS.reduce((sum, d) => sum + (parseInt(counts[d]) || 0) * d, 0);
}

/**
 * DenominationCounter — enter count of notes per denomination,
 * system auto-calculates total cash.
 */
function DenominationCounter({ counts, onChange, label = '💵 Cash Count by Notes' }) {
  const total = useMemo(() => calcTotal(counts), [counts]);

  function handleCount(denom, val) {
    // only positive integers
    const n = val === '' ? '' : String(parseInt(val.replace(/\D/g, '')) || 0);
    onChange({ ...counts, [denom]: n });
  }

  return (
    <div style={{
      border: '1px solid var(--gray-200)', borderRadius: 'var(--radius-xl)',
      overflow: 'hidden'
    }}>
      {/* Header */}
      <div style={{
        background: 'var(--gray-50)', padding: 'var(--space-3) var(--space-4)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        borderBottom: '1px solid var(--gray-200)'
      }}>
        <span style={{ fontWeight: 700, fontSize: 'var(--font-size-sm)', color: 'var(--text-primary)' }}>
          {label}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>Total:</span>
          <span style={{
            fontFamily: 'monospace', fontWeight: 800,
            fontSize: 'var(--font-size-lg)', color: 'var(--primary-700)'
          }}>
            NPR {formatNPR(total)}
          </span>
        </div>
      </div>

      {/* Grid: Note | ×Count = Subtotal */}
      <div style={{ padding: 'var(--space-2) 0' }}>
        {/* Column headers */}
        <div style={{
          display: 'grid', gridTemplateColumns: '80px 1fr 28px 90px',
          gap: 'var(--space-2)', padding: '0 var(--space-4) var(--space-1)',
          fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)',
          textTransform: 'uppercase', letterSpacing: '0.05em'
        }}>
          <span>Note</span>
          <span style={{ textAlign: 'center' }}>Count</span>
          <span></span>
          <span style={{ textAlign: 'right' }}>Subtotal</span>
        </div>

        {DENOMS.map(denom => {
          const count = parseInt(counts[denom]) || 0;
          const subtotal = count * denom;
          const hasValue = count > 0;

          return (
            <div key={denom} style={{
              display: 'grid',
              gridTemplateColumns: '80px 1fr 28px 90px',
              gap: 'var(--space-2)', alignItems: 'center',
              padding: 'var(--space-1) var(--space-4)',
              background: hasValue ? 'var(--primary-50)' : 'transparent',
              transition: 'background 0.15s'
            }}>
              {/* Note label */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                fontWeight: hasValue ? 700 : 500,
                color: hasValue ? 'var(--primary-700)' : 'var(--text-secondary)',
                fontSize: 'var(--font-size-sm)'
              }}>
                <span style={{
                  background: hasValue ? 'var(--primary-600)' : 'var(--gray-200)',
                  color: hasValue ? '#fff' : 'var(--text-secondary)',
                  borderRadius: 4, padding: '2px 6px',
                  fontSize: '11px', fontWeight: 700, fontFamily: 'monospace',
                  minWidth: 42, textAlign: 'center', transition: 'all 0.15s'
                }}>
                  {denom >= 1 ? `${denom}` : `${denom * 100}c`}
                </span>
              </div>

              {/* Count input */}
              <input
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="0"
                value={counts[denom]}
                onChange={e => handleCount(denom, e.target.value)}
                style={{
                  border: hasValue ? '1px solid var(--primary-300)' : '1px solid var(--gray-200)',
                  borderRadius: 'var(--radius-md)',
                  padding: '6px 10px',
                  fontSize: 'var(--font-size-sm)',
                  fontWeight: hasValue ? 700 : 400,
                  textAlign: 'center',
                  background: hasValue ? '#fff' : 'var(--gray-50)',
                  outline: 'none',
                  width: '100%',
                  transition: 'border 0.15s'
                }}
                onFocus={e => e.target.select()}
              />

              {/* × symbol */}
              <span style={{ color: 'var(--text-secondary)', textAlign: 'center', fontSize: 'var(--font-size-sm)' }}>×{denom}</span>

              {/* Subtotal */}
              <span style={{
                fontFamily: 'monospace',
                textAlign: 'right',
                fontWeight: hasValue ? 700 : 400,
                color: hasValue ? 'var(--primary-700)' : 'var(--gray-300)',
                fontSize: 'var(--font-size-sm)'
              }}>
                {hasValue ? formatNPR(subtotal) : '—'}
              </span>
            </div>
          );
        })}

        {/* Total row */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: 'var(--space-3) var(--space-4)',
          borderTop: '2px solid var(--primary-200)',
          marginTop: 'var(--space-1)',
          background: 'var(--primary-50)'
        }}>
          <span style={{ fontWeight: 700, color: 'var(--primary-800)' }}>Total Cash in Counter</span>
          <span style={{
            fontFamily: 'monospace', fontWeight: 800,
            fontSize: 'var(--font-size-xl)', color: 'var(--primary-700)'
          }}>
            NPR {formatNPR(total)}
          </span>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
export default function DailyPage() {
  const { userCan } = useAuth();
  const [period, setPeriod] = useState(null);
  const [cashFlow, setCashFlow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('status');

  // Open day
  const [openingCash, setOpeningCash] = useState('');
  const [previousClosing, setPreviousClosing] = useState(0);
  const [openingMismatchReason, setOpeningMismatchReason] = useState('');
  const [showManualOpening, setShowManualOpening] = useState(false);
  const [previousDenoms, setPreviousDenoms] = useState([]);

  // Close day — denomination counts
  const [closingFonepay, setClosingFonepay] = useState('');
  const [closingDenoms, setClosingDenoms] = useState(emptyDenoms());
  const [closingRemarks, setClosingRemarks] = useState('');
  const [closingMismatchReason, setClosingMismatchReason] = useState('');
  const [closingBankDeposit, setClosingBankDeposit] = useState('');
  const [depositDenoms, setDepositDenoms] = useState(emptyDenoms());
  const [showDepositDenoms, setShowDepositDenoms] = useState(false);

  // Inline totals edit (after close) — denomination counts
  const [editFonepay, setEditFonepay] = useState('');
  const [editDenoms, setEditDenoms] = useState(emptyDenoms());
  const [editRemarks, setEditRemarks] = useState('');
  const [editingTotals, setEditingTotals] = useState(false);

  // Reopen
  const [reopenReason, setReopenReason] = useState('');
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Computed cash totals from denomination counts
  const closingCashTotal = useMemo(() => calcTotal(closingDenoms), [closingDenoms]);
  const editCashTotal    = useMemo(() => calcTotal(editDenoms),    [editDenoms]);
  const depositCashTotal = useMemo(() => calcTotal(depositDenoms), [depositDenoms]);

  const bankDepositAmount = showDepositDenoms ? depositCashTotal : (closingBankDeposit !== '' ? parseFloat(closingBankDeposit) : 0);

  const loadToday = useCallback(async () => {
    try {
      const res = await dailyPeriodAPI.getToday();
      setPeriod(res.data.period);
      setCashFlow(res.data.cashFlow);
      if (res.data.period) {
        setEditFonepay(res.data.period.fonepay_total ?? '');
        setEditRemarks(res.data.period.remarks ?? '');
        // If previous denomination counts are stored, populate them
        // (otherwise keep empty — staff re-counts on update)
      }
      if (res.data.status === 'not_opened') {
        setTab('open');
        if (res.data.previous_closing_cash != null) {
          setOpeningCash(res.data.previous_closing_cash.toString());
          setPreviousClosing(res.data.previous_closing_cash);
          setPreviousDenoms(res.data.previous_denominations || []);
          setShowManualOpening(false);
        }
      } else {
        setTab('status');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadToday(); }, [loadToday]);

  // ── Open Day ──
  async function handleOpen(e) {
    e.preventDefault();
    if (!openingCash) { toast.error('Please enter opening cash'); return; }
    setSaving(true);
    try {
      const res = await dailyPeriodAPI.open({
        opening_cash: parseFloat(openingCash),
        opening_mismatch_reason: openingMismatchReason || undefined
      });
      setPreviousClosing(res.data.previous_closing_cash);
      toast.success('Day opened! Start recording transactions.');
      loadToday();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to open day');
    } finally {
      setSaving(false);
    }
  }

  // ── Close Day ──
  async function handleClose(e) {
    e.preventDefault();
    if (!closingFonepay && closingCashTotal === 0) {
      toast.error('Enter at least Fonepay total or count some cash notes');
      return;
    }
    setSaving(true);
    try {
      // Build denomination map for backend
      const denomMap = {};
      DENOMS.forEach(d => {
        const c = parseInt(closingDenoms[d]) || 0;
        if (c > 0) denomMap[d] = c;
      });

      const payload = {
        fonepay_total: closingFonepay !== '' ? parseFloat(closingFonepay) : undefined,
        cash_total: closingCashTotal,
        denominations: denomMap,
        remarks: closingRemarks || undefined,
        mismatch_reason: closingMismatchReason || undefined,
        bank_deposit: bankDepositAmount > 0 ? bankDepositAmount : undefined
      };
      const res = await dailyPeriodAPI.close(period.id, payload);
      setPeriod(res.data.period);
      setCashFlow(res.data.cashFlow);
      setEditFonepay(res.data.period.fonepay_total ?? '');
      setClosingBankDeposit('');
      setDepositDenoms(emptyDenoms());
      setShowDepositDenoms(false);
      setTab('status');
      toast.success('Session closed. Admin can update totals anytime after.');
    } catch (err) {
      if (err.response?.data?.difference !== undefined) {
        const diff = err.response.data.difference;
        toast.error(`Cash ${diff > 0 ? 'excess' : 'shortage'} of NPR ${Math.abs(diff).toFixed(2)}. Please provide a reason.`);
      } else {
        toast.error(err.response?.data?.error || 'Failed to close day');
      }
    } finally {
      setSaving(false);
    }
  }
  // ── Update Totals (post-close) ──
  async function handleUpdateTotals(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const denomMap = {};
      DENOMS.forEach(d => {
        const c = parseInt(editDenoms[d]) || 0;
        if (c > 0) denomMap[d] = c;
      });

      const payload = {};
      if (editFonepay !== '') payload.fonepay_total = parseFloat(editFonepay);
      if (editCashTotal > 0) {
        payload.cash_total = editCashTotal;
        payload.denominations = denomMap;
      }
      if (editRemarks)       payload.remarks = editRemarks;

      const res = await dailyPeriodAPI.updateTotals(period.id, payload);
      setPeriod(res.data.period);
      setCashFlow(res.data.cashFlow);
      setEditingTotals(false);
      setEditDenoms(emptyDenoms());
      toast.success('Totals updated!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update totals');
    } finally {
      setSaving(false);
    }
  }

  // ── Reopen ──
  async function handleReopen(e) {
    e.preventDefault();
    if (!reopenReason) { toast.error('Reopen reason is required'); return; }
    setSaving(true);
    try {
      await dailyPeriodAPI.reopen(period.id, reopenReason);
      toast.success('Day reopened — you can now record missed transactions.');
      setReopenReason('');
      setShowReopenModal(false);
      loadToday();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reopen day');
    } finally {
      setSaving(false);
    }
  }

  const expectedCash = period
    ? parseFloat(period.opening_cash) + (cashFlow?.cashIn || 0) - (cashFlow?.cashOut || 0) - (tab === 'close' ? bankDepositAmount : 0)
    : 0;

  const savedCashTotal = period?.cash_total != null ? parseFloat(period.cash_total) : null;
  const cashDiff = savedCashTotal != null ? savedCashTotal - expectedCash : null;

  const totalSales = cashFlow
    ? (cashFlow.summary?.sales?.cash || 0)
      + (cashFlow.summary?.sales?.online || 0)
      + (cashFlow.summary?.sales?.credit || 0)
    : 0;

  // Live closing difference preview
  const closingDiff = closingCashTotal - expectedCash;

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Daily Opening / Closing</h1>
          <p className="page-description">
            {new Date().toLocaleDateString('en-NP', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        {period && (
          <span className={`badge ${period.status === 'closed' ? 'badge-danger' : period.status === 'reopened' ? 'badge-warning' : 'badge-success'}`}
            style={{ fontSize: 'var(--font-size-sm)', padding: '6px 14px' }}>
            {period.status === 'closed' ? '🔒 Closed' : period.status === 'reopened' ? '🔓 Reopened' : '🟢 Open'}
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button className={`tab ${tab === 'status' ? 'active' : ''}`} onClick={() => setTab('status')}>
          Today's Summary
        </button>
        {!period && (
          <button className={`tab ${tab === 'open' ? 'active' : ''}`} onClick={() => setTab('open')}>
            Open Day
          </button>
        )}
        {period && (period.status === 'open' || period.status === 'reopened') && (
          <button className={`tab ${tab === 'close' ? 'active' : ''}`} onClick={() => setTab('close')}>
            Close Session
          </button>
        )}
      </div>

      {/* ═══════════════════════════════════════════════
           STATUS TAB
      ═══════════════════════════════════════════════ */}
      {tab === 'status' && (
        <div>
          {!period ? (
            <div className="empty-state">
              <div className="empty-state-icon">📅</div>
              <h3>Day not opened yet</h3>
              <p>Open today's session to start recording transactions.</p>
              <button className="btn btn-primary" onClick={() => setTab('open')} style={{ marginTop: 'var(--space-4)' }}>
                Open Day
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 'var(--space-5)' }}>

              {/* 4 stat cards */}
              <div className="stats-grid">
                <div className={`stat-card ${period.status === 'closed' ? 'danger' : 'success'}`}>
                  <div className="stat-card-icon">
                    {period.status === 'closed' ? <HiOutlineLockClosed /> : <HiOutlineLockOpen />}
                  </div>
                  <div className="stat-card-label">Session</div>
                  <div className="stat-card-value" style={{ fontSize: 'var(--font-size-lg)' }}>
                    {period.status === 'closed' ? 'Closed' : period.status === 'reopened' ? 'Reopened' : 'Open'}
                  </div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Opened {new Date(period.createdAt || period.created_at).toLocaleTimeString('en-NP', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>

                <div className="stat-card primary">
                  <div className="stat-card-icon"><HiOutlineCalendar /></div>
                  <div className="stat-card-label">Opening Cash</div>
                  <div className="stat-card-value">
                    <span className="currency">NPR </span>{formatNPR(period.opening_cash)}
                  </div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Opened on {period.date}
                  </div>
                </div>

                <div className="stat-card success">
                  <div className="stat-card-label">📱 Fonepay Total</div>
                  <div className="stat-card-value">
                    <span className="currency">NPR </span>{formatNPR(period.fonepay_total)}
                  </div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>Manual entry from merchant app</div>
                </div>

                <div className="stat-card warning">
                  <div className="stat-card-icon"><HiOutlineCash /></div>
                  <div className="stat-card-label">💵 Cash in Counter</div>
                  <div className="stat-card-value">
                    <span className="currency">NPR </span>{formatNPR(period.cash_total)}
                  </div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>Counted by notes</div>
                </div>
              </div>

              {/* After-hours update panel */}
              {period.status === 'closed' && (
                <div style={{
                  background: 'linear-gradient(135deg, var(--primary-50), var(--gray-50))',
                  border: '1px solid var(--primary-200)',
                  borderRadius: 'var(--radius-xl)', padding: 'var(--space-5)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--primary-800)', marginBottom: 4 }}>🌙 After-Hours Update</div>
                      <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', maxWidth: 440 }}>
                        Session is closed. Update Fonepay total or recount cash notes if any late sales came in.
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-2)', flexShrink: 0 }}>
                      {!editingTotals && (
                        <button className="btn btn-primary btn-sm" onClick={() => setEditingTotals(true)}
                          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                          <HiOutlinePencil /> Update Totals
                        </button>
                      )}
                      {userCan('daily_reopen') && (
                        <button className="btn btn-ghost btn-sm" onClick={() => setShowReopenModal(true)}
                          style={{ color: 'var(--danger-600)' }}>
                          🔓 Reopen (missed txn)
                        </button>
                      )}
                    </div>
                  </div>

                  {editingTotals && (
                    <form onSubmit={handleUpdateTotals} style={{ marginTop: 'var(--space-5)', display: 'grid', gap: 'var(--space-4)' }}>
                      {/* Fonepay */}
                      <div>
                        <label className="form-label" htmlFor="edit-fonepay">📱 Fonepay Total (NPR)</label>
                        <input
                          id="edit-fonepay"
                          className="form-input" type="number" step="0.01" min="0" placeholder="0.00"
                          value={editFonepay}
                          onChange={e => setEditFonepay(e.target.value)}
                          style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, width: '100%' }}
                        />
                        <div className="form-hint">Final total from Fonepay merchant app</div>
                      </div>

                      {/* Cash denomination counter */}
                      <DenominationCounter
                        counts={editDenoms}
                        onChange={setEditDenoms}
                        label="💵 Recount Cash by Notes (optional)"
                      />
                      {editCashTotal > 0 && (
                        <div style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-xs)' }}>
                          This will replace the previously saved cash total of NPR {formatNPR(period.cash_total)}.
                        </div>
                      )}

                      <div className="form-group">
                        <label className="form-label">Notes</label>
                        <input className="form-input" placeholder="e.g. Late Fonepay from Ramesh after closing"
                          value={editRemarks} onChange={e => setEditRemarks(e.target.value)} />
                      </div>

                      <div className="form-actions">
                        <button type="button" className="btn btn-secondary"
                          onClick={() => { setEditingTotals(false); setEditDenoms(emptyDenoms()); }}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}
                          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                          <HiOutlineCheck /> {saving ? 'Saving...' : 'Save Updated Totals'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Sales & Reconciliation */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-5)' }}>
                <div className="card">
                  <div className="card-header"><h3 className="card-title">📊 Today's Sales</h3></div>
                  <div className="card-body">
                    <SummaryRow label="Cash Sales" value={cashFlow?.summary?.sales?.cash} />
                    <SummaryRow label="Online / Fonepay" value={cashFlow?.summary?.sales?.online} />
                    <SummaryRow label="Credit (Udhari)" value={cashFlow?.summary?.sales?.credit} />
                    <SummaryRow label="Total Sales" value={totalSales} bold color="var(--success-600)" />
                  </div>
                </div>
                <div className="card">
                  <div className="card-header"><h3 className="card-title">🧾 Cash Reconciliation</h3></div>
                  <div className="card-body">
                    <SummaryRow label="Opening Cash" value={period.opening_cash} />
                    <SummaryRow label="+ Cash In (txns)" value={cashFlow?.cashIn} />
                    <SummaryRow label="− Cash Out (txns)" value={cashFlow?.cashOut} />
                    <SummaryRow label="Expected Cash" value={expectedCash} />
                    <SummaryRow label="Counted Cash" value={period.cash_total} />
                    {cashDiff !== null && (
                      <div style={{
                        display: 'flex', justifyContent: 'space-between',
                        padding: 'var(--space-3) var(--space-2)',
                        background: Math.abs(cashDiff) > 0.01 ? (cashDiff > 0 ? 'var(--success-50)' : 'var(--danger-50)') : 'var(--gray-50)',
                        borderRadius: 'var(--radius-md)', marginTop: 'var(--space-2)'
                      }}>
                        <span style={{ fontWeight: 600 }}>Difference</span>
                        <span style={{
                          fontFamily: 'monospace', fontWeight: 700,
                          color: cashDiff > 0.01 ? 'var(--success-600)' : cashDiff < -0.01 ? 'var(--danger-600)' : 'var(--success-600)'
                        }}>
                          {cashDiff > 0 ? '+' : ''}{formatNPR(cashDiff)}
                          {cashDiff > 0.01 ? ' ↑ Excess' : cashDiff < -0.01 ? ' ↓ Shortage' : ' ✓ Matched'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Cash flow detail */}
              {cashFlow && (
                <div className="closing-summary">
                  <div className="closing-summary-box">
                    <h4>Cash In (recorded transactions)</h4>
                    <div className="closing-row"><span>Cash Sales</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashIn?.sales)}</span></div>
                    <div className="closing-row"><span>Customer Payments</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashIn?.customerPayments)}</span></div>
                    <div className="closing-row"><span>Service Collections</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashIn?.serviceCollections)}</span></div>
                    <div className="closing-row"><span>Capital Added</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashIn?.capitalAdded)}</span></div>
                    <div className="closing-row">
                      <span>Total Cash In</span>
                      <span className="font-mono font-bold" style={{ color: 'var(--success-600)' }}>{formatNPR(cashFlow.cashIn)}</span>
                    </div>
                  </div>
                  <div className="closing-summary-box">
                    <h4>Cash Out (recorded transactions)</h4>
                    <div className="closing-row"><span>Expenses</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashOut?.expenses)}</span></div>
                    <div className="closing-row"><span>Supplier Payments</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashOut?.supplierPayments)}</span></div>
                    <div className="closing-row"><span>Cash Exchange</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashOut?.cashExchange)}</span></div>
                    <div className="closing-row"><span>Deposits</span><span className="font-mono">{formatNPR(cashFlow.summary?.cashOut?.deposits)}</span></div>
                    <div className="closing-row">
                      <span>Total Cash Out</span>
                      <span className="font-mono font-bold" style={{ color: 'var(--danger-600)' }}>{formatNPR(cashFlow.cashOut)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════
           OPEN DAY TAB
      ═══════════════════════════════════════════════ */}
      {tab === 'open' && (
        <div className="card" style={{ maxWidth: 480 }}>
          <div className="card-header"><h3 className="card-title">🌅 Open Today's Session</h3></div>
          <div className="card-body">
            {previousClosing > 0 && !showManualOpening ? (
              <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
                <div style={{
                  background: 'var(--primary-50)',
                  border: '1px solid var(--primary-200)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 'var(--space-4)',
                  fontSize: 'var(--font-size-sm)',
                  color: 'var(--primary-800)',
                  lineHeight: 1.5
                }}>
                  <strong>No bank deposit made?</strong><br />
                  Since you haven't deposited the cash to the bank yet, today's opening amount is the same as the last closing amount.
                </div>

                <div style={{ textAlign: 'center', padding: 'var(--space-4) 0' }}>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                    Opening Cash Amount
                  </div>
                  <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--primary-700)', fontFamily: 'monospace' }}>
                    NPR {formatNPR(previousClosing)}
                  </div>
                </div>

                {previousDenoms && previousDenoms.length > 0 && (
                  <div style={{
                    border: '1px dashed var(--gray-300)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-3)',
                    background: 'var(--gray-50)'
                  }}>
                    <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 'var(--space-2)' }}>
                      💵 Last closing note count:
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 'var(--space-2)' }}>
                      {previousDenoms.map((d) => (
                        <div key={d.denomination} style={{ fontSize: 'var(--font-size-xs)', display: 'flex', justifyContent: 'space-between', padding: '4px 6px', background: '#fff', borderRadius: 4, border: '1px solid var(--gray-100)' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Rs {d.denomination}:</span>
                          <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>{d.count} pcs</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
                  <button
                    onClick={async (e) => {
                      e.preventDefault();
                      setSaving(true);
                      try {
                        const res = await dailyPeriodAPI.open({
                          opening_cash: previousClosing,
                          opening_mismatch_reason: undefined
                        });
                        setPreviousClosing(res.data.previous_closing_cash);
                        toast.success('Day opened! Start recording transactions.');
                        loadToday();
                      } catch (err) {
                        toast.error(err.response?.data?.error || 'Failed to open day');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="btn btn-success btn-lg"
                    disabled={saving}
                    style={{ padding: 'var(--space-3) var(--space-4)' }}
                  >
                    {saving ? 'Opening...' : '🌅 Confirm & Open Session'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setOpeningCash(previousClosing.toString());
                      setShowManualOpening(true);
                    }}
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    ✏️ Enter a different opening amount
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleOpen}>
                <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)', marginBottom: 'var(--space-4)' }}>
                  Enter the opening cash balance in the counter to begin the daily session.
                </p>
                <div className="form-group">
                  <label className="form-label" htmlFor="opening-cash">
                    Opening Cash (NPR) <span className="required">*</span>
                  </label>
                  <input
                    id="opening-cash" className="form-input" type="number" step="0.01"
                    placeholder="e.g. 5000" value={openingCash}
                    onChange={e => setOpeningCash(e.target.value)} autoFocus
                    style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700 }}
                  />
                  {previousClosing > 0 && (
                    <div className="form-hint">Previous closing cash: NPR {formatNPR(previousClosing)}</div>
                  )}
                </div>
                {previousClosing > 0 && openingCash && Math.abs(parseFloat(openingCash) - previousClosing) > 0.01 && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="opening-mismatch">
                      Why is it different from previous closing? <span className="required">*</span>
                    </label>
                    <textarea id="opening-mismatch" className="form-input" rows={3}
                      placeholder="e.g. Owner took NPR 2000 home last night"
                      value={openingMismatchReason} onChange={e => setOpeningMismatchReason(e.target.value)} />
                  </div>
                )}
                <div className="form-actions" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', width: '100%' }}>
                  <button type="submit" className="btn btn-success btn-lg" disabled={saving}>
                    {saving ? 'Opening...' : '🌅 Open Day'}
                  </button>
                  {previousClosing > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowManualOpening(false)}
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Use previous closing cash (NPR {formatNPR(previousClosing)})
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════
           CLOSE SESSION TAB
      ═══════════════════════════════════════════════ */}
      {tab === 'close' && (
        <div style={{ display: 'grid', gap: 'var(--space-5)', maxWidth: 700 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title">🌙 Close Session</h3></div>
            <div className="card-body">
              {/* Guidance */}
              <div style={{
                background: 'var(--primary-50)', border: '1px solid var(--primary-200)',
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                marginBottom: 'var(--space-5)', fontSize: 'var(--font-size-sm)',
                color: 'var(--primary-800)', lineHeight: 1.6
              }}>
                <strong>Staff closing at end of shift?</strong><br />
                Enter the Fonepay total from your merchant app, then count notes by denomination below.
                The system calculates the cash total automatically.
              </div>

              <form onSubmit={handleClose} style={{ display: 'grid', gap: 'var(--space-5)' }}>

                {/* Live Closing Summary */}
                <div style={{
                  background: 'linear-gradient(135deg, var(--gray-50), #fff)',
                  border: '1px solid var(--gray-200)',
                  borderRadius: 'var(--radius-xl)',
                  padding: 'var(--space-4)',
                  display: 'grid',
                  gap: 'var(--space-4)'
                }}>
                  <h4 style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, margin: 0, color: 'var(--text-primary)' }}>
                    📊 Live Closing Summary
                  </h4>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                    {/* Fonepay box */}
                    <div style={{ background: '#fff', padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-100)' }}>
                      <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-2)' }}>📱 Fonepay Match</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', marginBottom: 4 }}>
                        <span>System Sales:</span>
                        <span className="font-mono">NPR {formatNPR(cashFlow?.summary?.sales?.online)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', marginBottom: 4 }}>
                        <span>Actual Synced:</span>
                        <span className="font-mono">NPR {formatNPR(parseFloat(closingFonepay) || 0)}</span>
                      </div>
                      {closingFonepay !== '' && (
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          fontSize: 'var(--font-size-xs)', 
                          paddingTop: 4, 
                          borderTop: '1px solid var(--gray-100)',
                          fontWeight: 600,
                          color: (parseFloat(closingFonepay) || 0) - (cashFlow?.summary?.sales?.online || 0) >= 0 ? 'var(--success-600)' : 'var(--danger-600)'
                        }}>
                          <span>Diff:</span>
                          <span className="font-mono">
                            {((parseFloat(closingFonepay) || 0) - (cashFlow?.summary?.sales?.online || 0)) >= 0 ? '+' : ''}
                            {formatNPR((parseFloat(closingFonepay) || 0) - (cashFlow?.summary?.sales?.online || 0))}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Cash box */}
                    <div style={{ background: '#fff', padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-100)' }}>
                      <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-2)' }}>💵 Cash Match</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', marginBottom: 4 }}>
                        <span>Expected Cash:</span>
                        <span className="font-mono">NPR {formatNPR(expectedCash)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', marginBottom: 4 }}>
                        <span>Actual Counted:</span>
                        <span className="font-mono font-bold">NPR {formatNPR(closingCashTotal)}</span>
                      </div>
                      {closingCashTotal > 0 && (
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          fontSize: 'var(--font-size-xs)', 
                          paddingTop: 4, 
                          borderTop: '1px solid var(--gray-100)',
                          fontWeight: 600,
                          color: closingDiff >= -0.01 ? 'var(--success-600)' : 'var(--danger-600)'
                        }}>
                          <span>Diff:</span>
                          <span className="font-mono">
                            {closingDiff > 0.01 ? '+' : ''}{formatNPR(closingDiff)}
                            {closingDiff > 0.01 ? ' (Excess)' : closingDiff < -0.01 ? ' (Short)' : ' (Matched)'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Overall Sales */}
                  <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    background: 'var(--primary-50)', 
                    padding: 'var(--space-2) var(--space-3)', 
                    borderRadius: 'var(--radius-md)', 
                    fontSize: 'var(--font-size-sm)' 
                  }}>
                    <span style={{ fontWeight: 600, color: 'var(--primary-800)' }}>📈 Total Sales (System)</span>
                    <span className="font-mono" style={{ fontWeight: 700, color: 'var(--primary-700)' }}>
                      NPR {formatNPR(totalSales)}
                    </span>
                  </div>
                </div>

                {/* Fonepay */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                  <div>
                    <label className="form-label" htmlFor="closing-fonepay">
                      📱 Fonepay Total (NPR)
                    </label>
                    <input
                      id="closing-fonepay" className="form-input"
                      type="number" step="0.01" min="0" placeholder="0.00"
                      value={closingFonepay}
                      onChange={e => setClosingFonepay(e.target.value)}
                      style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, padding: 'var(--space-4)', width: '100%' }}
                    />
                    <div className="form-hint">Enter Fonepay merchant app total</div>
                  </div>

                  <div>
                    <label className="form-label" htmlFor="closing-bank-deposit">
                      🏦 Deposited to Bank (NPR)
                    </label>
                    {showDepositDenoms ? (
                      <input
                        id="closing-bank-deposit" className="form-input"
                        type="text"
                        value={`NPR ${formatNPR(depositCashTotal)}`}
                        disabled
                        style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, padding: 'var(--space-4)', width: '100%', background: 'var(--gray-50)' }}
                      />
                    ) : (
                      <input
                        id="closing-bank-deposit" className="form-input"
                        type="number" step="0.01" min="0" placeholder="0.00"
                        value={closingBankDeposit}
                        onChange={e => setClosingBankDeposit(e.target.value)}
                        style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, padding: 'var(--space-4)', width: '100%' }}
                      />
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                      <span className="form-hint">
                        {showDepositDenoms ? 'Total calculated from notes count' : 'Optional: Enter cash deposited to bank at closing'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowDepositDenoms(!showDepositDenoms)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary-600)',
                          fontSize: 'var(--font-size-xs)',
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        {showDepositDenoms ? '✏️ Enter Amount Manually' : '💵 Count Deposit by Notes'}
                      </button>
                    </div>
                  </div>
                </div>

                {showDepositDenoms && (
                  <div style={{
                    border: '1px solid var(--gray-200)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-3)',
                    background: 'var(--gray-50)',
                    marginTop: 'var(--space-2)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
                      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        🏦 Count Deposit Notes
                      </span>
                      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--primary-700)', fontFamily: 'monospace' }}>
                        Deposit: NPR {formatNPR(depositCashTotal)}
                      </span>
                    </div>
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                      gap: 'var(--space-2)'
                    }}>
                      {DENOMS.map(denom => {
                        const count = depositDenoms[denom] || '';
                        const hasVal = parseInt(count) > 0;
                        return (
                          <div key={denom} style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            background: '#fff',
                            border: hasVal ? '1px solid var(--primary-300)' : '1px solid var(--gray-200)',
                            borderRadius: 'var(--radius-md)',
                            padding: '4px var(--space-2)'
                          }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: hasVal ? 'var(--primary-700)' : 'var(--text-secondary)', width: '48px', whiteSpace: 'nowrap' }}>
                              Rs {denom}
                            </span>
                            <input
                              type="number"
                              min="0"
                              placeholder="0"
                              value={count}
                              onChange={e => {
                                const val = e.target.value === '' ? '' : String(parseInt(e.target.value) || 0);
                                setDepositDenoms(prev => ({ ...prev, [denom]: val }));
                              }}
                              style={{
                                border: 'none',
                                borderLeft: '1px solid var(--gray-200)',
                                padding: '2px 0 2px 6px',
                                fontSize: 'var(--font-size-sm)',
                                width: '100%',
                                textAlign: 'center',
                                outline: 'none',
                                fontWeight: hasVal ? 700 : 400
                              }}
                              onFocus={e => e.target.select()}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Denomination counter */}
                <DenominationCounter counts={closingDenoms} onChange={setClosingDenoms} />

                {/* Mismatch reason */}
                {closingCashTotal > 0 && Math.abs(closingDiff) > 0.01 && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="closing-mismatch">
                      Reason for {closingDiff > 0 ? 'Excess' : 'Shortage'} <span className="required">*</span>
                    </label>
                    <textarea id="closing-mismatch" className="form-input" rows={3}
                      placeholder="Explain the cash difference..."
                      value={closingMismatchReason} onChange={e => setClosingMismatchReason(e.target.value)} />
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Handover Notes (optional)</label>
                  <input className="form-input" placeholder="Any notes for admin..."
                    value={closingRemarks} onChange={e => setClosingRemarks(e.target.value)} />
                </div>

                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setTab('status')}>Cancel</button>
                  <button type="submit" className="btn btn-danger btn-lg" disabled={saving}>
                    {saving ? 'Closing...' : '🌙 Close Session'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════
           REOPEN MODAL
      ═══════════════════════════════════════════════ */}
      {showReopenModal && (
        <div className="modal-overlay" onClick={() => setShowReopenModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Reopen Daily Session</h3>
              <button className="modal-close" onClick={() => setShowReopenModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{
                background: 'var(--warning-50)', border: '1px solid var(--warning-300)',
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                marginBottom: 'var(--space-4)', fontSize: 'var(--font-size-sm)', color: 'var(--warning-800)'
              }}>
                <strong>⚠ Use this only to record a missed transaction.</strong><br />
                For Fonepay or cash changes after closing, just use <strong>"Update Totals"</strong> instead.
              </div>
              <form onSubmit={handleReopen}>
                <div className="form-group">
                  <label className="form-label" htmlFor="reopen-reason">
                    What transaction was missed? <span className="required">*</span>
                  </label>
                  <textarea id="reopen-reason" className="form-input" rows={4} required
                    placeholder="e.g. Forgot to record credit sale for Ramesh (NPR 1200)"
                    value={reopenReason} onChange={e => setReopenReason(e.target.value)} />
                </div>
                <div className="modal-footer" style={{ padding: 0, border: 'none', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowReopenModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-danger" disabled={saving}>
                    {saving ? 'Reopening...' : 'Reopen to Record Missed Txn'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
