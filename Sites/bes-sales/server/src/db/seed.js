const bcrypt = require('bcryptjs');

/**
 * Seed the database with chart of accounts, default admin, expense categories, and settings.
 */
async function seedDatabase(db) {
  const { Account, User, ExpenseCategory, Setting } = db;

  // ── Chart of Accounts ──
  const accounts = [
    // Assets (1xxx)
    { code: '1001', name: 'Counter Cash', type: 'asset', system_account: true },
    { code: '1002', name: 'Bank Account', type: 'asset', system_account: true },
    { code: '1003', name: 'Sahakari Account', type: 'asset', system_account: true },
    { code: '1004', name: 'Fonepay Settlement', type: 'asset', system_account: true },
    { code: '1005', name: 'eSewa Wallet', type: 'asset', system_account: true },
    { code: '1006', name: 'Khalti Wallet', type: 'asset', system_account: true },
    { code: '1007', name: 'NepalPay Account', type: 'asset', system_account: true },
    { code: '1008', name: 'Customer Receivable', type: 'asset', system_account: true },
    { code: '1009', name: 'Purchase/Stock', type: 'asset', system_account: true },

    // Liabilities (2xxx)
    { code: '2001', name: 'Supplier Payable', type: 'liability', system_account: true },
    { code: '2002', name: 'Customer Advance', type: 'liability', system_account: true },

    // Income (3xxx)
    { code: '3001', name: 'Shop Sales', type: 'income', system_account: true },
    { code: '3002', name: 'eSewa Load Service Income', type: 'income', system_account: true },
    { code: '3003', name: 'Mobile Recharge Income', type: 'income', system_account: true },
    { code: '3004', name: 'Cash Exchange Service Income', type: 'income', system_account: true },
    { code: '3005', name: 'Other Income', type: 'income', system_account: true },

    // Expenses (4xxx)
    { code: '4001', name: 'Rent', type: 'expense', system_account: true },
    { code: '4002', name: 'Electricity', type: 'expense', system_account: true },
    { code: '4003', name: 'Internet', type: 'expense', system_account: true },
    { code: '4004', name: 'Salary', type: 'expense', system_account: true },
    { code: '4005', name: 'Printer Repair', type: 'expense', system_account: true },
    { code: '4006', name: 'Machine Maintenance', type: 'expense', system_account: true },
    { code: '4007', name: 'Transport', type: 'expense', system_account: true },
    { code: '4008', name: 'Tea/Snacks', type: 'expense', system_account: true },
    { code: '4009', name: 'Miscellaneous', type: 'expense', system_account: true },

    // Equity (5xxx)
    { code: '5001', name: 'Owner Capital', type: 'equity', system_account: true },
    { code: '5002', name: 'Owner Drawing', type: 'equity', system_account: true }
  ];

  for (const account of accounts) {
    await Account.findOrCreate({
      where: { code: account.code },
      defaults: account
    });
  }
  console.log('✅ Chart of Accounts seeded (27 accounts)');

  // ── Default Super Admin ──
  const existingAdmin = await User.findOne({ where: { username: 'admin' } });
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD;
  if (!existingAdmin && adminPassword) {
    if (adminPassword.length < 8) {
      throw new Error('DEFAULT_ADMIN_PASSWORD must be at least 8 characters');
    }

    await User.create({
      username: 'admin',
      full_name: 'Shop Owner',
      email: 'admin@baniedu.com',
      password_hash: await bcrypt.hash(adminPassword, 12),
      role: 'super_admin',
      active: true
    });
    console.log('✅ Default admin created from DEFAULT_ADMIN_PASSWORD');
  } else if (!existingAdmin) {
    console.log('ℹ️  No default admin created. Set DEFAULT_ADMIN_PASSWORD for first-time setup.');
  }

  // ── Expense Categories ──
  const expenseAccounts = await Account.findAll({ where: { type: 'expense' } });
  for (const acc of expenseAccounts) {
    await ExpenseCategory.findOrCreate({
      where: { name: acc.name },
      defaults: { name: acc.name, account_id: acc.id }
    });
  }
  console.log('✅ Expense categories seeded');

  // ── Default Settings ──
  const settings = [
    { key: 'shop_name', value: 'Bani Edu Store', type: 'string', description: 'Shop name' },
    { key: 'shop_address', value: 'Nepal', type: 'string', description: 'Shop address' },
    { key: 'shop_phone', value: '', type: 'string', description: 'Shop phone' },
    { key: 'shop_email', value: '', type: 'string', description: 'Shop email' },
    { key: 'currency', value: 'NPR', type: 'string', description: 'Currency' },
    { key: 'denominations', value: JSON.stringify([1000, 500, 100, 50, 20, 10, 5]), type: 'json', description: 'Denomination values' },
    { key: 'fiscal_year_start', value: '07-16', type: 'string', description: 'Fiscal year start (Shrawan 1)' },
    { key: 'smtp_enabled', value: 'false', type: 'boolean', description: 'Enable SMTP email sending' },
    { key: 'smtp_host', value: '', type: 'string', description: 'SMTP host' },
    { key: 'smtp_port', value: '587', type: 'number', description: 'SMTP port' },
    { key: 'smtp_user', value: '', type: 'string', description: 'SMTP username' },
    { key: 'smtp_pass', value: '', type: 'string', description: 'SMTP password' },
    { key: 'smtp_from_name', value: '', type: 'string', description: 'Email sender name' },
    { key: 'smtp_from_email', value: '', type: 'string', description: 'Email sender address' },
    { key: 'notify_admin_on_sale', value: 'false', type: 'boolean', description: 'Notify admin on transactions' },
    { key: 'notify_admin_email', value: '', type: 'string', description: 'Admin notification email' },
    { key: 'notify_customer_on_credit', value: 'true', type: 'boolean', description: 'Notify customer on credit sales' },
    { key: 'notify_customer_on_payment', value: 'true', type: 'boolean', description: 'Notify customer on payments' },
    { key: 'notify_used_book_seller_on_intake', value: 'true', type: 'boolean', description: 'Notify seller on used book intake' },
    { key: 'notify_used_book_seller_on_sale', value: 'true', type: 'boolean', description: 'Notify seller when used book is sold' },
    { key: 'notify_used_book_buyer_on_sale', value: 'true', type: 'boolean', description: 'Notify buyer on used book sale receipt' }
  ];

  for (const setting of settings) {
    await Setting.findOrCreate({
      where: { key: setting.key },
      defaults: setting
    });
  }
  console.log('✅ Default settings seeded');
}

module.exports = seedDatabase;
