const express = require('express');
const { Account } = require('../models');
const journalEngine = require('../services/journalEngine');

const router = express.Router();

// GET /api/accounts - Chart of Accounts
router.get('/', async (req, res, next) => {
  try {
    const { type } = req.query;
    const where = {};
    if (type) where.type = type;

    const accounts = await Account.findAll({
      where,
      order: [['type', 'ASC'], ['code', 'ASC']]
    });

    // Group by type
    const grouped = {
      asset: accounts.filter(a => a.type === 'asset'),
      liability: accounts.filter(a => a.type === 'liability'),
      income: accounts.filter(a => a.type === 'income'),
      expense: accounts.filter(a => a.type === 'expense'),
      equity: accounts.filter(a => a.type === 'equity')
    };

    res.json({ accounts, grouped });
  } catch (error) {
    next(error);
  }
});

// GET /api/accounts/balances
router.get('/balances', async (req, res, next) => {
  try {
    const accounts = await Account.findAll({ where: { active: true } });
    const balances = [];

    for (const account of accounts) {
      const result = await journalEngine.getAccountBalance(account.id);
      balances.push({
        id: account.id,
        code: account.code,
        name: account.name,
        type: account.type,
        balance: result.balance
      });
    }

    res.json({ balances });
  } catch (error) {
    next(error);
  }
});

// GET /api/accounts/:id/ledger
router.get('/:id/ledger', async (req, res, next) => {
  try {
    const { start_date, end_date } = req.query;
    const ledger = await journalEngine.getAccountLedger(
      parseInt(req.params.id),
      { startDate: start_date, endDate: end_date }
    );
    const balance = await journalEngine.getAccountBalance(parseInt(req.params.id));

    res.json({ account: balance.account, ledger, balance: balance.balance });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
