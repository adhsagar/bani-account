const express = require('express');
const { Transaction, DailyPeriod, Customer, Supplier, sequelize } = require('../models');
const transactionService = require('../services/transactionService');
const journalEngine = require('../services/journalEngine');
const { Op } = require('sequelize');
const { accountantUp } = require('../middleware/rbac');

const router = express.Router();

// GET /api/reports/daily
router.get('/daily', async (req, res, next) => {
  try {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const cashFlow = await transactionService.getDailyCashFlow(date);
    const period = await DailyPeriod.findOne({ where: { date } });

    res.json({
      date,
      period,
      ...cashFlow
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/range
router.get('/range', accountantUp, async (req, res, next) => {
  try {
    const { start_date, end_date } = req.query;
    if (!start_date || !end_date) {
      return res.status(400).json({ error: 'start_date and end_date are required' });
    }

    const transactions = await Transaction.findAll({
      where: {
        date: { [Op.between]: [start_date, end_date] },
        status: 'active'
      },
      order: [['date', 'ASC']]
    });

    // Aggregate by type and date for chart data
    const summary = {};
    const dailyData = {};
    let totalSales = 0, totalIncome = 0, totalExpenses = 0, totalPurchases = 0;

    for (const txn of transactions) {
      const amount = parseFloat(txn.amount) || 0;
      const fee = parseFloat(txn.fee_amount) || 0;
      const dateKey = txn.date; // YYYY-MM-DD

      if (!summary[txn.type]) {
        summary[txn.type] = { count: 0, total: 0 };
      }
      summary[txn.type].count++;
      summary[txn.type].total += amount;

      if (!dailyData[dateKey]) {
        dailyData[dateKey] = { date: dateKey, sales: 0, expenses: 0, real_income: 0 };
      }

      if (['cash_shop_sale', 'online_shop_sale', 'credit_shop_sale'].includes(txn.type)) {
        totalSales += amount;
        totalIncome += amount;
        dailyData[dateKey].sales += amount;
        dailyData[dateKey].real_income += amount;
      }
      if (['cash_exchange_with_charge', 'esewa_load', 'mobile_recharge'].includes(txn.type)) {
        totalIncome += fee;
        dailyData[dateKey].real_income += fee;
      }
      if (txn.type === 'expense') {
        totalExpenses += amount;
        dailyData[dateKey].expenses += amount;
      }
      if (txn.type === 'purchase_bill') totalPurchases += amount;
    }

    const dailyBreakdown = Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date));

    // Receivable/Payable totals
    const totalReceivable = await Customer.sum('current_balance', { where: { active: true } }) || 0;
    const totalPayable = await Supplier.sum('current_balance', { where: { active: true } }) || 0;

    res.json({
      start_date,
      end_date,
      summary,
      dailyBreakdown,
      totals: {
        sales: totalSales,
        real_income: totalIncome,
        expenses: totalExpenses,
        purchases: totalPurchases,
        customer_receivable: totalReceivable,
        supplier_payable: totalPayable
      },
      transaction_count: transactions.length
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const cashFlow = await transactionService.getDailyCashFlow(today);
    let period = await DailyPeriod.findOne({ where: { status: ['open', 'reopened'] } });
    if (!period) {
      period = await DailyPeriod.findOne({ where: { date: today } });
    }

    // Account balances for dashboard cards
    const balances = {};
    const accountNames = ['Counter Cash', 'Bank Account', 'Sahakari Account', 'Fonepay Settlement', 'eSewa Wallet'];
    for (const name of accountNames) {
      try {
        const result = await journalEngine.getAccountBalance(name);
        balances[name] = result.balance;
      } catch (e) {
        balances[name] = 0;
      }
    }

    const totalReceivable = await Customer.sum('current_balance', { where: { active: true } }) || 0;
    const totalPayable = await Supplier.sum('current_balance', { where: { active: true } }) || 0;

    res.json({
      today,
      period_status: period ? period.status : 'not_opened',
      sales: cashFlow.summary.sales,
      income: cashFlow.summary.income,
      cash_in: cashFlow.cashIn,
      cash_out: cashFlow.cashOut,
      balances,
      customer_receivable: totalReceivable,
      supplier_payable: totalPayable
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
