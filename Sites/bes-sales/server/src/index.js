require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

const db = require('./models');
const { authenticate, getJwtSecret } = require('./middleware/auth');
const { getEncryptionKey } = require('./utils/encryption');
const errorHandler = require('./middleware/errorHandler');
const seedDatabase = require('./db/seed');

// Routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const dailyPeriodRoutes = require('./routes/dailyPeriods');
const transactionRoutes = require('./routes/transactions');
const customerRoutes = require('./routes/customers');
const supplierRoutes = require('./routes/suppliers');
const accountRoutes = require('./routes/accounts');
const expenseRoutes = require('./routes/expenses');
const reportRoutes = require('./routes/reports');
const settingsRoutes = require('./routes/settings');
const auditRoutes = require('./routes/audit');
const usedBookRoutes = require('./routes/usedBooks');
const backdateRoutes = require('./routes/backdate');

const app = express();
const PORT = process.env.PORT || 5000;

getJwtSecret();
getEncryptionKey();

// ── Middleware ──
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
      connectSrc: ["'self'", process.env.CLIENT_URL || 'http://localhost:5173'],
      fontSrc: ["'self'", 'data:'],
      frameSrc: ["'self'", 'blob:'],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  crossOriginResourcePolicy: { policy: 'same-site' },
  strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  noSniff: true,
  xssFilter: true,
  frameguard: { action: 'deny' }
}));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
  skip: (req, res) => process.env.NODE_ENV !== 'production'
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req, res) => process.env.NODE_ENV !== 'production'
});

// ── Secure File Serving (/api/files/:filename) ──
// Replaces express.static — browser <img> tags cannot send Authorization headers,
// so we stream through a proper API route that axios can call with the JWT token.
// Direct URL access without a valid token returns 403 Forbidden.
app.get('/api/files/:filename', authenticate, (req, res) => {
  const filename = path.basename(req.params.filename); // prevent path traversal
  const filePath = path.join(__dirname, '../uploads', filename);
  const fs = require('fs');

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  // Infer MIME type from extension
  const ext = path.extname(filename).toLowerCase();
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.pdf': 'application/pdf',
    '.webp': 'image/webp',
  };
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'private, max-age=3600'); // cached per-user, not public CDN
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Prevent direct browser navigation — must be fetched via JS
  res.setHeader('Content-Disposition', 'inline');

  fs.createReadStream(filePath).pipe(res);
});

// ── Auth Routes ──
app.use('/api/auth/login', authLimiter);
app.use('/api/auth', authRoutes);

// ── Protected Routes ──
app.use('/api/users', authenticate, apiLimiter, userRoutes);
app.use('/api/daily-periods', authenticate, apiLimiter, dailyPeriodRoutes);
app.use('/api/transactions', authenticate, apiLimiter, transactionRoutes);
app.use('/api/customers', authenticate, apiLimiter, customerRoutes);
app.use('/api/suppliers', authenticate, apiLimiter, supplierRoutes);
app.use('/api/accounts', authenticate, apiLimiter, accountRoutes);
app.use('/api/expenses', authenticate, apiLimiter, expenseRoutes);
app.use('/api/reports', authenticate, apiLimiter, reportRoutes);
app.use('/api/settings', authenticate, apiLimiter, settingsRoutes);
app.use('/api/audit', authenticate, apiLimiter, auditRoutes);
app.use('/api/used-books', authenticate, apiLimiter, usedBookRoutes);

// ── Health Check ──
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Serve React App in Production ──
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../../client/dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../../client/dist/index.html'));
  });
}

// ── Error Handler ──
app.use(errorHandler);

async function runMigrations(sequelize) {
  const addColumnIfMissing = async (table, column, definition) => {
    try {
      await sequelize.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    } catch (e) {
      if (e.original?.errno !== 1060) throw e;
    }
  };
  await addColumnIfMissing('audit_logs', 'affected_name', 'VARCHAR(255) NULL');
  await addColumnIfMissing('audit_logs', 'is_undone', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('audit_logs', 'undone_by', 'INT NULL');
  await addColumnIfMissing('audit_logs', 'undone_at', 'DATETIME NULL');

  // Modify transaction type ENUM in database
  try {
    await sequelize.query(`
      ALTER TABLE \`transactions\` 
      MODIFY COLUMN \`type\` ENUM(
        'cash_shop_sale', 'online_shop_sale', 'credit_shop_sale', 'customer_payment',
        'cash_exchange_no_charge', 'cash_exchange_with_charge', 'esewa_load', 'mobile_recharge',
        'failed_recharge_or_load', 'cash_deposit', 'fonepay_settlement', 'purchase_bill',
        'supplier_payment', 'expense', 'owner_capital_added', 'owner_withdrawal',
        'used_book_seller_credit', 'customer_payout'
      ) NOT NULL
    `);
  } catch (err) {
    console.warn('ℹ️ Transactions type enum migration notice:', err.message);
  }
}

// ── Start Server ──
async function start() {
  try {
    // Sync database (creates new tables only, no alter — use manual migrations)
    await db.sequelize.sync({ alter: false });
    console.log('✅ Database synced');

    await runMigrations(db.sequelize);
    console.log('✅ Migrations applied');

    if (process.env.NODE_ENV !== 'production' || process.env.SEED_ON_START === 'true') {
      await seedDatabase(db);
    }

    app.listen(PORT, () => {
      console.log(`\n🚀 Bani Edu Store API running on http://localhost:${PORT}`);
      console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 Client URL: ${process.env.CLIENT_URL || 'http://localhost:5173'}\n`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    if (error.original) {
      console.error('   Database error:', error.original.message);
      console.error('   Make sure MySQL is running and the database exists.');
      console.error(`   Create it with: CREATE DATABASE ${process.env.DB_NAME || 'bani_edu_store'};`);
    }
    process.exit(1);
  }
}

start();

