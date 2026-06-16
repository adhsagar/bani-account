/**
 * Email Service — Two-channel notification system
 *
 * Channel 1: ADMIN DIGEST
 *   Triggered by: any transaction at the counter (all types)
 *   Recipient:    the configured admin notification email
 *   Control:      notify_admin_on_sale = true  +  notify_admin_email set
 *   Purpose:      internal ops — owner knows what happened even when not present
 *
 * Channel 2: CUSTOMER RECEIPT
 *   Triggered by: credit_shop_sale  OR  customer_payment
 *   Recipient:    the customer's own email (only if they have one on file)
 *   Control:      notify_customer_on_credit / notify_customer_on_payment flags
 *   Purpose:      transparency — customer sees every debit/credit on their account
 *
 * All sends are fire-and-forget — email failure NEVER blocks a transaction.
 */

const nodemailer = require('nodemailer');
const { Setting, Customer, Transaction } = require('../models');
const { Op } = require('sequelize');

// ─────────────────────────────────────────────────────────────────────────────
// Infrastructure helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Load ALL notification-related settings from DB in one query.
 * Returns a flat key→value map.
 */
async function getNotificationConfig() {
  const keys = [
    'smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass', 'smtp_password',
    'smtp_from_name', 'smtp_from_email', 'smtp_enabled',
    'shop_name', 'shop_address', 'shop_phone',
    'notify_admin_on_sale', 'notify_admin_email',
    'notify_customer_on_credit', 'notify_customer_on_payment',
    'notify_used_book_seller_on_intake',
    'notify_used_book_seller_on_sale',
    'notify_used_book_buyer_on_sale',
  ];
  const rows = await Setting.findAll({ where: { key: { [Op.in]: keys } } });
  const cfg = {};
  let legacySmtpPass = '';
  rows.forEach(r => {
    if (r.key === 'smtp_password') {
      legacySmtpPass = r.value;
      return;
    }
    if (r.key === 'smtp_pass') {
      if (hasValue(r.value) || !hasValue(cfg.smtp_pass)) cfg.smtp_pass = r.value;
      return;
    }
    cfg[r.key] = r.value;
  });
  if (!hasValue(cfg.smtp_pass) && hasValue(legacySmtpPass)) cfg.smtp_pass = legacySmtpPass;
  return cfg;
}

function isTrue(v) {
  return v === true || v === 'true';
}

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function normalizeLiveConfig(liveConfig = {}) {
  const normalized = {};
  Object.entries(liveConfig).forEach(([key, value]) => {
    if (key === 'smtp_pass_configured' || key === 'smtp_password_configured') return;
    const normalizedKey = key === 'smtp_password' ? 'smtp_pass' : key;
    if (normalizedKey === 'smtp_pass' && !hasValue(value)) return;
    normalized[normalizedKey] = value;
  });
  return normalized;
}

async function resolveNotificationConfig(liveConfig = null) {
  const storedConfig = await getNotificationConfig();
  if (!liveConfig || Object.keys(liveConfig).length === 0) {
    return storedConfig;
  }

  return {
    ...storedConfig,
    ...normalizeLiveConfig(liveConfig)
  };
}

async function createTransporter(cfg) {
  if (!isTrue(cfg.smtp_enabled) || !hasValue(cfg.smtp_host) || !hasValue(cfg.smtp_user) || !hasValue(cfg.smtp_pass)) {
    return null;
  }
  const port = Number.parseInt(cfg.smtp_port || '587', 10);
  const normalizedPort = Number.isInteger(port) && port > 0 ? port : 587;
  return nodemailer.createTransport({
    host: String(cfg.smtp_host).trim(),
    port: normalizedPort,
    secure: normalizedPort === 465,
    auth: { user: String(cfg.smtp_user).trim(), pass: String(cfg.smtp_pass) },
    tls: { rejectUnauthorized: false }
  });
}

function fromAddress(cfg) {
  const name = cfg.smtp_from_name || cfg.shop_name || 'Bani Edu Store';
  const email = cfg.smtp_from_email || cfg.smtp_user;
  return `"${name}" <${email}>`;
}

function npr(v) {
  return 'NPR ' + new Intl.NumberFormat('en-NP', { minimumFractionDigits: 2 }).format(v || 0);
}

function shopHeader(cfg) {
  const addr = cfg.shop_address || '';
  const phone = cfg.shop_phone || '';
  return `
    <tr><td style="background:linear-gradient(135deg,#1e293b 0%,#334155 100%);padding:24px 36px">
      <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700">${cfg.shop_name || 'Bani Edu Store'}</h1>
      ${addr ? `<p style="margin:4px 0 0;color:#94a3b8;font-size:12px">${addr}${phone ? ` · ${phone}` : ''}</p>` : ''}
    </td></tr>`;
}

function emailWrapper(headerRows, body, cfg) {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:'Segoe UI',Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:32px 0">
<tr><td>
<table width="600" align="center" cellpadding="0" cellspacing="0"
  style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08)">
  ${shopHeader(cfg)}
  ${headerRows}
  <tr><td style="padding:28px 36px">${body}</td></tr>
  <tr><td style="background:#f8fafc;border-top:1px solid #e5e7eb;padding:14px 36px;text-align:center">
    <p style="margin:0;font-size:11px;color:#9ca3af">${cfg.shop_name || 'Bani Edu Store'} · Automated Notification · ${new Date().getFullYear()}</p>
  </td></tr>
</table>
</td></tr></table></body></html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Channel 1 — Admin Digest
// ─────────────────────────────────────────────────────────────────────────────

const TXN_LABELS = {
  cash_shop_sale:        'Cash Sale',
  credit_shop_sale:      'Credit Sale',
  online_shop_sale:      'Online / Fonepay Sale',
  customer_payment:      'Customer Payment Received',
  purchase_bill:         'Purchase Bill Recorded',
  supplier_payment:      'Supplier Payment Made',
  expense:               'Expense',
  cash_exchange:         'Cash Exchange',
  esewa_recharge:        'eSewa / Recharge',
  bank_deposit:          'Bank Deposit / Transfer',
  capital_addition:      'Capital Addition',
};

function buildAdminDigestEmail({ cfg, txn, customerName, supplierName }) {
  const label   = TXN_LABELS[txn.type] || txn.type.replace(/_/g, ' ');
  const isIncome = ['cash_shop_sale','credit_shop_sale','online_shop_sale','customer_payment'].includes(txn.type);
  const accent   = isIncome ? '#16a34a' : '#dc2626';
  const date     = new Date(txn.date || txn.createdAt).toLocaleDateString('en-NP', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  const headerRows = `
    <tr><td style="background:${accent};padding:12px 36px">
      <p style="margin:0;color:#fff;font-size:14px;font-weight:600">${isIncome ? '✅' : '🔴'} ${label}</p>
      <p style="margin:2px 0 0;color:rgba(255,255,255,0.85);font-size:11px">${date}</p>
    </td></tr>`;

  const party = customerName
    ? `<tr><td style="padding:6px 0;color:#6b7280;font-size:13px">Customer</td><td style="font-weight:600;font-size:13px">${customerName}</td></tr>`
    : supplierName
    ? `<tr><td style="padding:6px 0;color:#6b7280;font-size:13px">Supplier</td><td style="font-weight:600;font-size:13px">${supplierName}</td></tr>`
    : '';

  const body = `
    <p style="margin:0 0 16px;font-size:14px;color:#374151">
      A transaction was recorded at the counter. Here's the summary:
    </p>
    <table cellpadding="0" cellspacing="0" style="width:100%;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;margin-bottom:20px">
      <tr><td style="padding:16px 20px">
        <table cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="padding:6px 0;color:#6b7280;font-size:13px">Type</td>
            <td style="font-weight:600;font-size:13px">${label}</td>
          </tr>
          ${party}
          <tr>
            <td style="padding:6px 0;color:#6b7280;font-size:13px">Amount</td>
            <td style="font-weight:800;font-size:18px;color:${accent}">${npr(txn.amount)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#6b7280;font-size:13px">Method</td>
            <td style="font-size:13px;text-transform:capitalize">${(txn.payment_method || txn.paymentMethod || 'cash').replace('_', ' ')}</td>
          </tr>
          ${txn.remarks ? `<tr><td style="padding:6px 0;color:#6b7280;font-size:13px">Remarks</td><td style="font-size:13px;color:#374151">${txn.remarks}</td></tr>` : ''}
        </table>
      </td></tr>
    </table>
    <p style="font-size:12px;color:#9ca3af;margin:0">This is an internal notification for the shop owner/manager only.</p>`;

  return emailWrapper(headerRows, body, cfg);
}

/**
 * Send admin digest for any transaction.
 * Called from transactionService after successful commit.
 * Only fires if notify_admin_on_sale = true  AND  notify_admin_email is set.
 */
async function notifyAdmin(transaction, { customerName, supplierName } = {}) {
  try {
    const cfg = await getNotificationConfig();
    if (!isTrue(cfg.notify_admin_on_sale))  return;
    if (!cfg.notify_admin_email?.trim())    return;

    const transporter = await createTransporter(cfg);
    if (!transporter) return;

    const label  = TXN_LABELS[transaction.type] || transaction.type.replace(/_/g, ' ');
    const html   = buildAdminDigestEmail({ cfg, txn: transaction, customerName, supplierName });
    const subject = `[${cfg.shop_name || 'Shop'}] New Transaction — ${label} · ${npr(transaction.amount)}`;

    await transporter.sendMail({
      from: fromAddress(cfg),
      to:   cfg.notify_admin_email.trim(),
      subject,
      html,
    });
    console.log(`[email:admin] Digest sent for txn ${transaction.id} → ${cfg.notify_admin_email}`);
  } catch (err) {
    console.error('[email:admin] Failed to send digest:', err.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Channel 2 — Customer Receipt
// ─────────────────────────────────────────────────────────────────────────────

async function getCustomerRecentLedger(customerId, limit = 8) {
  const transactions = await Transaction.findAll({
    where: {
      customer_id: customerId,
      status: 'active',
      type: { [Op.in]: ['credit_shop_sale', 'customer_payment'] }
    },
    order: [['date', 'DESC'], ['id', 'DESC']],
    limit
  });
  return transactions.reverse();
}

function buildCustomerReceiptEmail({ cfg, customer, txn, newBalance, recentTxns }) {
  const isCredit   = txn.type === 'credit_shop_sale';
  const accent     = isCredit ? '#dc2626' : '#16a34a';
  const actionLabel = isCredit ? 'Credit Sale Added to Your Account' : 'Payment Received — Thank You!';
  const actionIcon  = isCredit ? '🛒' : '✅';
  const date        = new Date(txn.date || txn.createdAt).toLocaleDateString('en-NP', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  let ledgerRows = '';
  let runBal = 0;
  recentTxns.forEach(t => {
    const amt = parseFloat(t.amount);
    let debit = '', credit = '';
    if (t.type === 'credit_shop_sale')  { debit = npr(amt);  runBal += amt; }
    else if (t.type === 'customer_payment') { credit = npr(amt); runBal -= amt; }
    const balColor = runBal > 0.01 ? '#dc2626' : '#16a34a';
    ledgerRows += `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#555">${t.date}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-size:12px">${t.type === 'credit_shop_sale' ? 'Credit Sale' : 'Payment'}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#dc2626;text-align:right">${debit}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#16a34a;text-align:right">${credit}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-size:12px;font-weight:700;text-align:right;color:${balColor}">${npr(runBal)}</td>
    </tr>`;
  });

  const balColor  = newBalance > 0.01 ? '#dc2626' : '#16a34a';
  const balLabel  = newBalance > 0.01
    ? `You owe <strong>${npr(newBalance)}</strong> to the shop.`
    : newBalance < -0.01
    ? `The shop owes you <strong>${npr(Math.abs(newBalance))}</strong>.`
    : `Your account is <strong>fully clear</strong>. ✅`;

  const headerRows = `
    <tr><td style="background:${accent};padding:14px 36px">
      <p style="margin:0;color:#fff;font-size:14px;font-weight:600">${actionIcon} ${actionLabel}</p>
      <p style="margin:2px 0 0;color:rgba(255,255,255,0.85);font-size:11px">${date}</p>
    </td></tr>`;

  const body = `
    <p style="margin:0 0 16px;font-size:14px;color:#374151">Dear <strong>${customer.name}</strong>,</p>
    <p style="margin:0 0 20px;font-size:13px;color:#6b7280;line-height:1.6">
      ${isCredit
        ? `A credit sale of <strong style="color:#dc2626">${npr(txn.amount)}</strong> has been recorded on your account.`
        : `We have received your payment of <strong style="color:#16a34a">${npr(txn.amount)}</strong>. Thank you!`}
      ${txn.remarks ? ` <em>(${txn.remarks})</em>` : ''}
    </p>

    <table width="100%" cellpadding="0" cellspacing="0"
      style="background:#f8fafc;border:2px solid ${balColor};border-radius:10px;margin-bottom:24px">
      <tr><td style="padding:18px 22px">
        <p style="margin:0;font-size:11px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em">Current Account Balance</p>
        <p style="margin:8px 0 4px;font-size:30px;font-weight:800;color:${balColor}">${npr(Math.abs(newBalance))}</p>
        <p style="margin:0;font-size:13px;color:#374151">${balLabel}</p>
      </td></tr>
    </table>

    ${recentTxns.length > 0 ? `
    <h3 style="margin:0 0 10px;font-size:13px;font-weight:700;color:#1e293b">Recent Transactions</h3>
    <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:20px">
      <thead><tr style="background:#f1f5f9">
        <th style="padding:8px 12px;font-size:11px;color:#6b7280;text-align:left;font-weight:600">Date</th>
        <th style="padding:8px 12px;font-size:11px;color:#6b7280;text-align:left;font-weight:600">Type</th>
        <th style="padding:8px 12px;font-size:11px;color:#dc2626;text-align:right;font-weight:600">Debit</th>
        <th style="padding:8px 12px;font-size:11px;color:#16a34a;text-align:right;font-weight:600">Credit</th>
        <th style="padding:8px 12px;font-size:11px;color:#374151;text-align:right;font-weight:600">Balance</th>
      </tr></thead>
      <tbody>${ledgerRows}</tbody>
    </table>` : ''}

    <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.6">
      This is an automated receipt from ${cfg.shop_name || 'the shop'}.
      If you have questions, contact us at ${cfg.shop_phone || 'the counter'}.
    </p>`;

  return emailWrapper(headerRows, body, cfg);
}

/**
 * Send a transaction receipt to the customer.
 * Only fires if:
 *   - smtp_enabled = true
 *   - notify_customer_on_credit = true  (for credit sales)
 *   - notify_customer_on_payment = true (for payments)
 *   - customer has an email on file
 */
async function notifyCustomer(customerId, transaction) {
  try {
    const cfg = await getNotificationConfig();

    const isCredit  = transaction.type === 'credit_shop_sale';
    const isPayment = transaction.type === 'customer_payment';

    // Check the relevant toggle for this transaction type
    if (isCredit  && !isTrue(cfg.notify_customer_on_credit))  return;
    if (isPayment && !isTrue(cfg.notify_customer_on_payment)) return;
    if (!isCredit && !isPayment) return; // not a customer-facing type

    const transporter = await createTransporter(cfg);
    if (!transporter) return;

    const customer = await Customer.findByPk(customerId);
    if (!customer?.email) return; // no email on file — skip silently

    const recentTxns  = await getCustomerRecentLedger(customerId, 8);
    const newBalance  = parseFloat(customer.current_balance);

    const html    = buildCustomerReceiptEmail({ cfg, customer, txn: transaction, newBalance, recentTxns });
    const subject = isCredit
      ? `[${cfg.shop_name || 'Shop'}] Credit Sale — Your Balance is ${npr(newBalance)}`
      : `[${cfg.shop_name || 'Shop'}] Payment Received — Your Balance is ${npr(newBalance)}`;

    await transporter.sendMail({
      from: fromAddress(cfg),
      to:   customer.email,
      subject,
      html,
    });
    console.log(`[email:customer] Receipt sent to ${customer.email} for txn ${transaction.id}`);
  } catch (err) {
    console.error('[email:customer] Failed to send receipt:', err.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Used Books Notifications
// ─────────────────────────────────────────────────────────────────────────────

async function notifyUsedBookIntake(usedBook, seller) {
  try {
    const cfg = await getNotificationConfig();
    if (!isTrue(cfg.notify_used_book_seller_on_intake)) return;
    if (!seller?.email) return;

    const transporter = await createTransporter(cfg);
    if (!transporter) return;

    const date = new Date(usedBook.intake_date || new Date()).toLocaleDateString('en-NP', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    const headerRows = `
      <tr><td style="background:#0284c7;padding:14px 36px">
        <p style="margin:0;color:#fff;font-size:14px;font-weight:600">📚 Used Book Intake Registered</p>
        <p style="margin:2px 0 0;color:rgba(255,255,255,0.85);font-size:11px">${date}</p>
      </td></tr>`;

    const body = `
      <p style="margin:0 0 16px;font-size:14px;color:#374151">Dear <strong>${seller.name}</strong>,</p>
      <p style="margin:0 0 20px;font-size:13px;color:#6b7280;line-height:1.6">
        We have successfully received your used book for our stock stack. Here are the details of the entry:
      </p>

      <table cellpadding="0" cellspacing="0" style="width:100%;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;margin-bottom:20px">
        <tr><td style="padding:16px 20px">
          <table cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="padding:6px 0;color:#6b7280;font-size:13px">Book ID (Label)</td>
              <td style="font-weight:800;font-size:16px;color:#0284c7">${usedBook.book_id}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#6b7280;font-size:13px">Title</td>
              <td style="font-weight:600;font-size:13px;color:#1e293b">${usedBook.title}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#6b7280;font-size:13px">Publication</td>
              <td style="font-size:13px;color:#1e293b">${usedBook.publisher}</td>
            </tr>
            ${usedBook.author ? `<tr><td style="padding:6px 0;color:#6b7280;font-size:13px">Author</td><td style="font-size:13px;color:#1e293b">${usedBook.author}</td></tr>` : ''}
            <tr>
              <td style="padding:6px 0;color:#6b7280;font-size:13px">Condition</td>
              <td style="font-size:13px;text-transform:capitalize;color:#1e293b">${usedBook.condition}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#6b7280;font-size:13px">Estimated Value</td>
              <td style="font-weight:700;font-size:14px;color:#0284c7">${npr(usedBook.purchase_price)}</td>
            </tr>
          </table>
        </td></tr>
      </table>

      <p style="margin:0 0 16px;font-size:13px;color:#374151;line-height:1.6">
        The unique ID <strong>${usedBook.book_id}</strong> has been printed and labeled on the book. 
        We will notify you automatically as soon as a buyer purchases the book.
      </p>
      <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.6">
        Thank you for choosing ${cfg.shop_name || 'Bani Edu Store'}. If you have questions, please reach out to us.
      </p>`;

    const html = emailWrapper(headerRows, body, cfg);
    const subject = `[${cfg.shop_name || 'Shop'}] Used Book Intake — Book ID: ${usedBook.book_id}`;

    await transporter.sendMail({
      from: fromAddress(cfg),
      to: seller.email,
      subject,
      html
    });
    console.log(`[email:used-book] Intake notification sent to ${seller.email} for book ${usedBook.book_id}`);
  } catch (err) {
    console.error('[email:used-book] Failed to send intake notification:', err.message);
  }
}

async function notifyUsedBookSale(usedBook, buyer, seller) {
  try {
    const cfg = await getNotificationConfig();
    const transporter = await createTransporter(cfg);
    if (!transporter) return;

    // Send email to buyer
    if (isTrue(cfg.notify_used_book_buyer_on_sale) && buyer?.email) {
      const date = new Date(usedBook.sold_date || new Date()).toLocaleDateString('en-NP', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });

      const headerRows = `
        <tr><td style="background:#16a34a;padding:14px 36px">
          <p style="margin:0;color:#fff;font-size:14px;font-weight:600">🛍️ Used Book Purchase Receipt</p>
          <p style="margin:2px 0 0;color:rgba(255,255,255,0.85);font-size:11px">${date}</p>
        </td></tr>`;

      const body = `
        <p style="margin:0 0 16px;font-size:14px;color:#374151">Dear <strong>${buyer.name}</strong>,</p>
        <p style="margin:0 0 20px;font-size:13px;color:#6b7280;line-height:1.6">
          Thank you for your purchase of a used book from our stack! Here is your purchase confirmation receipt:
        </p>

        <table cellpadding="0" cellspacing="0" style="width:100%;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;margin-bottom:20px">
          <tr><td style="padding:16px 20px">
            <table cellpadding="0" cellspacing="0" width="100%">
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Book ID</td>
                <td style="font-weight:700;font-size:13px;color:#16a34a">${usedBook.book_id}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Title</td>
                <td style="font-weight:600;font-size:13px;color:#1e293b">${usedBook.title}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Publication</td>
                <td style="font-size:13px;color:#1e293b">${usedBook.publisher}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Condition</td>
                <td style="font-size:13px;text-transform:capitalize;color:#1e293b">${usedBook.condition}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Price Paid</td>
                <td style="font-weight:800;font-size:16px;color:#16a34a">${npr(usedBook.sale_price)}</td>
              </tr>
            </table>
          </td></tr>
        </table>

        <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.6">
          Enjoy reading! If you have questions, please reach out to us.
        </p>`;

      const html = emailWrapper(headerRows, body, cfg);
      const subject = `[${cfg.shop_name || 'Shop'}] Used Book Purchase Receipt — Book ID: ${usedBook.book_id}`;

      await transporter.sendMail({
        from: fromAddress(cfg),
        to: buyer.email,
        subject,
        html
      });
      console.log(`[email:used-book] Buyer receipt sent to ${buyer.email} for book ${usedBook.book_id}`);
    }

    // Send email to seller
    if (isTrue(cfg.notify_used_book_seller_on_sale) && seller?.email) {
      const date = new Date(usedBook.sold_date || new Date()).toLocaleDateString('en-NP', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });

      const headerRows = `
        <tr><td style="background:#854d0e;padding:14px 36px">
          <p style="margin:0;color:#fff;font-size:14px;font-weight:600">🎉 Your Book Has Been Sold!</p>
          <p style="margin:2px 0 0;color:rgba(255,255,255,0.85);font-size:11px">${date}</p>
        </td></tr>`;

      const body = `
        <p style="margin:0 0 16px;font-size:14px;color:#374151">Dear <strong>${seller.name}</strong>,</p>
        <p style="margin:0 0 20px;font-size:13px;color:#6b7280;line-height:1.6">
          Great news! The used book you brought to our shop has been purchased by a buyer. 
          Your consignment payment is detailed below:
        </p>

        <table cellpadding="0" cellspacing="0" style="width:100%;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;margin-bottom:20px">
          <tr><td style="padding:16px 20px">
            <table cellpadding="0" cellspacing="0" width="100%">
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Book ID</td>
                <td style="font-weight:700;font-size:13px;color:#854d0e">${usedBook.book_id}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Title</td>
                <td style="font-weight:600;font-size:13px;color:#1e293b">${usedBook.title}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px">Consignment Credit</td>
                <td style="font-weight:800;font-size:16px;color:#854d0e">${npr(usedBook.purchase_price)}</td>
              </tr>
            </table>
          </td></tr>
        </table>

        <p style="margin:0 0 16px;font-size:13px;color:#374151;line-height:1.6">
          This amount of <strong>${npr(usedBook.purchase_price)}</strong> has been credited to your customer account balance. 
          It will offset any outstanding credit balance you owe us, or can be collected in cash at the store counter.
        </p>
        <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.6">
          Thank you for selling with ${cfg.shop_name || 'Bani Edu Store'}. We look forward to your next visit!
        </p>`;

      const html = emailWrapper(headerRows, body, cfg);
      const subject = `[${cfg.shop_name || 'Shop'}] Used Book Sold! — Book ID: ${usedBook.book_id}`;

      await transporter.sendMail({
        from: fromAddress(cfg),
        to: seller.email,
        subject,
        html
      });
      console.log(`[email:used-book] Seller sale notification sent to ${seller.email} for book ${usedBook.book_id}`);
    }
  } catch (err) {
    console.error('[email:used-book] Failed to send sale notifications:', err.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SMTP connectivity test
// ─────────────────────────────────────────────────────────────────────────────
async function testSmtpConnection(liveConfig = null) {
  const cfg = await resolveNotificationConfig(liveConfig);
  const transporter = await createTransporter(cfg);
  if (!transporter) {
    throw new Error('SMTP not configured or disabled. Enable it and fill in host, user, and password first.');
  }
  await transporter.verify();
  const to = String(cfg.notify_admin_email || cfg.smtp_from_email || cfg.smtp_user || '').trim();
  if (!to) throw new Error('No test recipient is available. Add an admin notification email or SMTP username.');

  await transporter.sendMail({
    from: fromAddress(cfg),
    to,
    subject: `[${cfg.shop_name || 'Shop'}] SMTP Test Email`,
    text: `This is a test email from ${cfg.shop_name || 'your shop'}. SMTP sending is working.`,
    html: emailWrapper(
      '<tr><td style="background:#16a34a;padding:12px 36px"><p style="margin:0;color:#fff;font-size:14px;font-weight:600">SMTP Test Email</p></td></tr>',
      '<p style="margin:0;font-size:14px;color:#374151">SMTP sending is working.</p>',
      cfg
    )
  });
  return true;
}

module.exports = { notifyAdmin, notifyCustomer, notifyUsedBookIntake, notifyUsedBookSale, testSmtpConnection };
