/**
 * Transaction Service
 * 
 * Handles creating, voiding, and querying transactions.
 * Each transaction automatically generates a balanced journal entry
 * through the journal engine.
 */

const { sequelize, Transaction, DailyPeriod, Customer, Supplier, PurchaseBill, AuditLog, User } = require('../models');
const journalEngine = require('./journalEngine');
const emailService = require('./emailService');

/**
 * Create a new transaction with auto-generated journal entry.
 */
async function createTransaction(data, userId) {
  if (data.type === 'purchase_bill' && !data.reference && !data.billNumber) {
    throw new Error('Bill number is required for purchase bills');
  }

  const t = await sequelize.transaction();

  try {
    // Get user details to check roles for back-dating
    const user = await User.findByPk(userId, { transaction: t });
    const userRole = user ? user.role : 'staff';
    const isAdminOrSuper = ['admin', 'super_admin'].includes(userRole);

    const targetDate = data.date || new Date().toISOString().split('T')[0];
    const today = new Date().toISOString().split('T')[0];

    // Find the daily period corresponding to this transaction's date
    let period = await DailyPeriod.findOne({
      where: { date: targetDate },
      transaction: t
    });

    if (period) {
      if (period.status === 'closed') {
        if (!isAdminOrSuper) {
          throw new Error('Cannot add transaction to a closed day. Please ask an Admin to reopen the day.');
        }
      }
    } else {
      // If no period exists for a past date, admins can auto-create it
      if (targetDate < today) {
        if (!isAdminOrSuper) {
          throw new Error('Only administrators can record back-dated transactions.');
        }

        const { Op } = require('sequelize');
        // Carry forward the closing balance of the latest closed day prior to this targetDate
        const previousPeriod = await DailyPeriod.findOne({
          where: {
            status: 'closed',
            date: { [Op.lt]: targetDate }
          },
          order: [['date', 'DESC']],
          transaction: t
        });
        const previousClosingCash = previousPeriod ? parseFloat(previousPeriod.actual_cash || previousPeriod.expected_cash || 0) : 0;

        period = await DailyPeriod.create({
          date: targetDate,
          opening_cash: previousClosingCash,
          previous_closing_cash: previousClosingCash,
          expected_cash: previousClosingCash,
          actual_cash: previousClosingCash,
          cash_total: previousClosingCash,
          status: 'closed',
          opened_by: userId,
          closed_by: userId,
          closed_at: new Date()
        }, { transaction: t });
      } else {
        // Today or future: requires an active open/reopened session
        const activePeriod = await DailyPeriod.findOne({
          where: { status: ['open', 'reopened'] },
          transaction: t
        });
        if (!activePeriod) {
          throw new Error('No active open day session found. Please open the day first.');
        }
        period = activePeriod;
      }
    }

    // Build journal lines based on transaction type
    const journalLines = journalEngine.buildJournalLines(data.type, data);

    // Create journal entry
    const journalEntry = await journalEngine.createJournalEntry({
      date: data.date,
      narration: buildNarration(data),
      transactionType: data.type,
      createdBy: userId,
      lines: journalLines
    }, t);

    // Calculate primary amount for the transaction record
    const amount = calculatePrimaryAmount(data);

    // Create the transaction record
    const transaction = await Transaction.create({
      daily_period_id: period.id,
      type: data.type,
      date: data.date,
      amount: amount,
      secondary_amount: data.type === 'purchase_bill'
        ? (data.billAmount || 0)                        // for purchase_bill: secondary = full bill total
        : (data.secondaryAmount || data.loadAmount || data.rechargeAmount || null),
      fee_amount: data.fee || null,
      payment_method: data.paymentMethod || 'cash',
      payment_account: data.paymentAccount || null,
      customer_id: data.customerId || null,
      supplier_id: data.supplierId || null,
      journal_entry_id: journalEntry.id,
      reference: data.reference || null,
      remarks: data.remarks || null,
      status: data.status || 'active',
      created_by: userId
    }, { transaction: t });

    // Update customer/supplier balance if applicable
    if (data.customerId) {
      await updateCustomerBalance(data, t);
    }
    if (data.supplierId) {
      await updateSupplierBalance(data, t);
    }

    if (data.type === 'purchase_bill') {
      await PurchaseBill.create({
        supplier_id: data.supplierId,
        transaction_id: transaction.id,
        bill_number: data.reference || data.billNumber,
        date: data.date,
        bill_amount: data.billAmount,
        paid_amount: data.paidAmount,
        due_amount: data.dueAmount,
        payment_method: data.paymentMethod,
        payment_account: data.paymentAccount,
        bill_attachment: data.billAttachment || null,
        status: data.dueAmount > 0 ? (data.paidAmount > 0 ? 'partial' : 'pending') : 'paid',
        remarks: data.remarks
      }, { transaction: t });
    }

    // Recalculate daily period cash expected cash / difference
    const cashFlow = await getDailyCashFlow(period.id, t);
    const openingCash = parseFloat(period.opening_cash || 0);
    const expectedCash = openingCash + cashFlow.cashIn - cashFlow.cashOut;
    const actualCash = parseFloat(period.actual_cash || 0);
    const difference = actualCash - expectedCash;

    await period.update({
      expected_cash: expectedCash,
      difference: difference
    }, { transaction: t });

    await t.commit();

    // Audit log for created transaction
    const txnAmount = parseFloat(transaction.amount) || 0;
    let affectedName = data.type.replace(/_/g, ' ');
    if (data.customerId) {
      const customer = await Customer.findByPk(data.customerId);
      if (customer) affectedName = customer.name;
    } else if (data.supplierId) {
      const supplier = await Supplier.findByPk(data.supplierId);
      if (supplier) affectedName = supplier.name;
    }
    await AuditLog.create({
      user_id: userId,
      action_type: 'create_transaction',
      module: 'transactions',
      record_id: transaction.id,
      affected_name: affectedName,
      new_value: { type: data.type, amount: txnAmount, date: data.date, payment_method: data.paymentMethod }
    }).catch(() => {});

    // ── Fire-and-forget notifications (never block the transaction) ──
    // Channel 1: Admin digest — fires for EVERY transaction type
    emailService.notifyAdmin(transaction, {
      customerName: affectedName !== data.type.replace(/_/g, ' ') && data.customerId ? affectedName : undefined,
      supplierName: affectedName !== data.type.replace(/_/g, ' ') && data.supplierId ? affectedName : undefined,
    });

    // Channel 2: Customer receipt — only for customer-facing transactions
    if (data.customerId && ['credit_shop_sale', 'customer_payment'].includes(data.type)) {
      emailService.notifyCustomer(data.customerId, transaction);
    }

    return transaction;
  } catch (error) {
    await t.rollback();
    throw error;
  }
}

/**
 * Void a transaction (no hard delete).
 */
async function voidTransaction(transactionId, reason, userId) {
  const t = await sequelize.transaction();

  try {
    const txn = await Transaction.findByPk(transactionId, { transaction: t });
    if (!txn) throw new Error('Transaction not found');
    if (txn.status === 'void') throw new Error('Transaction already voided');

    // Check permissions if day is closed
    const period = await DailyPeriod.findByPk(txn.daily_period_id, { transaction: t });
    const user = await User.findByPk(userId, { transaction: t });
    const userRole = user ? user.role : 'staff';
    const isAdminOrSuper = ['admin', 'super_admin'].includes(userRole);

    if (period.status === 'closed' && !isAdminOrSuper) {
      throw new Error('Cannot void transaction on a closed day. Please ask an Admin.');
    }

    // Void journal entry (creates reversal)
    if (txn.journal_entry_id) {
      await journalEngine.voidJournalEntry(txn.journal_entry_id, reason, userId, t);
    }

    // Mark transaction as void
    await txn.update({
      status: 'void',
      voided_by: userId,
      voided_at: new Date(),
      void_reason: reason
    }, { transaction: t });

    // Reverse customer/supplier balance changes
    if (txn.customer_id) {
      await reverseCustomerBalance(txn, t);
    }
    if (txn.supplier_id) {
      await reverseSupplierBalance(txn, t);
    }

    // Recalculate daily period totals for this period
    const cashFlow = await getDailyCashFlow(period.id, t);
    const openingCash = parseFloat(period.opening_cash || 0);
    const expectedCash = openingCash + cashFlow.cashIn - cashFlow.cashOut;
    const actualCash = parseFloat(period.actual_cash || 0);
    const difference = actualCash - expectedCash;

    await period.update({
      expected_cash: expectedCash,
      difference: difference
    }, { transaction: t });

    await t.commit();

    await AuditLog.create({
      user_id: userId,
      action_type: 'void_transaction',
      module: 'transactions',
      record_id: transactionId,
      affected_name: `Transaction #${transactionId} (${txn.type.replace(/_/g, ' ')})`,
      old_value: { status: 'active', type: txn.type, amount: txn.amount, date: txn.date },
      new_value: { status: 'void', reason },
      reason
    }).catch(() => {});

    return txn;
  } catch (error) {
    await t.rollback();
    throw error;
  }
}

/**
 * Get transactions for a day with optional filters.
 */
async function getTransactions({ date, type, status, periodId, customerId, supplierId, limit, offset }) {
  const where = {};
  if (date) where.date = date;
  if (type) where.type = type;
  if (status) where.status = status;
  else where.status = 'active';
  if (periodId) where.daily_period_id = periodId;
  if (customerId) where.customer_id = customerId;
  if (supplierId) where.supplier_id = supplierId;

  return Transaction.findAndCountAll({
    where,
    include: [
      { model: Customer, attributes: ['id', 'name', 'phone'] },
      { model: Supplier, attributes: ['id', 'name', 'phone'] }
    ],
    order: [['created_at', 'DESC']],
    limit: limit || 50,
    offset: offset || 0
  });
}

/**
 * Get cash flow summary for a day (used in daily closing).
 */
async function getDailyCashFlow(dateOrPeriodId, transaction = null) {
  const { Op } = require('sequelize');

  let where = { status: 'active' };
  if (typeof dateOrPeriodId === 'number' || (typeof dateOrPeriodId === 'string' && /^\d+$/.test(dateOrPeriodId))) {
    where.daily_period_id = parseInt(dateOrPeriodId, 10);
  } else {
    where.date = dateOrPeriodId;
  }

  const transactions = await Transaction.findAll({
    where,
    transaction
  });

  let cashIn = 0;
  let cashOut = 0;
  const summary = {
    sales: { cash: 0, online: 0, credit: 0, total: 0 },
    cashIn: { sales: 0, customerPayments: 0, serviceCollections: 0, capitalAdded: 0, other: 0, total: 0 },
    cashOut: { expenses: 0, supplierPayments: 0, cashExchange: 0, deposits: 0, ownerWithdrawal: 0, other: 0, total: 0 },
    income: { shopSales: 0, esewaFee: 0, rechargeFee: 0, exchangeFee: 0, other: 0, total: 0 }
  };

  for (const txn of transactions) {
    const amount = parseFloat(txn.amount) || 0;
    const fee = parseFloat(txn.fee_amount) || 0;
    const secondary = parseFloat(txn.secondary_amount) || 0;

    switch (txn.type) {
      case 'cash_shop_sale':
        summary.sales.cash += amount;
        summary.sales.total += amount;
        summary.cashIn.sales += amount;
        summary.income.shopSales += amount;
        cashIn += amount;
        break;

      case 'online_shop_sale':
        summary.sales.online += amount;
        summary.sales.total += amount;
        summary.income.shopSales += amount;
        break;

      case 'credit_shop_sale':
        summary.sales.credit += amount;
        summary.sales.total += amount;
        summary.income.shopSales += amount;
        break;

      case 'customer_payment':
        if (txn.payment_method === 'cash') {
          summary.cashIn.customerPayments += amount;
          cashIn += amount;
        }
        break;

      case 'cash_exchange_no_charge':
        summary.cashOut.cashExchange += amount;
        cashOut += amount;
        break;

      case 'cash_exchange_with_charge':
        summary.cashOut.cashExchange += amount;
        cashOut += amount;
        summary.income.exchangeFee += fee;
        break;

      case 'esewa_load':
        summary.cashIn.serviceCollections += secondary + fee;
        summary.income.esewaFee += fee;
        cashIn += secondary + fee;
        break;

      case 'mobile_recharge':
        summary.cashIn.serviceCollections += secondary + fee;
        summary.income.rechargeFee += fee;
        cashIn += secondary + fee;
        break;

      case 'cash_deposit':
        summary.cashOut.deposits += amount;
        cashOut += amount;
        break;

      case 'supplier_payment':
        if (txn.payment_method === 'cash' || !txn.payment_method) {
          summary.cashOut.supplierPayments += amount;
          cashOut += amount;
        }
        break;

      case 'expense':
        if (txn.payment_method === 'cash' || !txn.payment_method) {
          summary.cashOut.expenses += amount;
          cashOut += amount;
        }
        break;

      case 'customer_payout':
        if (txn.payment_method === 'cash' || !txn.payment_method) {
          summary.cashOut.other += amount;
          cashOut += amount;
        }
        break;

      case 'owner_capital_added':
        summary.cashIn.capitalAdded += amount;
        cashIn += amount;
        break;

      case 'owner_withdrawal':
        summary.cashOut.ownerWithdrawal += amount;
        cashOut += amount;
        break;

      case 'purchase_bill':
        const paidCash = parseFloat(txn.amount) || 0;
        if (txn.payment_method === 'cash' || !txn.payment_method) {
          summary.cashOut.supplierPayments += paidCash;
          cashOut += paidCash;
        }
        break;
    }
  }

  summary.cashIn.total = cashIn;
  summary.cashOut.total = cashOut;
  summary.income.total = summary.income.shopSales + summary.income.esewaFee + 
                          summary.income.rechargeFee + summary.income.exchangeFee + summary.income.other;

  return { cashIn, cashOut, summary, transactions };
}

// ── Helpers ──

function buildNarration(data) {
  const narrations = {
    cash_shop_sale: `Cash sale - NPR ${data.amount}`,
    online_shop_sale: `Online sale via ${data.paymentAccount || 'Fonepay'} - NPR ${data.amount}`,
    credit_shop_sale: `Credit sale - NPR ${data.amount}`,
    customer_payment: `Payment received from customer - NPR ${data.amount}`,
    cash_exchange_no_charge: `Cash exchange (no fee) - NPR ${data.amount}`,
    cash_exchange_with_charge: `Cash exchange NPR ${data.amount} + fee NPR ${data.fee}`,
    esewa_load: `eSewa load NPR ${data.loadAmount} + fee NPR ${data.fee}`,
    mobile_recharge: `Mobile recharge NPR ${data.rechargeAmount} + fee NPR ${data.fee}`,
    cash_deposit: `Cash deposit to ${data.toAccount || 'Bank'} - NPR ${data.amount}`,
    fonepay_settlement: `Fonepay settlement to bank - NPR ${data.amount}`,
    purchase_bill: `Purchase from supplier - NPR ${data.billAmount}`,
    supplier_payment: `Payment to supplier - NPR ${data.amount}`,
    expense: `Expense: ${data.expenseCategory || 'General'} - NPR ${data.amount}`,
    owner_capital_added: `Owner capital added - NPR ${data.amount}`,
    owner_withdrawal: `Owner withdrawal - NPR ${data.amount}`
  };
  return narrations[data.type] || `Transaction: ${data.type} - NPR ${data.amount}`;
}

function calculatePrimaryAmount(data) {
  switch (data.type) {
    case 'purchase_bill':
      return data.paidAmount || 0;
    case 'esewa_load':
      return data.loadAmount + data.fee;
    case 'mobile_recharge':
      return data.rechargeAmount + data.fee;
    case 'cash_exchange_with_charge':
      return data.amount;
    default:
      return data.amount;
  }
}

async function updateCustomerBalance(data, t) {
  const customer = await Customer.findByPk(data.customerId, { transaction: t });
  if (!customer) return;

  let balanceChange = 0;
  if (data.type === 'credit_shop_sale') {
    balanceChange = data.amount; // Customer owes more
  } else if (data.type === 'customer_payment') {
    balanceChange = -data.amount; // Customer paid
  } else if (data.type === 'used_book_seller_credit') {
    balanceChange = -data.amount; // Shop owes customer more
  } else if (data.type === 'customer_payout') {
    balanceChange = data.amount; // Shop paid customer (reduces shop's liability)
  }

  if (balanceChange !== 0) {
    await customer.update({
      current_balance: parseFloat(customer.current_balance) + balanceChange
    }, { transaction: t });
  }
}

async function reverseCustomerBalance(txn, t) {
  const customer = await Customer.findByPk(txn.customer_id, { transaction: t });
  if (!customer) return;

  let balanceChange = 0;
  const amount = parseFloat(txn.amount);
  if (txn.type === 'credit_shop_sale') {
    balanceChange = -amount;
  } else if (txn.type === 'customer_payment') {
    balanceChange = amount;
  } else if (txn.type === 'used_book_seller_credit') {
    balanceChange = amount;
  } else if (txn.type === 'customer_payout') {
    balanceChange = -amount;
  }

  if (balanceChange !== 0) {
    await customer.update({
      current_balance: parseFloat(customer.current_balance) + balanceChange
    }, { transaction: t });
  }
}

async function updateSupplierBalance(data, t) {
  const supplier = await Supplier.findByPk(data.supplierId, { transaction: t });
  if (!supplier) return;

  let balanceChange = 0;
  if (data.type === 'purchase_bill') {
    balanceChange = data.dueAmount || 0; // Shop owes more
  } else if (data.type === 'supplier_payment') {
    balanceChange = -data.amount; // Shop paid
  }

  if (balanceChange !== 0) {
    await supplier.update({
      current_balance: parseFloat(supplier.current_balance) + balanceChange
    }, { transaction: t });
  }
}

async function reverseSupplierBalance(txn, t) {
  const supplier = await Supplier.findByPk(txn.supplier_id, { transaction: t });
  if (!supplier) return;

  let balanceChange = 0;
  if (txn.type === 'purchase_bill') {
    // Reverse the due_amount that was added to the supplier balance.
    // Load it from PurchaseBill because txn.amount only stores the paid portion.
    const bill = await PurchaseBill.findOne({ where: { transaction_id: txn.id }, transaction: t });
    const dueAmount = bill ? parseFloat(bill.due_amount) : parseFloat(txn.secondary_amount || txn.amount);
    balanceChange = -dueAmount;
  } else if (txn.type === 'supplier_payment') {
    balanceChange = parseFloat(txn.amount); // reverse the payment
  }

  if (balanceChange !== 0) {
    await supplier.update({
      current_balance: parseFloat(supplier.current_balance) + balanceChange
    }, { transaction: t });
  }
}

module.exports = {
  createTransaction,
  voidTransaction,
  getTransactions,
  getDailyCashFlow
};
