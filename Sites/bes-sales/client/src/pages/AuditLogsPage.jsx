import { useState, useEffect } from 'react';
import { auditAPI, userAPI } from '../api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { formatLabel } from '../utils/formatLabel';

const ACTION_LABELS = {
  login: 'Login',
  failed_login: 'Failed Login',
  create_user: 'User Created',
  update_user: 'User Updated',
  change_password: 'Password Changed',
  change_settings: 'Settings Changed',
  void_transaction: 'Transaction Voided',
  create_transaction: 'Transaction Created',
  create_customer: 'Customer Created',
  update_customer: 'Customer Updated',
  create_supplier: 'Supplier Created',
  update_supplier: 'Supplier Updated',
  open_day: 'Day Opened',
  close_day: 'Day Closed',
  reopen_day: 'Day Reopened',
  update_day_totals: 'Day Totals Updated',
  undo_action: 'Action Undone'
};

const UNDOABLE_ACTIONS = ['change_settings', 'update_user', 'update_customer', 'update_supplier'];

function actionBadgeClass(action) {
  if (action === 'failed_login') return 'badge-danger';
  if (['void_transaction', 'reopen_day'].includes(action)) return 'badge-warning';
  if (['create_transaction', 'create_customer', 'create_supplier', 'create_user', 'open_day', 'login'].includes(action)) return 'badge-success';
  if (['update_user', 'update_customer', 'update_supplier', 'change_settings', 'close_day', 'update_day_totals'].includes(action)) return 'badge-primary';
  if (action === 'undo_action') return 'badge-warning';
  return 'badge-gray';
}

function ValueDiff({ oldVal, newVal }) {
  if (!oldVal && !newVal) return <span className="text-muted">—</span>;

  if (oldVal && newVal) {
    const changed = Object.keys(newVal).filter(k => JSON.stringify(newVal[k]) !== JSON.stringify(oldVal[k]));
    if (changed.length === 0) return <span className="text-muted font-mono" style={{ fontSize: '0.7rem' }}>No field changes</span>;
    return (
      <div style={{ fontSize: '0.7rem', fontFamily: 'monospace' }}>
        {changed.map(k => (
          <div key={k} style={{ marginBottom: '2px' }}>
            <span style={{ color: 'var(--gray-500)' }}>{k}: </span>
            <span style={{ color: 'var(--danger-600)', textDecoration: 'line-through', marginRight: 4 }}>
              {JSON.stringify(oldVal[k])}
            </span>
            <span style={{ color: 'var(--success-500)' }}>
              {JSON.stringify(newVal[k])}
            </span>
          </div>
        ))}
      </div>
    );
  }

  const val = newVal || oldVal;
  return (
    <span className="font-mono" style={{ fontSize: '0.7rem', wordBreak: 'break-all' }}>
      {JSON.stringify(val).slice(0, 120)}{JSON.stringify(val).length > 120 ? '…' : ''}
    </span>
  );
}

export default function AuditLogsPage() {
  const { isAdmin } = useAuth();
  const [logs, setLogs] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState([]);
  const [filters, setFilters] = useState({ module: '', action_type: '', user_id: '', date_from: '', date_to: '' });
  const [expandedRow, setExpandedRow] = useState(null);
  const [undoConfirm, setUndoConfirm] = useState(null);
  const [undoing, setUndoing] = useState(false);

  const limit = 50;

  useEffect(() => {
    loadAuditLogs();
  }, [page, filters]);

  useEffect(() => {
    userAPI.list().then(res => setUsers(res.data || [])).catch(() => {});
  }, []);

  async function loadAuditLogs() {
    setLoading(true);
    try {
      const offset = (page - 1) * limit;
      const params = { limit, offset };
      if (filters.module) params.module = filters.module;
      if (filters.action_type) params.action_type = filters.action_type;
      if (filters.user_id) params.user_id = filters.user_id;
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;
      const res = await auditAPI.list(params);
      setLogs(res.data.rows || []);
      setCount(res.data.count || 0);
    } catch {
      toast.error('Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }

  function setFilter(key, value) {
    setFilters(p => ({ ...p, [key]: value }));
    setPage(1);
  }

  function clearFilters() {
    setFilters({ module: '', action_type: '', user_id: '', date_from: '', date_to: '' });
    setPage(1);
  }

  async function handleUndo(log) {
    setUndoing(true);
    try {
      await auditAPI.undo(log.id);
      toast.success('Action successfully undone');
      setUndoConfirm(null);
      loadAuditLogs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to undo action');
    } finally {
      setUndoing(false);
    }
  }

  const canUndo = (log) =>
    isAdmin &&
    UNDOABLE_ACTIONS.includes(log.action_type) &&
    log.old_value &&
    !log.is_undone;

  const totalPages = Math.ceil(count / limit);
  const hasActiveFilters = Object.values(filters).some(Boolean);

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Audit Logs</h1>
          <p className="page-description">Complete activity trail — every change, who made it, and who was affected</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: 'var(--gray-500)' }}>
          <span style={{ background: 'var(--warning-light, #fef3c7)', color: '#92400e', padding: '4px 10px', borderRadius: 8, fontWeight: 600 }}>
            Admin Only
          </span>
          {count > 0 && <span>{count.toLocaleString()} entries</span>}
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
        <div className="card-body">
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ margin: 0, minWidth: 160 }}>
              <label className="form-label">Module</label>
              <select className="form-select" value={filters.module} onChange={e => setFilter('module', e.target.value)}>
                <option value="">All Modules</option>
                <option value="auth">Authentication</option>
                <option value="users">Users</option>
                <option value="customers">Customers</option>
                <option value="suppliers">Suppliers</option>
                <option value="transactions">Transactions</option>
                <option value="settings">Settings</option>
                <option value="daily_period">Daily Period</option>
              </select>
            </div>
            <div className="form-group" style={{ margin: 0, minWidth: 180 }}>
              <label className="form-label">Action</label>
              <select className="form-select" value={filters.action_type} onChange={e => setFilter('action_type', e.target.value)}>
                <option value="">All Actions</option>
                <option value="login">Login</option>
                <option value="failed_login">Failed Login</option>
                <option value="create_transaction">Transaction Created</option>
                <option value="void_transaction">Transaction Voided</option>
                <option value="create_customer">Customer Created</option>
                <option value="update_customer">Customer Updated</option>
                <option value="create_supplier">Supplier Created</option>
                <option value="update_supplier">Supplier Updated</option>
                <option value="create_user">User Created</option>
                <option value="update_user">User Updated</option>
                <option value="change_settings">Settings Changed</option>
                <option value="open_day">Day Opened</option>
                <option value="close_day">Day Closed</option>
                <option value="undo_action">Action Undone</option>
              </select>
            </div>
            <div className="form-group" style={{ margin: 0, minWidth: 160 }}>
              <label className="form-label">Performed By</label>
              <select className="form-select" value={filters.user_id} onChange={e => setFilter('user_id', e.target.value)}>
                <option value="">All Users</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.full_name} ({u.username})</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ margin: 0, minWidth: 140 }}>
              <label className="form-label">From Date</label>
              <input type="date" className="form-input" value={filters.date_from} onChange={e => setFilter('date_from', e.target.value)} />
            </div>
            <div className="form-group" style={{ margin: 0, minWidth: 140 }}>
              <label className="form-label">To Date</label>
              <input type="date" className="form-input" value={filters.date_to} onChange={e => setFilter('date_to', e.target.value)} />
            </div>
            {hasActiveFilters && (
              <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-end' }} onClick={clearFilters}>
                Clear Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-spinner"><div className="spinner"></div></div>
          ) : (
            <div className="table-container" style={{ border: 'none' }}>
              <table>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Performed By</th>
                    <th>Action</th>
                    <th>Affected</th>
                    <th>Changes</th>
                    <th>IP</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <>
                      <tr
                        key={log.id}
                        style={{
                          cursor: (log.old_value || log.new_value) ? 'pointer' : undefined,
                          opacity: log.is_undone ? 0.6 : 1,
                          background: log.is_undone ? 'var(--gray-50)' : undefined
                        }}
                        onClick={() => setExpandedRow(expandedRow === log.id ? null : log.id)}
                      >
                        <td className="text-muted font-mono" style={{ fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
                          {new Date(log.created_at || log.createdAt).toLocaleString()}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{log.user?.full_name || '—'}</div>
                          {log.user && <div className="text-muted" style={{ fontSize: '0.7rem' }}>{log.user.username} · {formatLabel(log.user.role)}</div>}
                        </td>
                        <td>
                          <span className={`badge ${actionBadgeClass(log.action_type)}`} style={{ fontSize: '0.7rem' }}>
                            {ACTION_LABELS[log.action_type] || log.action_type}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.85rem' }}>
                          {log.affected_name ? (
                            <span style={{ fontWeight: 500 }}>{log.affected_name}</span>
                          ) : log.module ? (
                            <span className="text-muted" style={{ fontSize: '0.75rem' }}>{formatLabel(log.module)}</span>
                          ) : '—'}
                        </td>
                        <td style={{ maxWidth: 220 }}>
                          <ValueDiff oldVal={log.old_value} newVal={log.new_value} />
                        </td>
                        <td className="font-mono text-muted" style={{ fontSize: '0.7rem' }}>{log.ip_address || '—'}</td>
                        <td>
                          {log.is_undone ? (
                            <span className="badge badge-gray" style={{ fontSize: '0.65rem' }}>Undone</span>
                          ) : (
                            <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Active</span>
                          )}
                        </td>
                        <td onClick={e => e.stopPropagation()}>
                          {canUndo(log) && (
                            <button
                              className="btn btn-danger btn-sm"
                              style={{ fontSize: '0.75rem', padding: '3px 10px' }}
                              onClick={() => setUndoConfirm(log)}
                            >
                              Undo
                            </button>
                          )}
                        </td>
                      </tr>
                      {expandedRow === log.id && (log.old_value || log.new_value || log.reason) && (
                        <tr key={`${log.id}-detail`} style={{ background: 'var(--gray-50)' }}>
                          <td colSpan={8} style={{ padding: '12px 20px' }}>
                            <div style={{ display: 'flex', gap: 32, fontSize: '0.78rem' }}>
                              {log.old_value && (
                                <div>
                                  <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--danger-600)' }}>Before</div>
                                  <pre style={{ margin: 0, fontSize: '0.72rem', background: '#fff5f5', padding: '8px 12px', borderRadius: 6, maxWidth: 360, overflowX: 'auto' }}>
                                    {JSON.stringify(log.old_value, null, 2)}
                                  </pre>
                                </div>
                              )}
                              {log.new_value && (
                                <div>
                                  <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--success-500)' }}>After</div>
                                  <pre style={{ margin: 0, fontSize: '0.72rem', background: '#f0fdf4', padding: '8px 12px', borderRadius: 6, maxWidth: 360, overflowX: 'auto' }}>
                                    {JSON.stringify(log.new_value, null, 2)}
                                  </pre>
                                </div>
                              )}
                              {log.reason && (
                                <div>
                                  <div style={{ fontWeight: 700, marginBottom: 4 }}>Reason</div>
                                  <div style={{ color: 'var(--gray-600)' }}>{log.reason}</div>
                                </div>
                              )}
                              {log.is_undone && (
                                <div>
                                  <div style={{ fontWeight: 700, marginBottom: 4 }}>Undone At</div>
                                  <div className="text-muted">{log.undone_at ? new Date(log.undone_at).toLocaleString() : '—'}</div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center text-muted" style={{ padding: 'var(--space-8)' }}>
                        No audit logs found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-4)', gap: 'var(--space-2)', alignItems: 'center' }}>
          <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</button>
          <span style={{ fontWeight: 600 }}>Page {page} of {totalPages}</span>
          <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next</button>
        </div>
      )}

      {/* Undo confirmation modal */}
      {undoConfirm && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div className="card" style={{ width: 420, maxWidth: '90vw', margin: 0 }}>
            <div className="card-header">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Confirm Undo</h3>
            </div>
            <div className="card-body">
              <p style={{ marginBottom: 12 }}>
                You are about to reverse the <strong>{ACTION_LABELS[undoConfirm.action_type]}</strong> action
                {undoConfirm.affected_name && <> on <strong>{undoConfirm.affected_name}</strong></>}
                {' '}performed by <strong>{undoConfirm.user?.full_name || 'Unknown'}</strong> at{' '}
                <strong>{new Date(undoConfirm.created_at).toLocaleString()}</strong>.
              </p>
              <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: 0 }}>
                The system will restore the previous state. This action will be logged.
              </p>
            </div>
            <div className="card-footer" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setUndoConfirm(null)} disabled={undoing}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={() => handleUndo(undoConfirm)} disabled={undoing}>
                {undoing ? 'Undoing…' : 'Yes, Undo This'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
