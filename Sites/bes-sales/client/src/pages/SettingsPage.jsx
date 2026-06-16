import { useState, useEffect } from 'react';
import { settingsAPI } from '../api';
import toast from 'react-hot-toast';
import {
  HiOutlineMail, HiOutlineCheckCircle, HiOutlineEye, HiOutlineEyeOff,
  HiOutlineOfficeBuilding, HiOutlineBell, HiOutlineShieldCheck, HiOutlineBookOpen
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';

// ── Toggle row component ──────────────────────────────────────────────────
function ToggleRow({ id, label, description, checked, onChange, disabled }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
      padding: 'var(--space-4) 0',
      borderBottom: '1px solid var(--gray-100)',
      gap: 'var(--space-4)',
      opacity: disabled ? 0.5 : 1,
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)', color: 'var(--text-primary)', marginBottom: 2 }}>{label}</div>
        {description && (
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{description}</div>
        )}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', cursor: disabled ? 'not-allowed' : 'pointer', flexShrink: 0 }}>
        <input
          id={id} type="checkbox" checked={!!checked} onChange={onChange} disabled={disabled}
          style={{ display: 'none' }}
        />
        <div style={{
          width: 44, height: 24, borderRadius: 12,
          background: checked ? 'var(--primary-600)' : 'var(--gray-300)',
          position: 'relative', transition: 'background 0.2s',
          cursor: disabled ? 'not-allowed' : 'pointer'
        }}>
          <div style={{
            position: 'absolute', top: 3, left: checked ? 23 : 3,
            width: 18, height: 18, borderRadius: '50%', background: '#fff',
            transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.2)'
          }} />
        </div>
      </label>
    </div>
  );
}

function buildSettingsPayload(settings) {
  const payload = {
    ...settings,
    smtp_enabled: String(settings.smtp_enabled),
    notify_admin_on_sale: String(settings.notify_admin_on_sale),
    notify_customer_on_credit: String(settings.notify_customer_on_credit),
    notify_customer_on_payment: String(settings.notify_customer_on_payment),
    notify_used_book_seller_on_intake: String(settings.notify_used_book_seller_on_intake),
    notify_used_book_seller_on_sale: String(settings.notify_used_book_seller_on_sale),
    notify_used_book_buyer_on_sale: String(settings.notify_used_book_buyer_on_sale),
  };
  delete payload.smtp_pass_configured;
  if (!payload.smtp_pass) delete payload.smtp_pass;
  return payload;
}

// ─────────────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { userCan } = useAuth();

  const [settings, setSettings] = useState({
    // Shop
    shop_name: '', shop_address: '', shop_phone: '',
    currency: 'NPR', fiscal_year_start: '07-16',
    // SMTP infrastructure
    smtp_enabled: false,
    smtp_host: '', smtp_port: '587',
    smtp_user: '', smtp_pass: '', smtp_pass_configured: false,
    smtp_from_name: '', smtp_from_email: '',
    // Notification channels
    notify_admin_on_sale:       false,
    notify_admin_email:         '',
    notify_customer_on_credit:  true,
    notify_customer_on_payment: true,
    notify_used_book_seller_on_intake: true,
    notify_used_book_seller_on_sale:   true,
    notify_used_book_buyer_on_sale:    true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [showPass, setShowPass] = useState(false);

  useEffect(() => { loadSettings(); }, []);

  async function loadSettings() {
    try {
      const res = await settingsAPI.get();
      setSettings(prev => ({
        ...prev,
        ...res.data,
        smtp_pass: '',
        smtp_pass_configured: !!res.data.smtp_pass_configured,
        smtp_enabled:              res.data.smtp_enabled              === true || res.data.smtp_enabled              === 'true',
        notify_admin_on_sale:      res.data.notify_admin_on_sale      === true || res.data.notify_admin_on_sale      === 'true',
        notify_customer_on_credit: res.data.notify_customer_on_credit === true || res.data.notify_customer_on_credit !== 'false',
        notify_customer_on_payment:res.data.notify_customer_on_payment=== true || res.data.notify_customer_on_payment!== 'false',
        notify_used_book_seller_on_intake: res.data.notify_used_book_seller_on_intake === true || res.data.notify_used_book_seller_on_intake !== 'false',
        notify_used_book_seller_on_sale:   res.data.notify_used_book_seller_on_sale   === true || res.data.notify_used_book_seller_on_sale   !== 'false',
        notify_used_book_buyer_on_sale:    res.data.notify_used_book_buyer_on_sale    === true || res.data.notify_used_book_buyer_on_sale    !== 'false',
      }));
    } catch {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = buildSettingsPayload(settings);
      const savedPassword = !!payload.smtp_pass;

      await settingsAPI.update(payload);
      if (savedPassword) {
        setSettings(prev => ({ ...prev, smtp_pass: '', smtp_pass_configured: true }));
      }
      toast.success('Settings saved!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestSmtp() {
    setTestingSmtp(true);
    try {
      const res = await settingsAPI.testSmtp(buildSettingsPayload(settings));
      toast.success(res.data.message || 'SMTP connection successful!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'SMTP test failed');
    } finally {
      setTestingSmtp(false);
    }
  }

  const set = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setSettings(p => ({ ...p, [key]: val }));
  };

  const smtpConfigured = settings.smtp_host && settings.smtp_user && (settings.smtp_pass || settings.smtp_pass_configured);
  const smtpReady = settings.smtp_enabled && smtpConfigured;

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;

  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-description">Shop profile, email infrastructure, and notification controls</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 'var(--space-6)', maxWidth: 720 }}>

        {/* ── Shop Profile ─────────────────────────────────────────── */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <HiOutlineOfficeBuilding /> Shop Profile
            </h3>
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label" htmlFor="shop-name">Shop Name <span className="required">*</span></label>
              <input id="shop-name" className="form-input" value={settings.shop_name} onChange={set('shop_name')} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="shop-address">Address</label>
              <input id="shop-address" className="form-input" value={settings.shop_address} onChange={set('shop_address')} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="shop-phone">Phone</label>
                <input id="shop-phone" className="form-input" value={settings.shop_phone} onChange={set('shop_phone')} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="fiscal-year">Fiscal Year Start</label>
                <input id="fiscal-year" className="form-input" value={settings.fiscal_year_start} onChange={set('fiscal_year_start')} placeholder="MM-DD" />
              </div>
            </div>
          </div>
        </div>

        {/* ── SMTP Infrastructure — Owner only ─────────────────────── */}
        {userCan('settings_smtp') && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <HiOutlineMail /> Email Infrastructure (SMTP)
              </h3>
              <span style={{
                fontSize: 11, fontWeight: 600, padding: '3px 8px',
                borderRadius: 6,
                background: smtpReady ? 'var(--success-100)' : 'var(--gray-100)',
                color: smtpReady ? 'var(--success-700)' : 'var(--text-secondary)'
              }}>
                {smtpReady ? '● Active' : '○ Inactive'}
              </span>
            </div>
            <div className="card-body">
              <div style={{
                background: 'var(--gray-50)', border: '1px solid var(--gray-200)',
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                marginBottom: 'var(--space-4)', fontSize: 'var(--font-size-xs)',
                color: 'var(--text-secondary)', lineHeight: 1.6
              }}>
                This configures the outgoing mail server used for <strong>all</strong> email notifications.
                Without this, no emails are sent regardless of the notification toggles below.
                For Gmail, use <code>smtp.gmail.com</code> port <code>587</code> with a{' '}
                <a href="https://support.google.com/accounts/answer/185833" target="_blank" rel="noreferrer"
                  style={{ color: 'var(--primary-600)' }}>Gmail App Password</a> — not your account password.
              </div>

              <ToggleRow
                id="smtp-enabled"
                label="Enable email sending"
                description="Master switch — disabling this stops ALL outgoing emails instantly."
                checked={settings.smtp_enabled}
                onChange={set('smtp_enabled')}
              />

              {settings.smtp_enabled && (
                <div style={{ marginTop: 'var(--space-4)', display: 'grid', gap: 'var(--space-4)' }}>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="smtp-host">SMTP Host</label>
                      <input id="smtp-host" className="form-input" placeholder="smtp.gmail.com" value={settings.smtp_host} onChange={set('smtp_host')} />
                    </div>
                    <div className="form-group" style={{ maxWidth: 120 }}>
                      <label className="form-label" htmlFor="smtp-port">Port</label>
                      <input id="smtp-port" className="form-input" type="number" value={settings.smtp_port} onChange={set('smtp_port')} />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="smtp-user">Email (Username)</label>
                      <input id="smtp-user" className="form-input" type="email" placeholder="yourshop@gmail.com" value={settings.smtp_user} onChange={set('smtp_user')} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="smtp-pass">App Password</label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="smtp-pass" className="form-input"
                          type={showPass ? 'text' : 'password'}
                          placeholder={settings.smtp_pass_configured ? 'Leave blank to keep existing password' : 'Gmail App Password'}
                          value={settings.smtp_pass} onChange={set('smtp_pass')}
                          style={{ paddingRight: 40 }}
                        />
                        <button type="button" onClick={() => setShowPass(p => !p)} style={{
                          position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                          background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gray-400)'
                        }}>
                          {showPass ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="smtp-from-name">Sender Name</label>
                      <input id="smtp-from-name" className="form-input" placeholder="Bani Edu Store" value={settings.smtp_from_name} onChange={set('smtp_from_name')} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="smtp-from-email">From Email <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>(if different)</span></label>
                      <input id="smtp-from-email" className="form-input" type="email" placeholder="Same as username" value={settings.smtp_from_email} onChange={set('smtp_from_email')} />
                    </div>
                  </div>

                  <div>
                    <button type="button" className="btn btn-secondary" onClick={handleTestSmtp}
                      disabled={testingSmtp || !smtpConfigured}
                      style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <HiOutlineCheckCircle />
                      {testingSmtp ? 'Testing...' : 'Test SMTP Connection'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Notification Channels ─────────────────────────────────── */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <HiOutlineBell /> Notification Channels
            </h3>
            {!smtpReady && (
              <span style={{ fontSize: 11, color: 'var(--warning-700)', background: 'var(--warning-50)', border: '1px solid var(--warning-200)', borderRadius: 6, padding: '3px 8px' }}>
                ⚠ SMTP not active — emails won't send
              </span>
            )}
          </div>
          <div className="card-body">

            {/* ── Channel A: Admin internal digest ── */}
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
                marginBottom: 'var(--space-3)'
              }}>
                <HiOutlineShieldCheck style={{ color: 'var(--primary-600)' }} />
                <span style={{ fontWeight: 700, fontSize: 'var(--font-size-sm)' }}>Channel A — Internal Admin Digest</span>
              </div>
              <div style={{
                fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)',
                background: 'var(--gray-50)', borderRadius: 'var(--radius-lg)',
                padding: 'var(--space-3)', marginBottom: 'var(--space-3)', lineHeight: 1.6
              }}>
                Every time a transaction is created at the counter — sale, payment, expense, etc. — an instant
                summary email is sent to the admin address below. <strong>Customers never see these.</strong>
                Useful when the owner is not at the counter.
              </div>

              <ToggleRow
                id="notify-admin-sale"
                label="Email admin on every transaction"
                description="Receive an instant digest for every cash sale, credit sale, payment, expense, and more."
                checked={settings.notify_admin_on_sale}
                onChange={set('notify_admin_on_sale')}
                disabled={!smtpReady}
              />

              {settings.notify_admin_on_sale && (
                <div className="form-group" style={{ marginTop: 'var(--space-3)' }}>
                  <label className="form-label" htmlFor="notify-admin-email">Admin Notification Email <span className="required">*</span></label>
                  <input
                    id="notify-admin-email"
                    className="form-input"
                    type="email"
                    placeholder="owner@example.com"
                    value={settings.notify_admin_email}
                    onChange={set('notify_admin_email')}
                  />
                  <div className="form-hint">Transaction digests will be sent to this address — not to the customer.</div>
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid var(--gray-200)', marginBottom: 'var(--space-5)' }} />

            {/* ── Channel B: Customer receipts ── */}
            <div>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
                marginBottom: 'var(--space-3)'
              }}>
                <HiOutlineMail style={{ color: 'var(--success-600)' }} />
                <span style={{ fontWeight: 700, fontSize: 'var(--font-size-sm)' }}>Channel B — Customer Transaction Receipts</span>
              </div>
              <div style={{
                fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)',
                background: 'var(--success-50)', border: '1px solid var(--success-200)',
                borderRadius: 'var(--radius-lg)',
                padding: 'var(--space-3)', marginBottom: 'var(--space-3)', lineHeight: 1.6
              }}>
                When a transaction is made <em>on a customer's account</em> (credit sale or payment), the customer
                receives a branded receipt email with the transaction amount, updated balance, and their recent ledger.
                <strong> Only customers with an email address on file will receive these.</strong>
              </div>

              <ToggleRow
                id="notify-customer-credit"
                label="Email customer on credit sale"
                description="Customer receives a receipt each time a credit sale is added to their account."
                checked={settings.notify_customer_on_credit}
                onChange={set('notify_customer_on_credit')}
                disabled={!smtpReady}
              />
              <ToggleRow
                id="notify-customer-payment"
                label="Email customer when payment is received"
                description="Customer receives a receipt and updated balance when their payment is recorded."
                checked={settings.notify_customer_on_payment}
                onChange={set('notify_customer_on_payment')}
                disabled={!smtpReady}
              />
            </div>

            <div style={{ borderTop: '1px solid var(--gray-200)', margin: 'var(--space-5) 0' }} />

            {/* ── Channel C: Used Book notifications ── */}
            <div>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
                marginBottom: 'var(--space-3)'
              }}>
                <HiOutlineBookOpen style={{ color: 'var(--primary-600)' }} />
                <span style={{ fontWeight: 700, fontSize: 'var(--font-size-sm)' }}>Channel C — Used Book Notifications</span>
              </div>
              <div style={{
                fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)',
                background: 'var(--primary-50)', border: '1px solid var(--primary-200)',
                borderRadius: 'var(--radius-lg)',
                padding: 'var(--space-3)', marginBottom: 'var(--space-3)', lineHeight: 1.6
              }}>
                Controls automatic email notifications triggered by Used Books actions (receiving used books and processing sales).
              </div>

              <ToggleRow
                id="notify-book-intake"
                label="Email seller on used book intake"
                description="Seller receives confirmation when their used book is received and labeled."
                checked={settings.notify_used_book_seller_on_intake}
                onChange={set('notify_used_book_seller_on_intake')}
                disabled={!smtpReady}
              />
              <ToggleRow
                id="notify-book-seller-sale"
                label="Email seller when used book is sold"
                description="Seller is notified when their book is sold and consignment credit is added."
                checked={settings.notify_used_book_seller_on_sale}
                onChange={set('notify_used_book_seller_on_sale')}
                disabled={!smtpReady}
              />
              <ToggleRow
                id="notify-book-buyer-sale"
                label="Email buyer receipt on used book purchase"
                description="Buyer receives confirmation receipt containing the unique Book ID they purchased."
                checked={settings.notify_used_book_buyer_on_sale}
                onChange={set('notify_used_book_buyer_on_sale')}
                disabled={!smtpReady}
              />
            </div>

          </div>
        </div>

        {/* Save */}
        <div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? 'Saving...' : '💾 Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
