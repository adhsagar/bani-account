import { useState, useEffect, useCallback } from 'react';
import { usedBookAPI, customerAPI } from '../api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import {
  HiOutlineBookOpen, HiOutlinePlusCircle, HiOutlineClock,
  HiOutlineCheckCircle, HiOutlineUserAdd, HiOutlineSearch,
  HiOutlineTrash, HiOutlineArrowNarrowRight
} from 'react-icons/hi';

function formatNPR(v) {
  return new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(v || 0);
}

export default function UsedBooksPage() {
  const { userCan } = useAuth();
  const [activeTab, setActiveTab] = useState('stock'); // 'stock', 'intake', 'history'

  // Common lists
  const [customers, setCustomers] = useState([]);
  
  // Tab 1: Stock states
  const [stockList, setStockList] = useState([]);
  const [stockSearch, setStockSearch] = useState('');
  const [selectedStock, setSelectedStock] = useState(null); // { title, publisher, available_stock, avg_sale_price }
  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [directBookId, setDirectBookId] = useState('');
  const [sellDirectMode, setSellDirectMode] = useState(false);

  // Tab 2: Intake form states
  const [intakeForm, setIntakeForm] = useState({
    title: '',
    author: '',
    publisher: '',
    condition: 'good',
    purchase_price: '',
    sale_price: '',
    seller_id: '',
    remarks: ''
  });
  const [createdBook, setCreatedBook] = useState(null); // For intake success card

  // Tab 3: History states
  const [historyList, setHistoryList] = useState([]);
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState(''); // 'available', 'sold', 'void'
  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [voidingBook, setVoidingBook] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  // Sell dialog form state
  const [sellForm, setSellForm] = useState({
    buyer_id: '',
    payment_method: 'cash',
    payment_account: '',
    remarks: ''
  });
  const [soldResult, setSoldResult] = useState(null); // For successful sale popup
  const [submittingSell, setSubmittingSell] = useState(false);

  // Quick Add Customer state
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddForm, setQuickAddForm] = useState({
    name: '',
    phone: '',
    email: '',
    type: 'regular'
  });
  const [submittingQuickCustomer, setSubmittingQuickCustomer] = useState(false);

  // Load customers
  const loadCustomers = useCallback(async () => {
    try {
      const res = await customerAPI.list({ active: 'true', limit: 200 });
      setCustomers(res.data.rows || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load customers list');
    }
  }, []);

  // Load stock summary
  const loadStock = useCallback(async () => {
    try {
      const res = await usedBookAPI.getStock({ q: stockSearch });
      setStockList(res.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load books stock summary');
    }
  }, [stockSearch]);

  // Load history list
  const loadHistory = useCallback(async () => {
    try {
      const res = await usedBookAPI.list({ q: historySearch, status: historyStatus || undefined });
      setHistoryList(res.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load history record');
    }
  }, [historySearch, historyStatus]);

  // Initial load
  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Trigger loads based on tab
  useEffect(() => {
    if (activeTab === 'stock') {
      loadStock();
    } else if (activeTab === 'history') {
      loadHistory();
    }
  }, [activeTab, loadStock, loadHistory]);

  // Handle Intake Submit
  const handleIntakeSubmit = async (e) => {
    e.preventDefault();
    if (!intakeForm.title || !intakeForm.publisher || !intakeForm.seller_id) {
      toast.error('Please enter Title, Publication and Seller customer.');
      return;
    }

    try {
      const res = await usedBookAPI.intake({
        ...intakeForm,
        purchase_price: parseFloat(intakeForm.purchase_price) || 0,
        sale_price: parseFloat(intakeForm.sale_price) || 0
      });
      setCreatedBook(res.data);
      toast.success(`Book intake successful! Assigned ID: ${res.data.book_id}`);
      // Reset form but keep same seller for consecutive entries
      setIntakeForm(prev => ({
        ...prev,
        title: '',
        author: '',
        publisher: '',
        condition: 'good',
        purchase_price: '',
        sale_price: '',
        remarks: ''
      }));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to intake used book');
    }
  };

  // Open FIFO sell modal
  const openSellModal = (stock) => {
    setSelectedStock(stock);
    setSellDirectMode(false);
    setSellForm({
      buyer_id: '',
      payment_method: 'cash',
      payment_account: '',
      remarks: ''
    });
    setSellModalOpen(true);
  };

  // Open Direct sell modal by ID
  const openDirectSell = async (e) => {
    e.preventDefault();
    if (!directBookId.trim()) return;
    setSellDirectMode(true);
    setSellForm({
      buyer_id: '',
      payment_method: 'cash',
      payment_account: '',
      remarks: ''
    });
    setSellModalOpen(true);
  };

  // Handle Sell Submit
  const handleSellSubmit = async (e) => {
    e.preventDefault();
    if (!sellForm.buyer_id || !sellForm.payment_method) {
      toast.error('Please select Buyer customer and Payment Method');
      return;
    }

    setSubmittingSell(true);
    try {
      let res;
      if (sellDirectMode) {
        res = await usedBookAPI.sellById(directBookId.trim(), sellForm);
      } else {
        res = await usedBookAPI.sell({
          title: selectedStock.title,
          publisher: selectedStock.publisher,
          ...sellForm
        });
      }
      setSoldResult(res.data);
      setSellModalOpen(false);
      setDirectBookId('');
      toast.success('Used Book Sold successfully!');
      loadStock();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to process book sale');
    } finally {
      setSubmittingSell(false);
    }
  };

  // Handle Quick Add Customer
  const handleQuickCustomerSubmit = async (e) => {
    e.preventDefault();
    if (!quickAddForm.name.trim()) return;
    setSubmittingQuickCustomer(true);
    try {
      const res = await customerAPI.create(quickAddForm);
      toast.success(`Customer ${res.data.name} added successfully!`);
      // Update dropdown lists
      await loadCustomers();
      // Select the newly added customer in appropriate form
      if (activeTab === 'intake') {
        setIntakeForm(p => ({ ...p, seller_id: res.data.id }));
      } else if (sellModalOpen) {
        setSellForm(p => ({ ...p, buyer_id: res.data.id }));
      }
      setQuickAddOpen(false);
      setQuickAddForm({ name: '', phone: '', email: '', type: 'regular' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create customer');
    } finally {
      setSubmittingQuickCustomer(false);
    }
  };

  // Open Void Modal
  const openVoidModal = (book) => {
    setVoidingBook(book);
    setVoidReason('');
    setVoidModalOpen(true);
  };

  // Submit Void
  const handleVoidSubmit = async (e) => {
    e.preventDefault();
    if (!voidReason.trim() || !voidingBook) return;
    try {
      const res = await usedBookAPI.void(voidingBook.id, voidReason);
      toast.success(res.data.message || 'Book record voided successfully');
      setVoidModalOpen(false);
      setVoidingBook(null);
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to void book record');
    }
  };

  return (
    <div className="animate-slide-up">
      {/* ── Page Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Used Books Stock</h1>
          <p className="page-description">Manage incoming used books and FIFO customer distributions</p>
        </div>
      </div>

      {/* ── Tabs Navigation ── */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'stock' ? 'active' : ''}`}
          onClick={() => { setActiveTab('stock'); setCreatedBook(null); }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <HiOutlineBookOpen /> FIFO Stock & Sales
          </span>
        </button>
        <button
          className={`tab ${activeTab === 'intake' ? 'active' : ''}`}
          onClick={() => { setActiveTab('intake'); setCreatedBook(null); }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <HiOutlinePlusCircle /> Intake (Receive Book)
          </span>
        </button>
        <button
          className={`tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => { setActiveTab('history'); setCreatedBook(null); }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <HiOutlineClock /> Book Ledgers & History
          </span>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          TAB 1: FIFO STOCK & SALES
          ───────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'stock' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', alignItems: 'start' }}>
          {/* Main Stock Table */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Available Used Book Stock</h3>
              <div style={{ position: 'relative', width: 280 }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', display: 'flex' }}>
                  <HiOutlineSearch />
                </span>
                <input
                  type="text"
                  placeholder="Search title or publisher..."
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  value={stockSearch}
                  onChange={e => { setStockSearch(e.target.value); }}
                />
              </div>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              {stockList.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">📚</div>
                  <h3>No Books Found</h3>
                  <p>All books have been sold or no matches were found.</p>
                </div>
              ) : (
                <div className="table-container" style={{ border: 'none' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Book Title</th>
                        <th>Publication</th>
                        <th className="text-center">Stock</th>
                        <th className="text-right">Avg Price</th>
                        <th className="text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stockList.map((row, idx) => (
                        <tr key={idx}>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{row.title}</div>
                          </td>
                          <td className="text-muted">{row.publisher}</td>
                          <td className="text-center">
                            <span className="badge badge-primary">
                              {row.available_stock} copies
                            </span>
                          </td>
                          <td className="text-right font-mono font-bold">{formatNPR(row.avg_sale_price)}</td>
                          <td className="text-center">
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => openSellModal(row)}
                            >
                              FIFO Sell <HiOutlineArrowNarrowRight />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar - Direct Book ID Sell */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Direct Sale</h3>
            </div>
            <div className="card-body">
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)', lineHeight: 1.6 }}>
                Sell a specific copy using the physical <strong>Book ID</strong> label (e.g. <code>UB-00123</code>).
              </p>
              <form onSubmit={openDirectSell}>
                <div className="form-group">
                  <label className="form-label" htmlFor="direct-id">Book ID (Label)</label>
                  <input
                    id="direct-id"
                    type="text"
                    className="form-input font-mono uppercase"
                    placeholder="UB-XXXXX"
                    style={{ letterSpacing: '0.05em', fontWeight: 700 }}
                    value={directBookId}
                    onChange={e => setDirectBookId(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-secondary w-full" disabled={!directBookId.trim()}>
                  🎯 Sell Specific Copy
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          TAB 2: INTAKE (RECEIVE BOOK)
          ───────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'intake' && (
        <div style={{ display: 'grid', gridTemplateColumns: createdBook ? '1fr 1fr' : '1fr 340px', gap: 'var(--space-6)', alignItems: 'start' }}>
          {/* Intake Form */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Book Details</h3>
            </div>
            <div className="card-body">
              <form onSubmit={handleIntakeSubmit}>
                <div className="form-group">
                  <label className="form-label" htmlFor="intake-title">Book Title <span className="required">*</span></label>
                  <input
                    id="intake-title"
                    type="text"
                    className="form-input"
                    placeholder="Enter full book title"
                    value={intakeForm.title}
                    onChange={e => setIntakeForm(p => ({ ...p, title: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="intake-publisher">Publication <span className="required">*</span></label>
                    <input
                      id="intake-publisher"
                      type="text"
                      className="form-input"
                      placeholder="e.g. Ekta, Vidyarthi"
                      value={intakeForm.publisher}
                      onChange={e => setIntakeForm(p => ({ ...p, publisher: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="intake-author">Author</label>
                    <input
                      id="intake-author"
                      type="text"
                      className="form-input"
                      placeholder="e.g. R.D. Sharma"
                      value={intakeForm.author}
                      onChange={e => setIntakeForm(p => ({ ...p, author: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="intake-condition">Condition</label>
                    <select
                      id="intake-condition"
                      className="form-select"
                      value={intakeForm.condition}
                      onChange={e => setIntakeForm(p => ({ ...p, condition: e.target.value }))}
                    >
                      <option value="new">🆕 New / Pristine</option>
                      <option value="like_new">Like New</option>
                      <option value="very_good">Very Good</option>
                      <option value="good">👍 Good / Normal</option>
                      <option value="fair">Fair</option>
                      <option value="poor">Poor</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="intake-seller">Seller <span className="required">*</span></label>
                    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                      <select
                        id="intake-seller"
                        className="form-select"
                        style={{ flex: 1 }}
                        value={intakeForm.seller_id}
                        onChange={e => setIntakeForm(p => ({ ...p, seller_id: e.target.value }))}
                        required
                      >
                        <option value="">— Select Customer —</option>
                        {customers.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.phone ? `(${c.phone})` : ''}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setQuickAddOpen(true)}
                        style={{ padding: '0 14px' }}
                      >
                        <HiOutlineUserAdd size={18} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="intake-purchase-price">Consignment Credit (NPR)</label>
                    <input
                      id="intake-purchase-price"
                      type="number"
                      step="0.01"
                      className="form-input font-mono"
                      placeholder="Amount to owe seller"
                      value={intakeForm.purchase_price}
                      onChange={e => setIntakeForm(p => ({ ...p, purchase_price: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="intake-sale-price">Selling Price (NPR)</label>
                    <input
                      id="intake-sale-price"
                      type="number"
                      step="0.01"
                      className="form-input font-mono"
                      placeholder="Price for the buyer"
                      value={intakeForm.sale_price}
                      onChange={e => setIntakeForm(p => ({ ...p, sale_price: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="intake-remarks">Defects or Remarks</label>
                  <input
                    id="intake-remarks"
                    className="form-input"
                    placeholder="e.g. Back cover torn, handwritten notes"
                    value={intakeForm.remarks}
                    onChange={e => setIntakeForm(p => ({ ...p, remarks: e.target.value }))}
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: 'var(--space-2)' }}>
                  📥 Intake Used Book
                </button>
              </form>
            </div>
          </div>

          {/* Right column: Success card OR instructions */}
          <div>
            {createdBook ? (
              <div className="card animate-slide-up" style={{
                background: 'linear-gradient(135deg, var(--gray-900) 0%, #1e1b4b 100%)',
                color: '#fff', border: 'none', boxShadow: 'var(--shadow-xl)'
              }}>
                <div className="card-body" style={{ textAlign: 'center', padding: 'var(--space-10) var(--space-6)' }}>
                  <div style={{ color: 'var(--success-400)', fontSize: 72, marginBottom: 'var(--space-4)' }}>
                    <HiOutlineCheckCircle style={{ margin: '0 auto' }} />
                  </div>
                  <h3 style={{ color: '#fff', fontSize: 'var(--font-size-xl)', fontWeight: 800, margin: '0 0 var(--space-4)' }}>
                    Intake Completed!
                  </h3>

                  <div style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1.5px dashed rgba(255,255,255,0.2)',
                    borderRadius: 'var(--radius-xl)',
                    padding: 'var(--space-8) var(--space-4)',
                    margin: 'var(--space-6) 0'
                  }}>
                    <span style={{ display: 'block', fontSize: 'var(--font-size-xs)', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 10 }}>
                      Print ID on Sticker
                    </span>
                    <span style={{ fontSize: 'var(--font-size-4xl)', fontWeight: 900, color: 'var(--success-400)', letterSpacing: 3, fontFamily: 'monospace' }}>
                      {createdBook.book_id}
                    </span>
                  </div>

                  <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--gray-300)', lineHeight: 1.6, margin: '0 0 var(--space-8)' }}>
                    Attach label <strong>{createdBook.book_id}</strong> to the book cover.<br />
                    The seller has been notified via email.
                  </p>

                  <button
                    className="btn btn-secondary w-full"
                    style={{ background: '#fff', color: 'var(--primary-900)', border: 'none', padding: 'var(--space-4)', fontWeight: 700 }}
                    onClick={() => setCreatedBook(null)}
                  >
                    Done & Next Book
                  </button>
                </div>
              </div>
            ) : (
              <div className="card" style={{ background: 'var(--gray-50)', borderStyle: 'dashed' }}>
                <div className="card-header">
                  <h3 className="card-title">Quick Guide</h3>
                </div>
                <div className="card-body" style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  <ol style={{ paddingLeft: 'var(--space-4)', display: 'grid', gap: 'var(--space-3)' }}>
                    <li>Select the <strong>Seller</strong> customer.</li>
                    <li>Enter <strong>Title</strong> & <strong>Publication</strong> carefully.</li>
                    <li>Set the <strong>Consignment Price</strong> (what you'll credit the seller).</li>
                    <li>Generate the unique <strong>Book ID</strong>.</li>
                    <li><strong>Label</strong> the book physically before shelving.</li>
                  </ol>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          TAB 3: LEDGERS & HISTORY
          ───────────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 'var(--space-4)' }}>
            <h3 className="card-title" style={{ flex: 1 }}>Used Books Life History</h3>
            
            <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              {/* Search */}
              <div style={{ position: 'relative', width: 240 }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', display: 'flex' }}>
                  <HiOutlineSearch />
                </span>
                <input
                  type="text"
                  placeholder="ID, Title, Publisher..."
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  value={historySearch}
                  onChange={e => { setHistorySearch(e.target.value); }}
                />
              </div>

              {/* Status Filter */}
              <select
                className="form-select"
                style={{ width: 160 }}
                value={historyStatus}
                onChange={e => { setHistoryStatus(e.target.value); }}
              >
                <option value="">All Statuses</option>
                <option value="available">🟢 Available</option>
                <option value="sold">🔵 Sold</option>
                <option value="void">⚪ Voided</option>
              </select>
            </div>
          </div>

          <div className="card-body" style={{ padding: 0 }}>
            {historyList.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📋</div>
                <h3>No History Found</h3>
                <p>Try adjusting your search or filters.</p>
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Book ID</th>
                      <th>Title & Publisher</th>
                      <th>Seller / Buyer</th>
                      <th className="text-right">Price (Cost/Sale)</th>
                      <th className="text-center">Status</th>
                      {userCan('used_books_void') && <th className="text-center">Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {historyList.map((row) => (
                      <tr key={row.id}>
                        <td className="font-mono font-bold" style={{ color: 'var(--primary-600)' }}>
                          {row.book_id || `#${row.id}`}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{row.title}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{row.publisher} · {row.condition}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: 'var(--font-size-xs)' }}>
                            <span className="text-muted">S:</span> {row.seller?.name || 'Walk-in'}
                          </div>
                          {row.buyer && (
                            <div style={{ fontSize: 'var(--font-size-xs)' }}>
                              <span className="text-muted">B:</span> {row.buyer.name}
                            </div>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="font-mono" style={{ fontSize: 11 }}>C: {formatNPR(row.purchase_price)}</div>
                          {row.status === 'sold' && (
                            <div className="font-mono font-bold" style={{ color: 'var(--success-600)' }}>S: {formatNPR(row.sale_price)}</div>
                          )}
                        </td>
                        <td className="text-center">
                          <span className={`badge ${row.status === 'available' ? 'badge-success' : row.status === 'sold' ? 'badge-primary' : 'badge-gray'}`}>
                            {row.status}
                          </span>
                        </td>
                        {userCan('used_books_void') && (
                          <td className="text-center">
                            {row.status !== 'void' && (
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => openVoidModal(row)}
                                style={{ color: 'var(--danger-600)', padding: 8 }}
                                title="Void record"
                              >
                                <HiOutlineTrash size={18} />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL: CONFIRM FIFO OR DIRECT SELL
          ───────────────────────────────────────────────────────────────────────────── */}
      {sellModalOpen && (
        <div className="modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card animate-slide-up" style={{ width: 480, margin: 'var(--space-4)', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div className="card-header">
              <h3 className="card-title">
                {sellDirectMode ? `Sell copy: ${directBookId}` : 'Sell FIFO book copy'}
              </h3>
            </div>
            <div className="card-body">
              {!sellDirectMode && selectedStock && (
                <div style={{
                  background: 'var(--primary-50)', border: '1px solid var(--primary-200)',
                  borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                  marginBottom: 'var(--space-5)', fontSize: 'var(--font-size-xs)',
                  color: 'var(--primary-800)', lineHeight: 1.6
                }}>
                  📚 Book Title: <strong>{selectedStock.title}</strong><br />
                  🏢 Publication: <strong>{selectedStock.publisher}</strong><br />
                  ⏱️ <strong>FIFO Policy:</strong> The system will automatically select the **oldest copy** matching these details from the inventory stack.
                </div>
              )}

              <form onSubmit={handleSellSubmit}>
                {/* Buyer selection */}
                <div className="form-group">
                  <label className="form-label" htmlFor="sell-buyer">Buyer (Customer) <span className="required">*</span></label>
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <select
                      id="sell-buyer"
                      className="form-select"
                      style={{ flex: 1 }}
                      value={sellForm.buyer_id}
                      onChange={e => setSellForm(p => ({ ...p, buyer_id: e.target.value }))}
                      required
                    >
                      <option value="">— Select Customer —</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.phone ? `(${c.phone})` : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setQuickAddOpen(true)}
                      title="Quick Add Customer"
                      style={{ display: 'flex', padding: '12px' }}
                    >
                      <HiOutlineUserAdd size={18} />
                    </button>
                  </div>
                  {sellForm.buyer_id && (() => {
                    const sel = customers.find(c => String(c.id) === String(sellForm.buyer_id));
                    if (!sel) return null;
                    return sel.email
                      ? <div style={{ marginTop: 4, fontSize: 11, color: 'var(--success-600)' }}>✉ Receipt receipt will be emailed to {sel.email}</div>
                      : <div style={{ marginTop: 4, fontSize: 11, color: 'var(--text-secondary)' }}>ℹ No email on file for {sel.name} (skips email notification)</div>;
                  })()}
                </div>

                {/* Payment Method */}
                <div className="form-group">
                  <label className="form-label">Payment Method</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' }}>
                    {[
                      { value: 'cash', label: '💵 Cash' },
                      { value: 'fonepay', label: '📱 Fonepay' },
                      { value: 'esewa', label: 'eSewa' },
                      { value: 'khalti', label: 'Khalti' },
                      { value: 'credit', label: '📋 Credit (Udhari)' }
                    ].map(pm => (
                      <button
                        key={pm.value} type="button"
                        className={`btn ${sellForm.payment_method === pm.value ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                        onClick={() => setSellForm(p => ({ ...p, payment_method: pm.value, payment_account: pm.value !== 'cash' && pm.value !== 'credit' ? pm.value : '' }))}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment account details for online methods */}
                {['fonepay', 'esewa', 'khalti', 'bank'].includes(sellForm.payment_method) && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="sell-account">Receiving Account</label>
                    <select
                      id="sell-account"
                      className="form-select"
                      value={sellForm.payment_account}
                      onChange={e => setSellForm(p => ({ ...p, payment_account: e.target.value }))}
                    >
                      <option value="">Default Fonepay/Online</option>
                      <option value="Fonepay Settlement">Fonepay Account</option>
                      <option value="eSewa Wallet">eSewa Wallet</option>
                      <option value="Khalti Wallet">Khalti Wallet</option>
                      <option value="Bank Account">Bank Account</option>
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label" htmlFor="sell-remarks">Remarks / Notes</label>
                  <input
                    id="sell-remarks"
                    type="text"
                    className="form-input"
                    placeholder="Optional details"
                    value={sellForm.remarks}
                    onChange={e => setSellForm(p => ({ ...p, remarks: e.target.value }))}
                  />
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setSellModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submittingSell}>
                    {submittingSell ? 'Processing...' : '💳 Process Sale'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL: SALE SUCCESS & BOOK ID RETRIEVAL PROMPT
          ───────────────────────────────────────────────────────────────────────────── */}
      {soldResult && (
        <div className="modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(5px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1001
        }}>
          <div className="card animate-slide-up" style={{
            width: 440, border: 'none', background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
            color: '#fff', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)'
          }}>
            <div className="card-body" style={{ padding: 'var(--space-8) var(--space-6)' }}>
              <div style={{ fontSize: 64, color: 'var(--success-400)', marginBottom: 'var(--space-2)' }}>
                🎉
              </div>
              <h3 style={{ color: '#fff', fontSize: 'var(--font-size-lg)', fontWeight: 700, margin: '0 0 var(--space-4)' }}>
                Used Book Sale Recorded!
              </h3>
              
              <div style={{
                background: 'rgba(255,255,255,0.1)',
                border: '1px dashed rgba(255,255,255,0.25)',
                borderRadius: 'var(--radius-lg)',
                padding: 'var(--space-6) var(--space-4)',
                margin: 'var(--space-5) 0',
                fontFamily: 'monospace'
              }}>
                <span style={{ display: 'block', fontSize: 'var(--font-size-xs)', color: 'var(--gray-300)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
                  Retrieve and Hand Over Book ID
                </span>
                <span style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 800, color: '#4ade80', letterSpacing: 2 }}>
                  {soldResult.book.book_id}
                </span>
              </div>

              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-200)', lineHeight: 1.6, textAlign: 'left', background: 'rgba(0,0,0,0.15)', borderRadius: 'var(--radius-md)', padding: 'var(--space-4)', margin: 'var(--space-5) 0' }}>
                📖 <strong>Title:</strong> {soldResult.book.title}<br />
                🏢 <strong>Publication:</strong> {soldResult.book.publisher}<br />
                👤 <strong>Seller:</strong> {soldResult.book.seller?.name || 'Walk-in'} (Credited: {formatNPR(soldResult.book.purchase_price)})<br />
                👤 <strong>Buyer:</strong> {soldResult.book.buyer?.name || 'Walk-in'} (Paid: {formatNPR(soldResult.book.sale_price)})
              </div>

              <button
                className="btn btn-secondary w-full"
                style={{ background: '#fff', color: '#166534', border: 'none', fontWeight: 700 }}
                onClick={() => setSoldResult(null)}
              >
                Okay, I have retrieved the book
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL: QUICK ADD CUSTOMER
          ───────────────────────────────────────────────────────────────────────────── */}
      {quickAddOpen && (
        <div className="modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(3px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100
        }}>
          <div className="card animate-slide-up" style={{ width: 400, margin: 'var(--space-4)', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div className="card-header">
              <h3 className="card-title">🆕 Quick Add Customer</h3>
            </div>
            <div className="card-body">
              <form onSubmit={handleQuickCustomerSubmit}>
                <div className="form-group">
                  <label className="form-label" htmlFor="quick-name">Name <span className="required">*</span></label>
                  <input
                    id="quick-name"
                    type="text"
                    className="form-input"
                    placeholder="Full name"
                    value={quickAddForm.name}
                    onChange={e => setQuickAddForm(p => ({ ...p, name: e.target.value }))}
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="quick-phone">Phone Number</label>
                  <input
                    id="quick-phone"
                    type="text"
                    className="form-input"
                    placeholder="Mobile number"
                    value={quickAddForm.phone}
                    onChange={e => setQuickAddForm(p => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="quick-email">Email Address</label>
                  <input
                    id="quick-email"
                    type="email"
                    className="form-input"
                    placeholder="For notifications and statements"
                    value={quickAddForm.email}
                    onChange={e => setQuickAddForm(p => ({ ...p, email: e.target.value }))}
                  />
                  <div className="form-hint">Statements and Used Book notifications will be sent here automatically.</div>
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setQuickAddOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submittingQuickCustomer}>
                    {submittingQuickCustomer ? 'Creating...' : '💾 Add Customer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL: VOID BOOK RECORD
          ───────────────────────────────────────────────────────────────────────────── */}
      {voidModalOpen && voidingBook && (
        <div className="modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(3px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100
        }}>
          <div className="card animate-slide-up" style={{ width: 420, margin: 'var(--space-4)', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div className="card-header">
              <h3 className="card-title">⚠️ Void Book Record</h3>
            </div>
            <div className="card-body">
              <div style={{
                background: 'var(--danger-50)', border: '1px solid var(--danger-200)',
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                marginBottom: 'var(--space-4)', fontSize: 'var(--font-size-xs)',
                color: 'var(--danger-800)', lineHeight: 1.6
              }}>
                Book ID: <strong>{voidingBook.book_id}</strong><br />
                Title: <strong>{voidingBook.title}</strong><br />
                {voidingBook.status === 'sold' 
                  ? '🚨 WARNING: Voiding a sold book will void BOTH the customer sale transaction AND the seller credit transaction. The book will return to "Available" stock.'
                  : '🚨 WARNING: Voiding an available book will cancel the intake. The book status will set to "Void".'}
              </div>

              <form onSubmit={handleVoidSubmit}>
                <div className="form-group">
                  <label className="form-label" htmlFor="void-reason">Reason to Void <span className="required">*</span></label>
                  <input
                    id="void-reason"
                    type="text"
                    className="form-input"
                    placeholder="Enter short explanation"
                    value={voidReason}
                    onChange={e => setVoidReason(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end', marginTop: 'var(--space-4)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setVoidModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger" disabled={!voidReason.trim()}>
                    Confirm Void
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
