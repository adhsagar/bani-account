import { useState, useEffect, useCallback, useRef } from 'react';
import { supplierAPI, transactionAPI, purchaseAPI } from '../api';
import toast from 'react-hot-toast';
import { formatLabel } from '../utils/formatLabel';
import SecureImage, { SecurePdfFrame, useSecureFile } from '../components/SecureImage';

function formatNPR(v) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(v || 0);
}

function StatusBadge({ status }) {
  const map = {
    paid:    { cls: 'badge-success',   label: 'Paid' },
    partial: { cls: 'badge-warning',   label: 'Partial' },
    pending: { cls: 'badge-danger',    label: 'Due' },
    void:    { cls: 'badge-secondary', label: 'Void' },
  };
  const { cls, label } = map[status] || { cls: 'badge-gray', label: status };
  return <span className={`badge ${cls}`}>{label}</span>;
}

function AttachmentThumb({ path, billNumber }) {
  const [open, setOpen] = useState(false);
  if (!path) return <span className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>—</span>;

  const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(path);
  const isPdf   = /\.pdf$/i.test(path);

  return (
    <>
      <button
        className="btn btn-ghost btn-sm"
        style={{ padding: '2px 8px', fontSize: 'var(--font-size-xs)' }}
        onClick={() => setOpen(true)}
        title="View attachment"
      >
        {isImage ? '🖼️ Image' : isPdf ? '📄 PDF' : '📎 File'}
      </button>

      {open && (
        <div
          className="modal-overlay"
          onClick={() => setOpen(false)}
          style={{ zIndex: 9999 }}
        >
          <div
            className="modal"
            onClick={e => e.stopPropagation()}
            style={{ maxWidth: 700, maxHeight: '90vh', overflow: 'auto' }}
          >
            <div className="modal-header">
              <h3 className="modal-title">📎 Bill Attachment — {billNumber || 'Bill'}</h3>
              <button className="modal-close" onClick={() => setOpen(false)}>×</button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              {isImage ? (
                <SecureImage
                  filePath={path}
                  alt={`Bill ${billNumber}`}
                  style={{ maxWidth: '100%', borderRadius: 'var(--radius-md)' }}
                />
              ) : isPdf ? (
                <SecurePdfFrame filePath={path} />
              ) : (
                <DownloadButton filePath={path} />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Secure download button for non-image, non-PDF files */
function DownloadButton({ filePath }) {
  const { blobUrl, loading } = useSecureFile(filePath);
  const filename = filePath?.split('/').pop() || 'file';
  if (loading) return <span className="text-muted">Loading…</span>;
  return blobUrl
    ? <a href={blobUrl} download={filename} className="btn btn-primary">⬇️ Download {filename}</a>
    : <span className="text-muted">Could not load file.</span>;
}

function SupplierLedger({ supplierId, triggerRefresh }) {
  const [ledger, setLedger] = useState([]);
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!supplierId) { setLedger([]); setSupplier(null); return; }
    setLoading(true);
    try {
      const res = await supplierAPI.getLedger(supplierId);
      setSupplier(res.data.supplier);
      setLedger([...(res.data.ledger || [])].reverse());
    } catch {
      setLedger([]);
    } finally {
      setLoading(false);
    }
  }, [supplierId]);

  useEffect(() => { load(); }, [load, triggerRefresh]);

  if (!supplierId) return null;

  const balance = supplier ? parseFloat(supplier.current_balance) : 0;

  return (
    <div className="card" style={{ marginBottom: 'var(--space-6)', gridColumn: '1 / -1' }}>
      <div className="card-header">
        <div>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            📦 {supplier?.name || 'Supplier'} — Ledger
          </h3>
          {supplier?.phone && (
            <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>
              {supplier.phone}{supplier.address ? ` · ${supplier.address}` : ''}
            </p>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginBottom: 2 }}>Amount Owed to Supplier</div>
          <div style={{
            fontSize: 'var(--font-size-xl)', fontWeight: 700,
            color: balance > 0 ? 'var(--danger-600)' : balance < 0 ? 'var(--success-600)' : 'var(--text-primary)'
          }}>
            NPR {formatNPR(Math.abs(balance))}
            {balance > 0 && <span style={{ fontSize: 'var(--font-size-xs)', marginLeft: 4, color: 'var(--danger-500)' }}>Payable</span>}
            {balance < 0 && <span style={{ fontSize: 'var(--font-size-xs)', marginLeft: 4, color: 'var(--success-500)' }}>Advance / Overpaid</span>}
          </div>
        </div>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        {loading ? (
          <div className="loading-spinner"><div className="spinner"></div></div>
        ) : ledger.length === 0 ? (
          <div style={{ padding: 'var(--space-5)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)' }}>
            No transactions yet with this supplier.
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', maxHeight: '280px', overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Details / Bill Ref</th>
                  <th>Ref</th>
                  <th className="text-right" style={{ color: 'var(--success-600)' }}>Purchase (Credit)</th>
                  <th className="text-right" style={{ color: 'var(--danger-600)' }}>Payment (Debit)</th>
                  <th className="text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((row, i) => (
                  <tr key={i} style={{ fontSize: 'var(--font-size-sm)' }}>
                    <td className="text-muted" style={{ whiteSpace: 'nowrap' }}>{row.date}</td>
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.details}
                    </td>
                    <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>{row.reference || '—'}</td>
                    <td className="text-right font-mono" style={{ color: row.credit > 0 ? 'var(--danger-600)' : 'var(--gray-300)' }}>
                      {row.credit > 0 ? formatNPR(row.credit) : '—'}
                    </td>
                    <td className="text-right font-mono" style={{ color: row.debit > 0 ? 'var(--success-600)' : 'var(--gray-300)' }}>
                      {row.debit > 0 ? formatNPR(row.debit) : '—'}
                    </td>
                    <td className="text-right font-mono font-bold" style={{
                      color: row.balance > 0.01 ? 'var(--danger-600)' : row.balance < -0.01 ? 'var(--success-600)' : ''
                    }}>
                      {formatNPR(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PurchasesPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [ledgerRefresh, setLedgerRefresh] = useState(0);
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterSupplier, setFilterSupplier] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const fileRef = useRef(null);

  const [formData, setFormData] = useState({
    supplierId: '',
    billNumber: '',
    billAmount: '',
    paidAmount: '',
    paymentMethod: 'cash',
    dueDate: '',
    remarks: ''
  });

  useEffect(() => { loadSuppliers(); }, []);
  useEffect(() => { loadPurchases(); }, [filterDate, filterSupplier, filterStatus]);

  async function loadSuppliers() {
    try {
      const res = await supplierAPI.list({ limit: 200 });
      setSuppliers(res.data.rows || []);
    } catch (err) { console.error(err); }
  }

  async function loadPurchases() {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (filterDate)     params.date = filterDate;
      if (filterSupplier) params.supplier_id = filterSupplier;
      if (filterStatus)   params.status = filterStatus;
      const res = await purchaseAPI.list(params);
      setPurchases(res.data.rows || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  function handleFileChange(e) {
    const f = e.target.files[0];
    setFile(f);
    if (f && f.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = ev => setFilePreview(ev.target.result);
      reader.readAsDataURL(f);
    } else {
      setFilePreview(null);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const billAmt = parseFloat(formData.billAmount);
    const paidAmt = parseFloat(formData.paidAmount) || 0;
    const dueAmt  = Math.max(0, billAmt - paidAmt);

    if (!formData.supplierId) { toast.error('Please select a supplier'); return; }
    if (!formData.billNumber)  { toast.error('Bill number is required'); return; }
    if (!billAmt || billAmt <= 0) { toast.error('Enter a valid bill amount'); return; }
    if (paidAmt < 0) { toast.error('Paid amount cannot be negative'); return; }

    // Allow prepayment (paidAmt > billAmt) — it just creates a supplier credit/advance
    const isPrepayment = paidAmt > billAmt;

    setSaving(true);
    try {
      let billAttachment = null;
      if (file) {
        const uploadRes = await transactionAPI.uploadBill(file);
        billAttachment = uploadRes.data.filePath;
      }

      const today = new Date().toISOString().split('T')[0];
      await transactionAPI.create({
        type: 'purchase_bill',
        date: today,
        amount: paidAmt,
        billAmount: billAmt,
        paidAmount: paidAmt,
        dueAmount: dueAmt,
        paymentMethod: paidAmt > 0 ? formData.paymentMethod : 'credit',
        paymentAccount: paidAmt > 0 ? (formData.paymentMethod === 'cash' ? 'Counter Cash' : 'Bank Account') : undefined,
        supplierId: parseInt(formData.supplierId),
        reference: formData.billNumber || undefined,
        billAttachment,
        dueDate: formData.dueDate || undefined,
        remarks: [
          formData.billNumber ? `Bill #${formData.billNumber}` : '',
          isPrepayment ? `Prepayment: NPR ${formatNPR(paidAmt - billAmt)} advance` : '',
          formData.remarks
        ].filter(Boolean).join(' | ') || undefined
      });

      toast.success(isPrepayment
        ? `Purchase recorded with NPR ${formatNPR(paidAmt - billAmt)} advance to supplier!`
        : 'Purchase bill recorded!'
      );

      const prevSupplier = formData.supplierId;
      setFormData({ supplierId: prevSupplier, billNumber: '', billAmount: '', paidAmount: '', paymentMethod: 'cash', dueDate: '', remarks: '' });
      setFile(null);
      setFilePreview(null);
      if (fileRef.current) fileRef.current.value = '';
      loadPurchases();
      setLedgerRefresh(r => r + 1);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record purchase');
    } finally {
      setSaving(false);
    }
  }

  const billAmount = parseFloat(formData.billAmount) || 0;
  const paidAmount = parseFloat(formData.paidAmount) || 0;
  const dueAmount  = Math.max(0, billAmount - paidAmount);
  const advanceAmount = Math.max(0, paidAmount - billAmount);
  const isPrepayment  = paidAmount > billAmount && billAmount > 0;

  const totalBill = purchases.reduce((s, p) => s + parseFloat(p.bill_amount || 0), 0);
  const totalPaid = purchases.reduce((s, p) => s + parseFloat(p.paid_amount || 0), 0);
  const totalDue  = purchases.reduce((s, p) => s + parseFloat(p.due_amount || 0), 0);

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Purchases</h1>
          <p className="page-description">Record purchase bills from suppliers — supports partial, full, and advance payments</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>

        {/* Supplier ledger — full width when selected */}
        {formData.supplierId && (
          <SupplierLedger supplierId={formData.supplierId} triggerRefresh={ledgerRefresh} />
        )}

        {/* ── New Purchase Bill Form ── */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">📋 New Purchase Bill</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>

              {/* Supplier */}
              <div className="form-group">
                <label className="form-label">
                  Supplier <span className="required">*</span>
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 400, marginLeft: 6, fontSize: 'var(--font-size-xs)' }}>
                    (select to see their ledger)
                  </span>
                </label>
                <select
                  className="form-select"
                  value={formData.supplierId}
                  onChange={e => setFormData(p => ({ ...p, supplierId: e.target.value }))}
                >
                  <option value="">— Select supplier —</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name}{s.phone ? ` (${s.phone})` : ''}</option>
                  ))}
                </select>
              </div>

              {/* Bill number */}
              <div className="form-group">
                <label className="form-label">Bill Number / Ref <span className="required">*</span></label>
                <input
                  className="form-input"
                  placeholder="e.g. BILL-1234"
                  value={formData.billNumber}
                  onChange={e => setFormData(p => ({ ...p, billNumber: e.target.value }))}
                />
              </div>

              {/* Bill Amount + Paid Now */}
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Bill Amount (NPR) <span className="required">*</span></label>
                  <input
                    className="form-input" type="number" step="0.01" min="0"
                    placeholder="0.00"
                    value={formData.billAmount}
                    onChange={e => setFormData(p => ({ ...p, billAmount: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Paid Now (NPR)
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 400, fontSize: 'var(--font-size-xs)', marginLeft: 4 }}>
                      (0 = full credit)
                    </span>
                  </label>
                  <input
                    className="form-input" type="number" step="0.01" min="0"
                    placeholder="0"
                    value={formData.paidAmount}
                    onChange={e => setFormData(p => ({ ...p, paidAmount: e.target.value }))}
                  />
                </div>
              </div>

              {/* Summary breakdown */}
              {billAmount > 0 && (
                <div style={{
                  background: isPrepayment ? 'rgba(16,185,129,0.06)' : 'var(--gray-50)',
                  border: `1.5px solid ${isPrepayment ? 'var(--success-200)' : 'var(--border-color)'}`,
                  padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-4)'
                }}>
                  <div className="closing-row">
                    <span>Bill Total</span>
                    <span className="font-mono">NPR {formatNPR(billAmount)}</span>
                  </div>
                  <div className="closing-row">
                    <span>Paid Now</span>
                    <span className="font-mono" style={{ color: 'var(--success-600)' }}>NPR {formatNPR(paidAmount)}</span>
                  </div>
                  {isPrepayment ? (
                    <div className="closing-row" style={{ borderBottom: 'none' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        Advance / Prepayment
                        <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Supplier Credit</span>
                      </span>
                      <span className="font-mono font-bold" style={{ color: 'var(--success-600)' }}>
                        NPR {formatNPR(advanceAmount)}
                      </span>
                    </div>
                  ) : (
                    <div className="closing-row" style={{ borderBottom: 'none' }}>
                      <span>Due (Supplier Payable)</span>
                      <span className="font-mono font-bold" style={{ color: dueAmount > 0 ? 'var(--danger-600)' : 'var(--success-600)' }}>
                        {dueAmount > 0 ? `NPR ${formatNPR(dueAmount)}` : '✓ Fully Paid'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Payment method — show when paid > 0 */}
              {paidAmount > 0 && (
                <div className="form-group">
                  <label className="form-label">Payment Method (for paid portion)</label>
                  <select
                    className="form-select"
                    value={formData.paymentMethod}
                    onChange={e => setFormData(p => ({ ...p, paymentMethod: e.target.value }))}
                  >
                    <option value="cash">Cash</option>
                    <option value="bank">Bank Transfer</option>
                    <option value="fonepay">Fonepay</option>
                  </select>
                </div>
              )}

              {/* Due Date (for credit purchases) */}
              {dueAmount > 0 && !isPrepayment && (
                <div className="form-group">
                  <label className="form-label">
                    Due Date
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 400, fontSize: 'var(--font-size-xs)', marginLeft: 4 }}>
                      (optional — when should this be paid?)
                    </span>
                  </label>
                  <input
                    className="form-input" type="date"
                    value={formData.dueDate}
                    min={new Date().toISOString().split('T')[0]}
                    onChange={e => setFormData(p => ({ ...p, dueDate: e.target.value }))}
                  />
                </div>
              )}

              {/* Remarks */}
              <div className="form-group">
                <label className="form-label">Remarks</label>
                <input
                  className="form-input" placeholder="Optional note"
                  value={formData.remarks}
                  onChange={e => setFormData(p => ({ ...p, remarks: e.target.value }))}
                />
              </div>

              {/* Bill Attachment */}
              <div className="form-group">
                <label className="form-label" htmlFor="bill-attachment">📎 Attach Bill (Image or PDF)</label>
                <input
                  id="bill-attachment"
                  ref={fileRef}
                  className="form-input" type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileChange}
                />
                {file && (
                  <div style={{ marginTop: 'var(--space-2)' }}>
                    {filePreview ? (
                      <img
                        src={filePreview}
                        alt="Preview"
                        style={{ maxWidth: 200, maxHeight: 120, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}
                      />
                    ) : (
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--success-600)' }}>
                        ✓ {file.name}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                  {saving ? 'Saving...' : isPrepayment ? '💳 Record Bill + Advance' : '🛒 Record Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* ── Purchase Bills List ── */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Purchase Bills</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>
                Due: <strong style={{ color: totalDue > 0 ? 'var(--danger-600)' : 'var(--text-primary)' }}>
                  NPR {formatNPR(totalDue)}
                </strong>
              </span>
              <span className="badge badge-primary">{purchases.length} entries</span>
            </div>
          </div>

          {/* Filters */}
          <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <input
              className="form-input"
              type="date"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              style={{ flex: '0 0 140px' }}
              title="Filter by date"
            />
            <select
              className="form-select"
              value={filterSupplier}
              onChange={e => setFilterSupplier(e.target.value)}
              style={{ flex: '1 1 140px', minWidth: 0 }}
            >
              <option value="">All Suppliers</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select
              className="form-select"
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              style={{ flex: '0 0 120px' }}
            >
              <option value="">All Status</option>
              <option value="pending">Due</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
            </select>
          </div>

          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div className="loading-spinner"><div className="spinner"></div></div>
            ) : purchases.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📋</div>
                <h3>No purchases found</h3>
                <p>Record your first purchase bill.</p>
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Supplier</th>
                      <th>Bill Ref</th>
                      <th className="text-right">Bill Total</th>
                      <th className="text-right">Paid</th>
                      <th className="text-right">Due</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Attachment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchases.map(p => {
                      const bill = parseFloat(p.bill_amount || 0);
                      const paid = parseFloat(p.paid_amount || 0);
                      const due  = parseFloat(p.due_amount || 0);
                      const txn  = p.transaction;
                      return (
                        <tr key={p.id}>
                          <td className="text-muted" style={{ whiteSpace: 'nowrap', fontSize: 'var(--font-size-sm)' }}>
                            {p.date}
                          </td>
                          <td className="font-bold">{p.supplier?.name || '—'}</td>
                          <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                            {p.bill_number || '—'}
                          </td>
                          <td className="text-right font-mono">{formatNPR(bill)}</td>
                          <td className="text-right font-mono" style={{ color: 'var(--success-600)' }}>
                            {paid > 0 ? formatNPR(paid) : <span className="text-muted">—</span>}
                          </td>
                          <td className="text-right font-mono font-bold" style={{ color: due > 0.01 ? 'var(--danger-600)' : '' }}>
                            {due > 0.01 ? formatNPR(due) : <span style={{ color: 'var(--success-600)' }}>✓</span>}
                          </td>
                          <td>
                            {txn?.payment_method && paid > 0
                              ? <span className="badge badge-gray" style={{ fontSize: '0.65rem' }}>{formatLabel(txn.payment_method)}</span>
                              : <span className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>Credit</span>
                            }
                          </td>
                          <td><StatusBadge status={p.status} /></td>
                          <td>
                            <AttachmentThumb path={p.bill_attachment} billNumber={p.bill_number} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Totals footer */}
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 'var(--space-3)', padding: 'var(--space-4)',
                  borderTop: '2px solid var(--border-color)',
                  background: 'var(--gray-50)'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginBottom: 2 }}>Total Billed</div>
                    <div className="font-mono font-bold">{formatNPR(totalBill)}</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--success-600)', marginBottom: 2 }}>Total Paid</div>
                    <div className="font-mono font-bold" style={{ color: 'var(--success-600)' }}>{formatNPR(totalPaid)}</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: totalDue > 0 ? 'var(--danger-600)' : 'var(--text-secondary)', marginBottom: 2 }}>Total Due</div>
                    <div className="font-mono font-bold" style={{ color: totalDue > 0 ? 'var(--danger-600)' : '' }}>{formatNPR(totalDue)}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
