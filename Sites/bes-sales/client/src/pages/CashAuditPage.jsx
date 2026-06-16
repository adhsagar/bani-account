import { useState, useEffect } from 'react';
import { dailyPeriodAPI } from '../api';
import toast from 'react-hot-toast';
import { HiOutlineCalendar, HiOutlineFilter } from 'react-icons/hi';

function formatNPR(amount) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(amount || 0);
}

const DENOMS = [1000, 500, 100, 50, 20, 10, 5, 2, 1];

export default function CashAuditPage() {
  const [closings, setClosings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, updated, mismatches
  const [expandedRow, setExpandedRow] = useState(null);

  // Edit states
  const [editingId, setEditingId] = useState(null);
  const [editFonepay, setEditFonepay] = useState('');
  const [editDenoms, setEditDenoms] = useState({});
  const [editRemarks, setEditRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadClosings();
  }, []);

  function startEdit(closing) {
    setEditingId(closing.id);
    setEditFonepay(closing.fonepay_total?.toString() || '0');
    setEditRemarks(closing.remarks || '');
    
    const denomsObj = {};
    const existing = typeof closing.denominations === 'string'
      ? JSON.parse(closing.denominations)
      : (closing.denominations || {});
    DENOMS.forEach(d => {
      denomsObj[d] = existing[d]?.toString() || '';
    });
    setEditDenoms(denomsObj);
  }

  async function handleUpdate(id) {
    setSaving(true);
    try {
      const denomMap = {};
      let totalCash = 0;
      DENOMS.forEach(d => {
        const count = parseInt(editDenoms[d]) || 0;
        if (count > 0) {
          denomMap[d] = count;
          totalCash += count * d;
        }
      });

      const payload = {
        fonepay_total: parseFloat(editFonepay) || 0,
        cash_total: totalCash,
        denominations: denomMap,
        remarks: editRemarks
      };

      await dailyPeriodAPI.updateTotals(id, payload);
      toast.success('Totals & denominations updated successfully!');
      setEditingId(null);
      loadClosings();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update totals');
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  async function loadClosings() {
    setLoading(true);
    try {
      const res = await dailyPeriodAPI.getAuditLog({ startDate, endDate });
      setClosings(res.data.closings || []);
    } catch (err) {
      toast.error('Failed to load audit log');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function handleFilter() {
    loadClosings();
  }

  const filteredClosings = closings.filter(c => {
    if (filterStatus === 'updated') return c.was_updated;
    if (filterStatus === 'mismatches') return Math.abs(c.difference || 0) > 0;
    return true;
  });

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cash Verification Audit</h1>
          <p className="page-description">View denomination records and cash verification history</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
        <div className="card-body">
          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">
                <HiOutlineCalendar style={{ marginRight: 4 }} />
                Start Date
              </label>
              <input
                className="form-input"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">End Date</label>
              <input
                className="form-input"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">
                <HiOutlineFilter style={{ marginRight: 4 }} />
                Status
              </label>
              <select
                className="form-select"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="all">All Records</option>
                <option value="updated">Updated Only</option>
                <option value="mismatches">Mismatches Only</option>
              </select>
            </div>

            <button className="btn btn-primary" onClick={handleFilter} style={{ marginBottom: 0 }}>
              Apply Filter
            </button>
          </div>
        </div>
      </div>

      {/* Audit Table */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-spinner"><div className="spinner"></div></div>
          ) : (
            <div className="table-container" style={{ border: 'none' }}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="text-right">Opening Cash</th>
                    <th className="text-right">Expected Total</th>
                    <th className="text-right">Actual Counted</th>
                    <th className="text-right">Difference</th>
                    <th>Status</th>
                    <th>Updated By</th>
                    <th>Updated At</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClosings.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="text-center text-muted" style={{ padding: 'var(--space-8)' }}>
                        No records found
                      </td>
                    </tr>
                  ) : (
                    filteredClosings.map((closing) => {
                      const isExpanded = expandedRow === closing.id;
                      const diff = closing.difference || 0;
                      const isDiffZero = Math.abs(diff) < 0.01;

                      return (
                        <tbody key={closing.id}>
                          <tr style={{ background: isExpanded ? 'var(--gray-50)' : 'transparent' }}>
                            <td className="font-bold">{closing.date}</td>
                            <td className="text-right font-mono">{formatNPR(closing.opening_cash)}</td>
                            <td className="text-right font-mono">{formatNPR(closing.expected_cash)}</td>
                            <td className="text-right font-mono font-bold">{formatNPR(closing.cash_total)}</td>
                            <td className={`text-right font-mono font-bold ${isDiffZero ? 'text-success' : diff > 0 ? 'text-warning' : 'text-danger'}`}>
                              {isDiffZero ? '✓ 0' : `${diff > 0 ? '+' : ''}${formatNPR(diff)}`}
                            </td>
                            <td>
                              {closing.was_updated && (
                                <span className="badge badge-warning" style={{ fontSize: '0.75rem' }}>Updated</span>
                              )}
                              {!isDiffZero && (
                                <span className="badge badge-danger" style={{ fontSize: '0.75rem', marginLeft: 4 }}>Mismatch</span>
                              )}
                              {isDiffZero && !closing.was_updated && (
                                <span className="badge badge-success" style={{ fontSize: '0.75rem' }}>Verified</span>
                              )}
                            </td>
                            <td className="text-muted text-sm">{closing.updated_by || '—'}</td>
                            <td className="text-muted text-xs">
                              {closing.updated_at
                                ? new Date(closing.updated_at).toLocaleString('en-NP', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })
                                : '—'}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setExpandedRow(isExpanded ? null : closing.id)}
                                title="View denominations"
                              >
                                {isExpanded ? '▼' : '▶'}
                              </button>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr style={{ background: 'var(--gray-50)' }}>
                              {editingId === closing.id ? (
                                <td colSpan="9" style={{ padding: 'var(--space-5)', background: 'var(--gray-50)' }}>
                                  <form onSubmit={(e) => { e.preventDefault(); handleUpdate(closing.id); }} style={{ display: 'grid', gap: 'var(--space-4)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                      <h4 style={{ fontWeight: 700 }}>✏️ Edit Closing for {closing.date}</h4>
                                      <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                                        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                                          {saving ? 'Saving...' : 'Save Changes'}
                                        </button>
                                      </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-5)' }}>
                                      {/* Fonepay and Remarks */}
                                      <div style={{ display: 'grid', gap: 'var(--space-3)', height: 'fit-content' }}>
                                        <div>
                                          <label className="form-label" style={{ fontWeight: 600 }}>📱 Fonepay Total (NPR)</label>
                                          <input
                                            className="form-input"
                                            type="number"
                                            step="0.01"
                                            value={editFonepay}
                                            onChange={(e) => setEditFonepay(e.target.value)}
                                          />
                                        </div>
                                        <div>
                                          <label className="form-label" style={{ fontWeight: 600 }}>Notes / Remarks</label>
                                          <textarea
                                            className="form-input"
                                            rows={3}
                                            placeholder="Explain why you are editing..."
                                            value={editRemarks}
                                            onChange={(e) => setEditRemarks(e.target.value)}
                                          />
                                        </div>
                                      </div>

                                      {/* Denominations edit grid */}
                                      <div>
                                        <label className="form-label" style={{ fontWeight: 600, marginBottom: 'var(--space-2)' }}>
                                          💵 Recount Notes at Counter (NPR)
                                        </label>
                                        <div style={{
                                          display: 'grid',
                                          gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                                          gap: 'var(--space-2)'
                                        }}>
                                          {DENOMS.map(denom => {
                                            const count = editDenoms[denom] || '';
                                            const hasValue = parseInt(count) > 0;
                                            return (
                                              <div key={denom} style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                padding: 'var(--space-2)',
                                                background: hasValue ? 'var(--primary-50)' : '#fff',
                                                border: '1px solid var(--gray-200)',
                                                borderRadius: 'var(--radius-md)'
                                              }}>
                                                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                                                  Rs {denom}
                                                </span>
                                                <input
                                                  type="number"
                                                  min="0"
                                                  placeholder="0"
                                                  value={count}
                                                  onChange={(e) => {
                                                    const val = e.target.value === '' ? '' : String(parseInt(e.target.value) || 0);
                                                    setEditDenoms(prev => ({ ...prev, [denom]: val }));
                                                  }}
                                                  style={{
                                                    border: '1px solid var(--gray-300)',
                                                    borderRadius: 'var(--radius-sm)',
                                                    padding: '4px 6px',
                                                    fontSize: 'var(--font-size-sm)',
                                                    width: '100%',
                                                    marginTop: 4
                                                  }}
                                                />
                                              </div>
                                            );
                                          })}
                                        </div>
                                        <div style={{ marginTop: 'var(--space-3)', textAlign: 'right', fontWeight: 700, color: 'var(--primary-700)' }}>
                                          Calculated Cash Total: NPR {formatNPR(DENOMS.reduce((sum, d) => sum + (parseInt(editDenoms[d]) || 0) * d, 0))}
                                        </div>
                                      </div>
                                    </div>
                                  </form>
                                </td>
                              ) : (
                                <td colSpan="9" style={{ padding: 'var(--space-4)' }}>
                                  <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
                                      <h4 style={{ fontWeight: 700, margin: 0 }}>Denomination Breakdown</h4>
                                      <button className="btn btn-secondary btn-sm" onClick={() => startEdit(closing)}>
                                        ✏️ Edit Totals & Notes
                                      </button>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>
                                      {/* Original Denominations */}
                                      <div>
                                        <h5 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--text-secondary)' }}>
                                          Original Count
                                        </h5>
                                        <div className="table-container" style={{ border: '1px solid var(--gray-200)', borderRadius: 'var(--radius-md)' }}>
                                          <table style={{ fontSize: '0.875rem' }}>
                                            <thead>
                                              <tr style={{ background: 'var(--gray-100)' }}>
                                                <th>Denomination</th>
                                                <th className="text-right">Count</th>
                                                <th className="text-right">Total</th>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {closing.denominations ? (
                                                (() => {
                                                  const denoms = typeof closing.denominations === 'string'
                                                    ? JSON.parse(closing.denominations)
                                                    : closing.denominations;
                                                  return DENOMS.map(denom => {
                                                    const count = denoms[denom] || 0;
                                                    return (
                                                      <tr key={denom}>
                                                        <td>Rs {denom}</td>
                                                        <td className="text-right">{count}</td>
                                                        <td className="text-right font-mono">{formatNPR(count * denom)}</td>
                                                      </tr>
                                                    );
                                                  });
                                                })()
                                              ) : (
                                                <tr>
                                                  <td colSpan="3" className="text-center text-muted">No data</td>
                                                </tr>
                                              )}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>

                                      {/* Updated Denominations (if exists) */}
                                      {closing.denominations_updated && (
                                        <div>
                                          <h5 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--warning-600)' }}>
                                            Updated Count
                                          </h5>
                                          <div className="table-container" style={{ border: '1px solid var(--warning-200)', borderRadius: 'var(--radius-md)' }}>
                                            <table style={{ fontSize: '0.875rem' }}>
                                              <thead>
                                                <tr style={{ background: 'var(--warning-50)' }}>
                                                  <th>Denomination</th>
                                                  <th className="text-right">Count</th>
                                                  <th className="text-right">Total</th>
                                                </tr>
                                              </thead>
                                              <tbody>
                                                {(() => {
                                                  const denoms = typeof closing.denominations_updated === 'string'
                                                    ? JSON.parse(closing.denominations_updated)
                                                    : closing.denominations_updated;
                                                  return DENOMS.map(denom => {
                                                    const count = denoms[denom] || 0;
                                                    return (
                                                      <tr key={denom}>
                                                        <td>Rs {denom}</td>
                                                        <td className="text-right">{count}</td>
                                                        <td className="text-right font-mono">{formatNPR(count * denom)}</td>
                                                      </tr>
                                                    );
                                                  });
                                                })()}
                                              </tbody>
                                            </table>
                                          </div>
                                        </div>
                                      )}
                                    </div>

                                    {closing.mismatch_reason && (
                                      <div style={{ marginTop: 'var(--space-4)', background: 'var(--warning-50)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--warning-200)' }}>
                                        <strong>Mismatch Reason:</strong> {closing.mismatch_reason}
                                      </div>
                                    )}

                                    {closing.remarks && (
                                      <div style={{ marginTop: 'var(--space-3)', background: 'var(--gray-100)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)' }}>
                                        <strong>Remarks:</strong> {closing.remarks}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                          )}
                        </tbody>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
