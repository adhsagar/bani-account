const { Sequelize } = require('sequelize');
const config = require('../config/database');

const sequelize = new Sequelize(
  config.database,
  config.username,
  config.password,
  {
    host: config.host,
    port: config.port,
    dialect: config.dialect,
    logging: config.logging,
    define: config.define,
    pool: config.pool
  }
);

// Import models
const User = require('./User')(sequelize);
const Account = require('./Account')(sequelize);
const JournalEntry = require('./JournalEntry')(sequelize);
const JournalLine = require('./JournalLine')(sequelize);
const DailyPeriod = require('./DailyPeriod')(sequelize);
const Denomination = require('./Denomination')(sequelize);
const Transaction = require('./Transaction')(sequelize);
const Customer = require('./Customer')(sequelize);
const Supplier = require('./Supplier')(sequelize);
const PurchaseBill = require('./PurchaseBill')(sequelize);
const ExpenseCategory = require('./ExpenseCategory')(sequelize);
const AuditLog = require('./AuditLog')(sequelize);
const Setting = require('./Setting')(sequelize);
const UsedBook = require('./UsedBook')(sequelize);

// ── Associations ──

// User associations
User.hasMany(AuditLog, { foreignKey: 'user_id' });
AuditLog.belongsTo(User, { foreignKey: 'user_id' });

// Account associations
Account.hasMany(JournalLine, { foreignKey: 'account_id' });
JournalLine.belongsTo(Account, { foreignKey: 'account_id' });

// Journal associations
JournalEntry.hasMany(JournalLine, { foreignKey: 'journal_entry_id', onDelete: 'CASCADE' });
JournalLine.belongsTo(JournalEntry, { foreignKey: 'journal_entry_id' });

JournalEntry.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// Daily period associations
DailyPeriod.hasMany(Denomination, { foreignKey: 'daily_period_id', onDelete: 'CASCADE' });
Denomination.belongsTo(DailyPeriod, { foreignKey: 'daily_period_id' });

DailyPeriod.hasMany(Transaction, { foreignKey: 'daily_period_id' });
Transaction.belongsTo(DailyPeriod, { foreignKey: 'daily_period_id' });

DailyPeriod.belongsTo(User, { foreignKey: 'opened_by', as: 'opener' });
DailyPeriod.belongsTo(User, { foreignKey: 'closed_by', as: 'closer' });

// Transaction associations
Transaction.belongsTo(Customer, { foreignKey: 'customer_id' });
Customer.hasMany(Transaction, { foreignKey: 'customer_id' });

Transaction.belongsTo(Supplier, { foreignKey: 'supplier_id' });
Supplier.hasMany(Transaction, { foreignKey: 'supplier_id' });

Transaction.belongsTo(JournalEntry, { foreignKey: 'journal_entry_id' });
JournalEntry.hasOne(Transaction, { foreignKey: 'journal_entry_id' });

Transaction.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// Purchase bill associations
PurchaseBill.belongsTo(Supplier, { foreignKey: 'supplier_id' });
Supplier.hasMany(PurchaseBill, { foreignKey: 'supplier_id' });

PurchaseBill.belongsTo(Transaction, { foreignKey: 'transaction_id' });
Transaction.hasOne(PurchaseBill, { foreignKey: 'transaction_id', as: 'purchaseBill' });

// Expense category → Account
ExpenseCategory.belongsTo(Account, { foreignKey: 'account_id' });

// Used Book associations
UsedBook.belongsTo(Customer, { foreignKey: 'seller_id', as: 'seller' });
Customer.hasMany(UsedBook, { foreignKey: 'seller_id', as: 'soldBooks' });

UsedBook.belongsTo(Customer, { foreignKey: 'buyer_id', as: 'buyer' });
Customer.hasMany(UsedBook, { foreignKey: 'buyer_id', as: 'boughtBooks' });

UsedBook.belongsTo(DailyPeriod, { foreignKey: 'daily_period_id', as: 'dailyPeriod' });
UsedBook.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

const db = {
  sequelize,
  Sequelize,
  User,
  Account,
  JournalEntry,
  JournalLine,
  DailyPeriod,
  Denomination,
  Transaction,
  Customer,
  Supplier,
  PurchaseBill,
  ExpenseCategory,
  AuditLog,
  Setting,
  UsedBook
};

module.exports = db;
