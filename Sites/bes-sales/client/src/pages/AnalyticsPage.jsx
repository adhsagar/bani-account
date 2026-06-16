import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { reportAPI, dailyPeriodAPI } from '../api';
import { hasMinRole } from '../utils/permissions';
import PrivacyToggle, { HiddenValue, useFinancialVisibility } from '../components/PrivacyToggle';
import toast from 'react-hot-toast';
import {
  HiOutlineCurrencyDollar, HiOutlineCash, HiOutlineTrendingUp,
  HiOutlineCreditCard, HiOutlineReceiptTax, HiOutlineShoppingCart,
  HiOutlineUsers, HiOutlineTruck, HiOutlineExclamationCircle,
  HiOutlineLockClosed
} from 'react-icons/hi';

function formatNPR(amount) {
  return new Intl.NumberFormat('en-NP', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount || 0);
}

// ── SVG Donut Chart Component ──
function DonutChart({ segments, total }) {
  const radius = 60;
  const strokeWidth = 16;
  const cx = 80;
  const cy = 80;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercentage = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-6)', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: '160px', height: '160px' }}>
        <svg width="160" height="160" viewBox="0 0 160 160">
          <circle cx={cx} cy={cy} r={radius} fill="transparent" stroke="var(--gray-100)" strokeWidth={strokeWidth} />
          {segments.map((seg, i) => {
            const percentage = total > 0 ? seg.value / total : 0;
            const strokeLength = percentage * circumference;
            const strokeOffset = circumference - (percentage * circumference) + (accumulatedPercentage * circumference);
            accumulatedPercentage -= percentage;

            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${strokeLength} ${circumference}`}
                strokeDashoffset={strokeOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                style={{ transition: 'stroke-dashoffset 0.5s ease-out' }}
              />
            );
          })}
        </svg>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          width: '90px'
        }}>
          <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>Total</div>
          <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-primary)', wordBreak: 'break-all' }}>
            NPR <HiddenValue type="system" value={formatNPR(total)} />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {segments.map((seg, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: seg.color }}></span>
            <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>
              {seg.label}: <span style={{ color: 'var(--text-primary)' }}>NPR {formatNPR(seg.value)}</span> ({total > 0 ? ((seg.value / total) * 100).toFixed(1) : 0}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SVG Line Chart Component with Floating Tooltip ──
function LineChart({ data }) {
  const [hoveredPoint, setHoveredPoint] = useState(null);

  if (!data || data.length === 0) {
    return <div className="empty-state">No trend data to plot</div>;
  }

  const width = 600;
  const height = 280;
  const paddingLeft = 55;
  const paddingRight = 20;
  const paddingTop = 25;
  const paddingBottom = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxVal = Math.max(...data.map(d => Math.max(d.sales, d.expenses)), 1000);
  const roundedMaxVal = Math.ceil(maxVal / 500) * 500;

  // Generate SVG coordinates
  const points = data.map((d, i) => {
    const x = paddingLeft + (data.length > 1 ? (i * chartWidth) / (data.length - 1) : chartWidth / 2);
    const ySales = height - paddingBottom - (d.sales * chartHeight) / roundedMaxVal;
    const yExpenses = height - paddingBottom - (d.expenses * chartHeight) / roundedMaxVal;
    return { ...d, x, ySales, yExpenses, index: i };
  });

  // SVG path definitions
  const salesPath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.ySales}`).join(' ');
  const expensesPath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yExpenses}`).join(' ');

  // Gradient fill area
  const salesAreaPath = points.length > 0 ? `${salesPath} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z` : '';
  const expensesAreaPath = points.length > 0 ? `${expensesPath} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z` : '';

  // Axis grid values
  const yGridTicks = [0, roundedMaxVal * 0.25, roundedMaxVal * 0.5, roundedMaxVal * 0.75, roundedMaxVal];

  return (
    <div style={{ position: 'relative', width: '100%', overflowX: 'auto' }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" style={{ minWidth: '550px' }}>
        <defs>
          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary-500)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--primary-500)" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="expensesGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--danger-500)" stopOpacity="0.15" />
            <stop offset="100%" stopColor="var(--danger-500)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yGridTicks.map((val, i) => {
          const y = height - paddingBottom - (val * chartHeight) / roundedMaxVal;
          return (
            <g key={i}>
              <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--gray-100)" strokeWidth="1" strokeDasharray="4 4" />
              <text x={paddingLeft - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)" fontWeight="600">
                {formatNPR(val)}
              </text>
            </g>
          );
        })}

        {/* X axis labels */}
        {points.map((p, i) => {
          // Show every label, or skip every other label if dataset is large
          if (data.length > 10 && i % 2 !== 0) return null;
          const displayDate = p.date.substring(5); // MM-DD
          return (
            <text key={i} x={p.x} y={height - paddingBottom + 18} textAnchor="middle" fontSize="10" fill="var(--text-secondary)" fontWeight="600">
              {displayDate}
            </text>
          );
        })}

        {/* Area paths */}
        <path d={salesAreaPath} fill="url(#salesGrad)" />
        <path d={expensesAreaPath} fill="url(#expensesGrad)" />

        {/* Line paths */}
        <path d={salesPath} fill="none" stroke="var(--primary-500)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d={expensesPath} fill="none" stroke="var(--danger-500)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Points & Interactive Zones */}
        {points.map((p, i) => (
          <g key={i}>
            {/* Sales node */}
            <circle cx={p.x} cy={p.ySales} r="4" fill="white" stroke="var(--primary-600)" strokeWidth="2" />
            {/* Expenses node */}
            <circle cx={p.x} cy={p.yExpenses} r="4" fill="white" stroke="var(--danger-500)" strokeWidth="2" />

            {/* Hover area trigger */}
            <rect
              x={p.x - chartWidth / (data.length * 2)}
              y={paddingTop}
              width={chartWidth / (data.length - 1 || 1)}
              height={chartHeight}
              fill="transparent"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredPoint(p)}
              onMouseLeave={() => setHoveredPoint(null)}
            />
          </g>
        ))}
      </svg>

      {/* Floating interactive tooltip */}
      {hoveredPoint && (
        <div style={{
          position: 'absolute',
          top: `${hoveredPoint.ySales - 65 < 10 ? 10 : hoveredPoint.ySales - 65}px`,
          left: `${hoveredPoint.x + 10}px`,
          background: 'var(--gray-900)',
          color: 'white',
          padding: 'var(--space-2) var(--space-3)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          fontSize: 'var(--font-size-xs)',
          zIndex: 10,
          pointerEvents: 'none',
          border: '1px solid rgba(255,255,255,0.1)'
        }}>
          <div style={{ fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.2)', paddingBottom: '2px', marginBottom: '4px' }}>
            Date: {hoveredPoint.date}
          </div>
          <div>📈 Sales: <strong style={{ color: '#60a5fa' }}>NPR {formatNPR(hoveredPoint.sales)}</strong></div>
          <div>📉 Expenses: <strong style={{ color: '#f87171' }}>NPR {formatNPR(hoveredPoint.expenses)}</strong></div>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.2)', marginTop: '4px', paddingTop: '2px', fontWeight: 600 }}>
            Profit: <span style={{ color: hoveredPoint.sales - hoveredPoint.expenses >= 0 ? '#4ade80' : '#f87171' }}>
              NPR {formatNPR(hoveredPoint.sales - hoveredPoint.expenses)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  useFinancialVisibility();
  const [searchParams, setSearchParams] = useSearchParams();

  // Tabs: daily | historical | trends
  const activeTab = searchParams.get('tab') || 'daily';

  // State: Today's Metrics
  const [todayData, setTodayData] = useState(null);
  const [todayPeriod, setTodayPeriod] = useState(null);

  // State: Range Queries (Historical + Visual Charts)
  const [reportType, setReportType] = useState('daily'); // daily | range
  const [histDate, setHistDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [historicalData, setHistoricalData] = useState(null);

  // State: Trends Tab Specifics
  const [trendStart, setTrendStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [trendEnd, setTrendEnd] = useState(new Date().toISOString().split('T')[0]);
  const [trendData, setTrendData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [rangeLoading, setRangeLoading] = useState(false);

  useEffect(() => {
    loadTodayOverview();
  }, []);

  useEffect(() => {
    if (activeTab === 'trends' && hasMinRole(user?.role, 'accountant')) {
      loadTrends();
    }
  }, [activeTab, trendStart, trendEnd]);

  useEffect(() => {
    if (activeTab === 'historical' && reportType === 'daily' && hasMinRole(user?.role, 'accountant')) {
      loadDailyHistoricalReport();
    }
  }, [activeTab, histDate, reportType]);

  async function loadTodayOverview() {
    try {
      const [dashRes, periodRes] = await Promise.all([
        reportAPI.getDashboard(),
        dailyPeriodAPI.getToday()
      ]);
      setTodayData(dashRes.data);
      setTodayPeriod(periodRes.data);
    } catch (err) {
      console.error('Analytics load error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadDailyHistoricalReport() {
    setRangeLoading(true);
    try {
      const res = await reportAPI.getDaily(histDate);
      setHistoricalData(res.data);
    } catch {
      toast.error('Failed to load daily historical report');
    } finally {
      setRangeLoading(false);
    }
  }

  async function handleRangeSubmit(e) {
    e.preventDefault();
    if (!startDate || !endDate) {
      toast.error('Please select both start and end dates');
      return;
    }
    setRangeLoading(true);
    try {
      const res = await reportAPI.getRange(startDate, endDate);
      setHistoricalData(res.data);
    } catch {
      toast.error('Failed to load range report');
    } finally {
      setRangeLoading(false);
    }
  }

  async function loadTrends() {
    setRangeLoading(true);
    try {
      const res = await reportAPI.getRange(trendStart, trendEnd);
      setTrendData(res.data);
    } catch (err) {
      console.error('Failed to load chart trends:', err);
    } finally {
      setRangeLoading(false);
    }
  }

  function handleTabChange(tabName) {
    setSearchParams({ tab: tabName });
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

  if (loading) {
    return <div className="loading-spinner"><div className="spinner"></div></div>;
  }

  const periodStatus = todayPeriod?.status || todayData?.period_status || 'not_opened';

  // Role verification helper
  const isAccountant = hasMinRole(user?.role, 'accountant');

  // Donut segment variables
  const donutSegments = todayData?.income ? [
    { label: 'Sales', value: todayData.income.shopSales, color: 'var(--primary-500)' },
    { label: 'eSewa fee', value: todayData.income.esewaFee, color: 'var(--success-500)' },
    { label: 'Recharges', value: todayData.income.rechargeFee, color: 'var(--warning-500)' },
    { label: 'Exchanges', value: todayData.income.exchangeFee, color: '#8b5cf6' }
  ] : [];

  return (
    <div className="animate-slide-up print-container">
      {/* Header */}
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-description">Business performance summary, audits, and visual performance curves</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <PrivacyToggle />
          {activeTab === 'historical' && isAccountant && (
            <button className="btn btn-secondary" onClick={handlePrint}>Print Summary</button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs no-print">
        <button className={`tab ${activeTab === 'daily' ? 'active' : ''}`} onClick={() => handleTabChange('daily')}>
          Today's Overview
        </button>
        <button className={`tab ${activeTab === 'historical' ? 'active' : ''}`} onClick={() => handleTabChange('historical')}>
          Historical Logs
        </button>
        <button className={`tab ${activeTab === 'trends' ? 'active' : ''}`} onClick={() => handleTabChange('trends')}>
          Visual Trends
        </button>
      </div>

      {/* ────────────────── TAB 1: TODAY'S OVERVIEW ────────────────── */}
      {activeTab === 'daily' && (
        <div>
          {periodStatus === 'not_opened' && (
            <div style={{
              background: 'var(--warning-50)',
              border: '1px solid var(--warning-500)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4) var(--space-5)',
              marginBottom: 'var(--space-6)',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)'
            }}>
              <HiOutlineExclamationCircle style={{ fontSize: '1.5rem', color: 'var(--warning-600)' }} />
              <div>
                <strong>Session is closed or not opened yet.</strong>{' '}
                <Link to="/daily" style={{ color: 'var(--primary-600)', fontWeight: 600 }}>
                  Go to Daily Opening/Closing →
                </Link>
              </div>
            </div>
          )}

          {/* Stats Cards */}
          <div className="stats-grid">
            <div className="stat-card primary">
              <div className="stat-card-icon"><HiOutlineCurrencyDollar /></div>
              <div className="stat-card-label">Today's Sales</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.sales?.total)} />
              </div>
            </div>

            <div className="stat-card accent">
              <div className="stat-card-icon"><HiOutlineTrendingUp /></div>
              <div className="stat-card-label">Real Income</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.income?.total)} />
              </div>
            </div>

            <div className="stat-card success">
              <div className="stat-card-icon"><HiOutlineCash /></div>
              <div className="stat-card-label">Counter Cash</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.balances?.['Counter Cash'])} />
              </div>
            </div>

            <div className="stat-card primary">
              <div className="stat-card-icon"><HiOutlineCreditCard /></div>
              <div className="stat-card-label">Online Collection</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.sales?.online)} />
              </div>
            </div>

            <div className="stat-card warning">
              <div className="stat-card-icon"><HiOutlineReceiptTax /></div>
              <div className="stat-card-label">Credit Sales</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.sales?.credit)} />
              </div>
            </div>

            <div className="stat-card danger">
              <div className="stat-card-icon"><HiOutlineShoppingCart /></div>
              <div className="stat-card-label">Expenses Today</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.cash_out)} />
              </div>
            </div>

            <div className="stat-card warning">
              <div className="stat-card-icon"><HiOutlineUsers /></div>
              <div className="stat-card-label">Customer Receivable</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.customer_receivable)} />
              </div>
            </div>

            <div className="stat-card danger">
              <div className="stat-card-icon"><HiOutlineTruck /></div>
              <div className="stat-card-label">Supplier Payable</div>
              <div className="stat-card-value">
                <span className="currency">NPR</span>
                <HiddenValue type="system" value={formatNPR(todayData?.supplier_payable)} />
              </div>
            </div>
          </div>

          {/* Today's Income Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)', marginTop: 'var(--space-6)' }}>
            {/* Table */}
            {todayData?.income && (
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">Today's Income Breakdown</h3>
                </div>
                <div className="card-body" style={{ padding: 0 }}>
                  <div className="table-container" style={{ border: 'none' }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Source</th>
                          <th className="text-right">Amount (NPR)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Shop Sales (Cash + Online + Credit)</td>
                          <td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(todayData.income.shopSales)} /></td>
                        </tr>
                        <tr>
                          <td>eSewa Load Service Fee</td>
                          <td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(todayData.income.esewaFee)} /></td>
                        </tr>
                        <tr>
                          <td>Mobile Recharge Commission</td>
                          <td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(todayData.income.rechargeFee)} /></td>
                        </tr>
                        <tr>
                          <td>Cash Exchange Service Fee</td>
                          <td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(todayData.income.exchangeFee)} /></td>
                        </tr>
                        <tr style={{ fontWeight: 700, background: 'var(--primary-50)' }}>
                          <td>Total Real Income</td>
                          <td className="text-right font-mono" style={{ color: 'var(--primary-600)' }}>
                            <HiddenValue type="system" value={formatNPR(todayData.income.total)} />
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Income Donut visual representation */}
            {todayData?.income && (
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">Income Distribution</h3>
                </div>
                <div className="card-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <DonutChart segments={donutSegments} total={todayData.income.total} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ────────────────── TAB 2: HISTORICAL LOGS ────────────────── */}
      {activeTab === 'historical' && (
        <div>
          {!isAccountant ? (
            /* Restricted state card overlay */
            <div className="empty-state" style={{ marginTop: '5vh' }}>
              <div style={{ fontSize: '3.5rem', color: 'var(--warning-500)', marginBottom: 'var(--space-4)' }}><HiOutlineLockClosed /></div>
              <h3>Accountant Access Restricted</h3>
              <p>Historical summaries, log audits, and spreadsheets are locked for your security context.<br />
                 Please log in as an Accountant or Store Manager to perform closing validations.</p>
            </div>
          ) : (
            <div>
              {/* Filter Options */}
              <div className="card no-print" style={{ marginBottom: 'var(--space-6)' }}>
                <div className="card-body">
                  <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Report View</label>
                      <select className="form-select" value={reportType} onChange={(e) => { setReportType(e.target.value); setHistoricalData(null); }}>
                        <option value="daily">Daily Log Summary</option>
                        <option value="range">Custom Date Range</option>
                      </select>
                    </div>

                    {reportType === 'daily' ? (
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Select Date</label>
                        <input className="form-input" type="date" value={histDate} onChange={(e) => setHistDate(e.target.value)} />
                      </div>
                    ) : (
                      <form onSubmit={handleRangeSubmit} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-end', flexWrap: 'wrap' }}>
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

              {rangeLoading ? <div className="loading-spinner"><div className="spinner"></div></div> : !historicalData ? (
                <div className="empty-state">📋<h3>No report generated</h3><p>Choose date filters above to view financial logs.</p></div>
              ) : reportType === 'daily' ? (
                /* Daily Report UI */
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
                  <div className="card">
                    <div className="card-header">
                      <h3 className="card-title">Daily Closing Status ({historicalData.date})</h3>
                    </div>
                    <div className="card-body">
                      <div className="stats-grid" style={{ marginBottom: 'var(--space-4)' }}>
                        <div className="stat-card primary">
                          <div className="stat-card-label">Opening Cash</div>
                          <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(historicalData.period?.opening_cash)} /></div>
                        </div>
                        <div className="stat-card success">
                          <div className="stat-card-label">Closing Actual Cash</div>
                          <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(historicalData.period?.actual_cash)} /></div>
                        </div>
                        <div className="stat-card warning">
                          <div className="stat-card-label">Mismatch Difference</div>
                          <div className="stat-card-value" style={{ color: parseFloat(historicalData.period?.difference) !== 0 ? 'var(--warning-600)' : undefined }}>
                            NPR <HiddenValue type="system" value={formatNPR(historicalData.period?.difference)} />
                          </div>
                        </div>
                      </div>
                      {historicalData.period?.mismatch_reason && (
                        <div style={{ background: 'var(--warning-50)', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)', border: '1px solid var(--warning-200)' }}>
                          <strong>Mismatch Reason:</strong> {historicalData.period.mismatch_reason}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
                    {/* Cash Flow Summary */}
                    <div className="card">
                      <div className="card-header"><h3 className="card-title">Cash Movement Summary</h3></div>
                      <div className="card-body" style={{ padding: 0 }}>
                        <div className="table-container" style={{ border: 'none' }}>
                          <table>
                            <tbody>
                              <tr style={{ fontWeight: 700, background: 'var(--success-50)' }}><td>Total Cash Inflow</td><td className="text-right font-mono text-success">NPR <HiddenValue type="system" value={formatNPR(historicalData.cashIn)} /></td></tr>
                              <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Cash Sales</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.cashIn?.sales)} /></td></tr>
                              <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Customer Payments (Cash)</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.cashIn?.customerPayments)} /></td></tr>
                              <tr><td style={{ paddingLeft: 'var(--space-6)' }}>eSewa / Mobile Recharge Collection</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.cashIn?.serviceCollections)} /></td></tr>
                              <tr style={{ fontWeight: 700, background: 'var(--danger-50)' }}><td>Total Cash Outflow</td><td className="text-right font-mono text-danger">NPR <HiddenValue type="system" value={formatNPR(historicalData.cashOut)} /></td></tr>
                              <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Cash Expenses</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.cashOut?.expenses)} /></td></tr>
                              <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Supplier Payments (Cash)</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.cashOut?.supplierPayments)} /></td></tr>
                              <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Cash Swaps Given</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.cashOut?.cashExchange)} /></td></tr>
                              <tr><td style={{ paddingLeft: 'var(--space-6)' }}>Bank / Sahakari Deposits</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.cashOut?.deposits)} /></td></tr>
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
                              <tr><td>Shop Sales (Cash + Online + Credit)</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.income?.shopSales)} /></td></tr>
                              <tr><td>eSewa Load Commission</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.income?.esewaFee)} /></td></tr>
                              <tr><td>Mobile Recharge Commission</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.income?.rechargeFee)} /></td></tr>
                              <tr><td>Cash Exchange Charges</td><td className="text-right font-mono"><HiddenValue type="system" value={formatNPR(historicalData.summary?.income?.exchangeFee)} /></td></tr>
                              <tr style={{ fontWeight: 700, background: 'var(--primary-50)' }}><td>Total Net Earned Income</td><td className="text-right font-mono" style={{ color: 'var(--primary-600)' }}>NPR <HiddenValue type="system" value={formatNPR(historicalData.summary?.income?.total)} /></td></tr>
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
                            {historicalData.transactions?.map(t => (
                              <tr key={t.id}>
                                <td className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                                  {new Date(t.created_at || t.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                                </td>
                                <td className="font-bold">{transactionTypeLabels[t.type] || t.type}</td>
                                <td>{t.customer?.name || t.supplier?.name || t.reference || '—'}</td>
                                <td className="text-right font-mono font-bold"><HiddenValue type="system" value={formatNPR(t.amount)} /></td>
                              </tr>
                            ))}
                            {historicalData.transactions?.length === 0 && (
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
                      <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(historicalData.totals?.sales)} /></div>
                    </div>
                    <div className="stat-card success">
                      <div className="stat-card-label">Total Real Income (Sales + Fees)</div>
                      <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(historicalData.totals?.real_income)} /></div>
                    </div>
                    <div className="stat-card danger">
                      <div className="stat-card-label">Total Shop Expenses</div>
                      <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(historicalData.totals?.expenses)} /></div>
                    </div>
                    <div className="stat-card warning">
                      <div className="stat-card-label">Supplier Purchases</div>
                      <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(historicalData.totals?.purchases)} /></div>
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
                            {Object.entries(historicalData.summary || {}).map(([type, stats]) => (
                              <tr key={type}>
                                <td className="font-bold">{transactionTypeLabels[type] || type}</td>
                                <td className="text-right font-mono">{stats.count}</td>
                                <td className="text-right font-mono font-bold">NPR <HiddenValue type="system" value={formatNPR(stats.total)} /></td>
                              </tr>
                            ))}
                            {Object.keys(historicalData.summary || {}).length === 0 && (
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
          )}
        </div>
      )}

      {/* ────────────────── TAB 3: VISUAL TRENDS ────────────────── */}
      {activeTab === 'trends' && (
        <div>
          {!isAccountant ? (
            /* Restricted state card overlay */
            <div className="empty-state" style={{ marginTop: '5vh' }}>
              <div style={{ fontSize: '3.5rem', color: 'var(--warning-500)', marginBottom: 'var(--space-4)' }}><HiOutlineLockClosed /></div>
              <h3>Accountant Access Restricted</h3>
              <p>Visual sales graphs, expense indices, and profit margins are locked for your security context.<br />
                 Please log in as an Accountant or Store Manager to view visual trends.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              {/* Trends Range Selector */}
              <div className="card no-print">
                <div className="card-body">
                  <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Trend Start Date</label>
                      <input className="form-input" type="date" value={trendStart} onChange={(e) => setTrendStart(e.target.value)} />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Trend End Date</label>
                      <input className="form-input" type="date" value={trendEnd} onChange={(e) => setTrendEnd(e.target.value)} />
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() - 7);
                        setTrendStart(d.toISOString().split('T')[0]);
                        setTrendEnd(new Date().toISOString().split('T')[0]);
                      }}>7 Days</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() - 30);
                        setTrendStart(d.toISOString().split('T')[0]);
                        setTrendEnd(new Date().toISOString().split('T')[0]);
                      }}>30 Days</button>
                    </div>
                  </div>
                </div>
              </div>

              {rangeLoading ? <div className="loading-spinner"><div className="spinner"></div></div> : trendData ? (
                <>
                  {/* Aggregated Range Cards */}
                  <div className="stats-grid">
                    <div className="stat-card primary">
                      <div className="stat-card-label">Range Sales</div>
                      <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(trendData.totals?.sales)} /></div>
                    </div>
                    <div className="stat-card accent">
                      <div className="stat-card-label">Range Net Income</div>
                      <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(trendData.totals?.real_income)} /></div>
                    </div>
                    <div className="stat-card danger">
                      <div className="stat-card-label">Range Expenses</div>
                      <div className="stat-card-value">NPR <HiddenValue type="system" value={formatNPR(trendData.totals?.expenses)} /></div>
                    </div>
                    <div className="stat-card success">
                      <div className="stat-card-label">Range Profit</div>
                      <div className="stat-card-value" style={{ color: (trendData.totals?.real_income - trendData.totals?.expenses) >= 0 ? 'var(--success-600)' : 'var(--danger-600)' }}>
                        NPR <HiddenValue type="system" value={formatNPR(trendData.totals?.real_income - trendData.totals?.expenses)} />
                      </div>
                    </div>
                  </div>

                  {/* SVG Trend Graph */}
                  <div className="card">
                    <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 className="card-title">Daily Sales vs Expenses Curve</h3>
                      <div style={{ display: 'flex', gap: 'var(--space-3)', fontSize: 'var(--font-size-xs)', fontWeight: 700 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ width: '12px', height: '3px', background: 'var(--primary-500)', display: 'inline-block', borderRadius: '2px' }}></span> Sales
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ width: '12px', height: '3px', background: 'var(--danger-500)', display: 'inline-block', borderRadius: '2px' }}></span> Expenses
                        </span>
                      </div>
                    </div>
                    <div className="card-body">
                      {trendData.dailyBreakdown?.length > 0 ? (
                        <LineChart data={trendData.dailyBreakdown} />
                      ) : (
                        <div className="empty-state">No transaction breakdown logs found within this date selection.</div>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="empty-state">📈<h3>Select a Date Range</h3><p>Choose filters above to load the visual trend chart dashboard.</p></div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
