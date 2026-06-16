/**
 * Journal Engine — Double-Entry Accounting Core
 * 
 * Every financial transaction in the system goes through this engine.
 * It creates balanced journal entries where total debits = total credits.
 * 
 * The engine maps each transaction type to its correct debit/credit accounts
 * as defined in the transaction_catalog of the spec.
 */

const { sequelize, JournalEntry, JournalLine, Account } = require('../models');

// Cache account lookups
let accountCache = null;

async function getAccountByName(name) {
  if (!accountCache) {
    const accounts = await Account.findAll();
    accountCache = {};
    accounts.forEach(a => {
      accountCache[a.name] = a;
      accountCache[a.code] = a;
    });
  }
  const account = accountCache[name];
  if (!account) throw new Error(`Account not found: ${name}`);
  return account;
}

function clearAccountCache() {
  accountCache = null;
}

/**
 * Create a balanced journal entry with debit and credit lines.
 * 
 * @param {Object} params
 * @param {string} params.date - Transaction date (YYYY-MM-DD)
 * @param {string} params.narration - Description of the entry
 * @param {string} params.transactionType - Maps to transaction_catalog key
 * @param {number} params.createdBy - User ID
 * @param {Array<{accountName: string, debit?: number, credit?: number}>} params.lines - Journal lines
 * @param {Object} [transaction] - Sequelize transaction for atomicity
 * @returns {Object} Created JournalEntry with lines
 */
async function createJournalEntry({ date, narration, transactionType, createdBy, lines }, transaction) {
  // Validate balanced entry
  const totalDebit = lines.reduce((sum, l) => sum + (parseFloat(l.debit) || 0), 0);
  const totalCredit = lines.reduce((sum, l) => sum + (parseFloat(l.credit) || 0), 0);

  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(`Journal entry is not balanced: DR ${totalDebit} ≠ CR ${totalCredit}`);
  }

  if (totalDebit === 0) {
    throw new Error('Journal entry has zero amounts');
  }

  // Generate reference number
  const count = await JournalEntry.count({
    where: { date },
    ...(transaction ? { transaction } : {})
  });
  const reference = `JE-${date.replace(/-/g, '')}-${String(count + 1).padStart(4, '0')}`;

  // Create entry
  const entry = await JournalEntry.create({
    date,
    reference,
    narration,
    transaction_type: transactionType,
    created_by: createdBy
  }, { transaction });

  // Create lines
  for (const line of lines) {
    const account = await getAccountByName(line.accountName);
    await JournalLine.create({
      journal_entry_id: entry.id,
      account_id: account.id,
      debit: parseFloat(line.debit) || 0,
      credit: parseFloat(line.credit) || 0
    }, { transaction });
  }

  return entry;
}

/**
 * Void a journal entry (reverse it) — no hard deletes.
 */
async function voidJournalEntry(entryId, reason, userId, transaction) {
  const entry = await JournalEntry.findByPk(entryId, {
    include: [JournalLine],
    ...(transaction ? { transaction } : {})
  });

  if (!entry) throw new Error('Journal entry not found');
  if (entry.voided) throw new Error('Journal entry already voided');

  // Mark as voided
  await entry.update({
    voided: true,
    voided_at: new Date(),
    void_reason: reason
  }, { transaction });

  // Create reversing entry
  const reversalLines = entry.journal_lines.map(line => ({
    accountName: null,
    accountId: line.account_id,
    debit: parseFloat(line.credit) || 0,
    credit: parseFloat(line.debit) || 0
  }));

  const count = await JournalEntry.count({
    where: { date: entry.date },
    ...(transaction ? { transaction } : {})
  });
  const reference = `JE-${entry.date.replace(/-/g, '')}-${String(count + 1).padStart(4, '0')}-REV`;

  const reversal = await JournalEntry.create({
    date: entry.date,
    reference,
    narration: `REVERSAL: ${entry.narration} | Reason: ${reason}`,
    transaction_type: entry.transaction_type,
    created_by: userId,
    voided: false
  }, { transaction });

  for (const line of reversalLines) {
    await JournalLine.create({
      journal_entry_id: reversal.id,
      account_id: line.accountId,
      debit: line.debit,
      credit: line.credit
    }, { transaction });
  }

  return reversal;
}

/**
 * Get account balance (sum of debits - credits for asset/expense, credits - debits for liability/income/equity)
 */
async function getAccountBalance(accountNameOrId) {
  let account;
  if (typeof accountNameOrId === 'number') {
    account = await Account.findByPk(accountNameOrId);
  } else {
    account = await getAccountByName(accountNameOrId);
  }

  if (!account) throw new Error('Account not found');

  const result = await JournalLine.findOne({
    attributes: [
      [sequelize.fn('SUM', sequelize.col('debit')), 'total_debit'],
      [sequelize.fn('SUM', sequelize.col('credit')), 'total_credit']
    ],
    where: { account_id: account.id },
    include: [{
      model: JournalEntry,
      where: { voided: false },
      attributes: []
    }],
    raw: true
  });

  const totalDebit = parseFloat(result.total_debit) || 0;
  const totalCredit = parseFloat(result.total_credit) || 0;

  // Normal balance depends on account type
  const debitNormal = ['asset', 'expense'];
  const balance = debitNormal.includes(account.type)
    ? totalDebit - totalCredit
    : totalCredit - totalDebit;

  return {
    account,
    totalDebit,
    totalCredit,
    balance
  };
}

/**
 * Get ledger entries for an account (ordered by date)
 */
async function getAccountLedger(accountNameOrId, { startDate, endDate } = {}) {
  let account;
  if (typeof accountNameOrId === 'number') {
    account = await Account.findByPk(accountNameOrId);
  } else {
    account = await getAccountByName(accountNameOrId);
  }

  if (!account) throw new Error('Account not found');

  const where = { account_id: account.id };
  const entryWhere = { voided: false };

  if (startDate) entryWhere.date = { ...(entryWhere.date || {}), [require('sequelize').Op.gte]: startDate };
  if (endDate) entryWhere.date = { ...(entryWhere.date || {}), [require('sequelize').Op.lte]: endDate };

  const lines = await JournalLine.findAll({
    where,
    include: [{
      model: JournalEntry,
      where: entryWhere,
      attributes: ['id', 'date', 'reference', 'narration', 'transaction_type']
    }],
    order: [[JournalEntry, 'date', 'ASC'], ['id', 'ASC']]
  });

  // Calculate running balance
  const debitNormal = ['asset', 'expense'];
  let runningBalance = 0;

  return lines.map(line => {
    const debit = parseFloat(line.debit) || 0;
    const credit = parseFloat(line.credit) || 0;

    if (debitNormal.includes(account.type)) {
      runningBalance += debit - credit;
    } else {
      runningBalance += credit - debit;
    }

    return {
      date: line.journal_entry.date,
      reference: line.journal_entry.reference,
      narration: line.journal_entry.narration,
      type: line.journal_entry.transaction_type,
      debit,
      credit,
      balance: runningBalance
    };
  });
}

/**
 * Build journal lines for a specific transaction type.
 * This is the core mapping from the spec's transaction_catalog.
 */
function buildJournalLines(transactionType, data) {
  switch (transactionType) {
    case 'cash_shop_sale':
      return [
        { accountName: 'Counter Cash', debit: data.amount },
        { accountName: 'Shop Sales', credit: data.amount }
      ];

    case 'online_shop_sale':
      return [
        { accountName: data.paymentAccount || 'Fonepay Settlement', debit: data.amount },
        { accountName: 'Shop Sales', credit: data.amount }
      ];

    case 'credit_shop_sale':
      return [
        { accountName: 'Customer Receivable', debit: data.amount },
        { accountName: 'Shop Sales', credit: data.amount }
      ];

    case 'customer_payment':
      if (data.paymentMethod === 'cash') {
        return [
          { accountName: 'Counter Cash', debit: data.amount },
          { accountName: 'Customer Receivable', credit: data.amount }
        ];
      }
      return [
        { accountName: data.paymentAccount || 'Fonepay Settlement', debit: data.amount },
        { accountName: 'Customer Receivable', credit: data.amount }
      ];

    case 'cash_exchange_no_charge':
      return [
        { accountName: data.paymentAccount || 'Fonepay Settlement', debit: data.amount },
        { accountName: 'Counter Cash', credit: data.amount }
      ];

    case 'cash_exchange_with_charge':
      return [
        { accountName: data.paymentAccount || 'Fonepay Settlement', debit: data.amount + data.fee },
        { accountName: 'Counter Cash', credit: data.amount },
        { accountName: 'Cash Exchange Service Income', credit: data.fee }
      ];

    case 'esewa_load':
      return [
        { accountName: 'Counter Cash', debit: data.loadAmount + data.fee },
        { accountName: 'eSewa Wallet', credit: data.loadAmount },
        { accountName: 'eSewa Load Service Income', credit: data.fee }
      ];

    case 'mobile_recharge':
      return [
        { accountName: 'Counter Cash', debit: data.rechargeAmount + data.fee },
        { accountName: data.walletAccount || 'eSewa Wallet', credit: data.rechargeAmount },
        { accountName: 'Mobile Recharge Income', credit: data.fee }
      ];

    case 'cash_deposit':
      return [
        { accountName: data.toAccount || 'Bank Account', debit: data.amount },
        { accountName: 'Counter Cash', credit: data.amount }
      ];

    case 'fonepay_settlement':
      return [
        { accountName: 'Bank Account', debit: data.amount },
        { accountName: 'Fonepay Settlement', credit: data.amount }
      ];

    case 'purchase_bill':
      const lines = [
        { accountName: 'Purchase/Stock', debit: data.billAmount }
      ];
      if (data.paidAmount > 0) {
        lines.push({ accountName: data.paymentAccount || 'Counter Cash', credit: data.paidAmount });
      }
      if (data.dueAmount > 0) {
        lines.push({ accountName: 'Supplier Payable', credit: data.dueAmount });
      }
      return lines;

    case 'supplier_payment':
      return [
        { accountName: 'Supplier Payable', debit: data.amount },
        { accountName: data.paymentAccount || 'Counter Cash', credit: data.amount }
      ];

    case 'expense':
      return [
        { accountName: data.expenseAccount, debit: data.amount },
        { accountName: data.paymentAccount || 'Counter Cash', credit: data.amount }
      ];

    case 'owner_capital_added':
      return [
        { accountName: 'Counter Cash', debit: data.amount },
        { accountName: 'Owner Capital', credit: data.amount }
      ];

    case 'owner_withdrawal':
      return [
        { accountName: 'Owner Drawing', debit: data.amount },
        { accountName: 'Counter Cash', credit: data.amount }
      ];

    case 'used_book_seller_credit':
      return [
        { accountName: 'Shop Sales', debit: data.amount },
        { accountName: 'Customer Receivable', credit: data.amount }
      ];

    case 'customer_payout':
      return [
        { accountName: 'Customer Receivable', debit: data.amount },
        { accountName: data.paymentAccount || 'Counter Cash', credit: data.amount }
      ];

    default:
      throw new Error(`Unknown transaction type: ${transactionType}`);
  }
}

module.exports = {
  createJournalEntry,
  voidJournalEntry,
  getAccountBalance,
  getAccountLedger,
  buildJournalLines,
  clearAccountCache
};
