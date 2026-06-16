const { sequelize, DailyPeriod, Transaction } = require('../models');
const { createTransaction } = require('./transactionService');

/**
 * Processes a historical day's data submitted by an admin.
 * Creates a DailyPeriod and summary transactions.
 * @param {object} data - The historical data for the day.
 * @param {number} userId - The ID of the user performing the action.
 * @returns {object} A summary of the actions taken.
 */
async function processHistoricalDay(data, userId) {
  const {
    date,
    opening_cash,
    closing_cash,
    fonepay_total,
    total_cash_sales,
    total_credit_sales,
    total_expenses,
  } = data;

  if (!date) {
    throw new Error('Date is required for back-dating.');
  }

  // Check if a period for this date already exists
  const existingPeriod = await DailyPeriod.findOne({ where: { date } });
  if (existingPeriod) {
    throw new Error(`A daily period for ${date} already exists. Historical entry is only for dates without records.`);
  }
  
  const transactions = [];
  let journals_created = 0;

  return sequelize.transaction(async (t) => {
    // 1. Create the DailyPeriod
    const dailyPeriod = await DailyPeriod.create({
      date,
      opening_cash: opening_cash || 0,
      cash_total: closing_cash || 0,
      fonepay_total: fonepay_total || 0,
      status: 'closed', // Historical records are always closed
      created_by: userId,
      remarks: 'Historical data entry'
    }, { transaction: t });

    // 2. Create summary transaction for Cash Sales
    if (total_cash_sales > 0) {
      const tx = await createTransaction({
        type: 'cash_shop_sale',
        amount: total_cash_sales,
        date,
        remarks: 'Historical cash sales summary',
        daily_period_id: dailyPeriod.id,
        created_by: userId,
      }, { transaction: t });
      transactions.push({ type: 'Cash Sales', amount: total_cash_sales, txId: tx.id });
      journals_created++;
    }

    // 3. Create summary transaction for Online Sales (from fonepay_total)
    if (fonepay_total > 0) {
        const tx = await createTransaction({
            type: 'online_shop_sale',
            amount: fonepay_total,
            date,
            remarks: 'Historical online sales summary',
            daily_period_id: dailyPeriod.id,
            created_by: userId,
        }, { transaction: t });
        transactions.push({ type: 'Online Sales', amount: fonepay_total, txId: tx.id });
        journals_created++;
    }

    // 4. Create summary transaction for Credit Sales
    if (total_credit_sales > 0) {
        // For historical credit sales, we can't link to a specific customer easily.
        // We will create a journal entry that hits a "Historical Credit Sales" suspense account.
        // This is an advanced implementation. For now, we'll just log it.
        // A more complete implementation would require selecting a customer or using a generic one.
      const tx = await createTransaction({
        type: 'credit_shop_sale',
        amount: total_credit_sales,
        date,
        remarks: 'Historical credit sales summary (unlinked)',
        daily_period_id: dailyPeriod.id,
        created_by: userId,
        // customerId would be needed here for a full implementation
      }, { transaction: t });
      transactions.push({ type: 'Credit Sales', amount: total_credit_sales, txId: tx.id });
      journals_created++;
    }

    // 5. Create summary transaction for Expenses
    if (total_expenses > 0) {
      const tx = await createTransaction({
        type: 'expense',
        amount: total_expenses,
        date,
        remarks: 'Historical expenses summary',
        daily_period_id: dailyPeriod.id,
        created_by: userId,
        // expense_category_id would be needed for a full implementation
      }, { transaction: t });
      transactions.push({ type: 'Expenses', amount: total_expenses, txId: tx.id });
      journals_created++;
    }
    
    // Calculate cash difference
    const cashIn = total_cash_sales || 0;
    const cashOut = total_expenses || 0;
    const expectedCash = (opening_cash || 0) + cashIn - cashOut;
    const cash_difference = (closing_cash || 0) - expectedCash;

    await dailyPeriod.update({
        cash_difference
    }, { transaction: t });

    return {
      date,
      daily_period_status: 'created_and_closed',
      cash_difference,
      cash_difference_status: cash_difference > 0 ? 'excess' : cash_difference < 0 ? 'shortage' : 'matched',
      journals_created,
      transactions,
    };
  });
}

module.exports = {
  processHistoricalDay,
};
