const express = require('express');
const { Op } = require('sequelize');
const transactionService = require('../services/transactionService');
const { adminUp, staffUp } = require('../middleware/rbac');
const { upload } = require('../middleware/upload');
const { parsePagination } = require('../utils/request');

const router = express.Router();

// POST /api/transactions/upload
router.post('/upload', staffUp, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  res.json({ filePath: `/uploads/${req.file.filename}` });
});

// GET /api/transactions
router.get('/', async (req, res, next) => {
  try {
    const { date, type, status, period_id, customer_id, supplier_id } = req.query;
    const { limit, offset } = parsePagination(req.query);
    const result = await transactionService.getTransactions({
      date,
      type,
      status,
      periodId: period_id,
      customerId: customer_id,
      supplierId: supplier_id,
      limit,
      offset
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/transactions
router.post('/', staffUp, async (req, res, next) => {
  try {
    const transaction = await transactionService.createTransaction(req.body, req.userId);
    res.status(201).json(transaction);
  } catch (error) {
    next(error);
  }
});

// POST /api/transactions/:id/void
router.post('/:id/void', adminUp, async (req, res, next) => {
  try {
    const transactionId = parseInt(req.params.id, 10);
    if (isNaN(transactionId) || transactionId <= 0) {
      return res.status(400).json({ error: 'Invalid transaction ID' });
    }

    const { reason } = req.body;
    if (!reason) return res.status(400).json({ error: 'Void reason is required' });
    if (typeof reason !== 'string' || reason.length < 1 || reason.length > 500) {
      return res.status(400).json({ error: 'Void reason must be 1-500 characters' });
    }

    const transaction = await transactionService.voidTransaction(
      transactionId,
      reason,
      req.userId
    );
    res.json(transaction);
  } catch (error) {
    next(error);
  }
});

// GET /api/transactions/daily-summary
router.get('/daily-summary', async (req, res, next) => {
  try {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const cashFlow = await transactionService.getDailyCashFlow(date);
    res.json(cashFlow);
  } catch (error) {
    next(error);
  }
});

// GET /api/transactions/purchases — purchase bills with full details + attachment
router.get('/purchases', async (req, res, next) => {
  try {
    const db = require('../models');
    const { date, supplier_id, status, limit, offset } = req.query;

    const billWhere = {};
    if (status) billWhere.status = status;
    if (supplier_id) billWhere.supplier_id = parseInt(supplier_id, 10);

    // Date filter on the bill date
    if (date) {
      billWhere.date = date;
    } else if (req.query.start_date && req.query.end_date) {
      billWhere.date = { [Op.between]: [req.query.start_date, req.query.end_date] };
    }

    const bills = await db.PurchaseBill.findAndCountAll({
      where: billWhere,
      include: [
        { model: db.Supplier, attributes: ['id', 'name', 'phone'] },
        {
          model: db.Transaction,
          attributes: ['id', 'payment_method', 'payment_account', 'date', 'status', 'created_at']
        }
      ],
      order: [['date', 'DESC'], ['id', 'DESC']],
      limit: parseInt(limit, 10) || 50,
      offset: parseInt(offset, 10) || 0
    });

    res.json({ rows: bills.rows, count: bills.count });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
