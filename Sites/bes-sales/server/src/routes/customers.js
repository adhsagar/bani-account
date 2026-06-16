const express = require('express');
const { Customer, Transaction, AuditLog, sequelize } = require('../models');
const journalEngine = require('../services/journalEngine');
const { Op } = require('sequelize');
const { staffUp } = require('../middleware/rbac');
const { parsePagination } = require('../utils/request');
const { validateEmail, validatePhone, validateStringLength, validatePositiveNumber, sanitizeString, sanitizeEmail, sanitizePhone, sanitizeNumber } = require('../middleware/validation');

const router = express.Router();

// GET /api/customers
router.get('/', async (req, res, next) => {
  try {
    const { search, type, active } = req.query;
    const { limit, offset } = parsePagination(req.query);
    const where = {};
    if (type) where.type = type;
    if (active !== undefined) where.active = active === 'true';
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } }
      ];
    }

    const result = await Customer.findAndCountAll({
      where,
      order: [['name', 'ASC']],
      limit,
      offset
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /api/customers/:id
router.get('/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findByPk(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json(customer);
  } catch (error) {
    next(error);
  }
});

// POST /api/customers
router.post('/', staffUp, async (req, res, next) => {
  try {
    const { name, phone, email, address, institution, type, opening_balance, credit_limit, notes } = req.body;

    if (!name) return res.status(400).json({ error: 'Customer name is required' });
    if (!validateStringLength(name, 1, 100)) return res.status(400).json({ error: 'Customer name must be 1-100 characters' });

    if (email && !validateEmail(email)) return res.status(400).json({ error: 'Invalid email format' });
    if (phone && !validatePhone(phone)) return res.status(400).json({ error: 'Invalid phone format' });
    if (address && !validateStringLength(address, 0, 255)) return res.status(400).json({ error: 'Address must not exceed 255 characters' });
    if (institution && !validateStringLength(institution, 0, 100)) return res.status(400).json({ error: 'Institution must not exceed 100 characters' });
    if (notes && !validateStringLength(notes, 0, 500)) return res.status(400).json({ error: 'Notes must not exceed 500 characters' });

    if (opening_balance && !validatePositiveNumber(opening_balance)) return res.status(400).json({ error: 'Opening balance must be a positive number' });
    if (credit_limit && !validatePositiveNumber(credit_limit)) return res.status(400).json({ error: 'Credit limit must be a positive number' });

    const parsedCreditLimit = (credit_limit === '' || credit_limit === undefined || credit_limit === null) ? null : sanitizeNumber(credit_limit);

    const customer = await Customer.create({
      name: sanitizeString(name),
      phone: phone ? sanitizePhone(phone) : null,
      email: email ? sanitizeEmail(email) : null,
      address: address ? sanitizeString(address) : null,
      institution: institution ? sanitizeString(institution) : null,
      type: type || 'regular',
      opening_balance: opening_balance ? sanitizeNumber(opening_balance) : 0,
      current_balance: opening_balance ? sanitizeNumber(opening_balance) : 0,
      credit_limit: parsedCreditLimit,
      notes: notes ? sanitizeString(notes) : null
    });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'create_customer',
      module: 'customers',
      record_id: customer.id,
      affected_name: customer.name,
      new_value: { name, phone, email, type: customer.type },
      ip_address: req.ip
    });

    res.status(201).json(customer);
  } catch (error) {
    next(error);
  }
});

// PUT /api/customers/:id
router.put('/:id', staffUp, async (req, res, next) => {
  try {
    const customerId = parseInt(req.params.id, 10);
    if (isNaN(customerId) || customerId <= 0) {
      return res.status(400).json({ error: 'Invalid customer ID' });
    }

    const customer = await Customer.findByPk(customerId);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const { name, phone, email, address, institution, type, credit_limit, notes, active } = req.body;

    if (name && !validateStringLength(name, 1, 100)) return res.status(400).json({ error: 'Customer name must be 1-100 characters' });
    if (email && !validateEmail(email)) return res.status(400).json({ error: 'Invalid email format' });
    if (phone && !validatePhone(phone)) return res.status(400).json({ error: 'Invalid phone format' });
    if (address && !validateStringLength(address, 0, 255)) return res.status(400).json({ error: 'Address must not exceed 255 characters' });
    if (institution && !validateStringLength(institution, 0, 100)) return res.status(400).json({ error: 'Institution must not exceed 100 characters' });
    if (notes && !validateStringLength(notes, 0, 500)) return res.status(400).json({ error: 'Notes must not exceed 500 characters' });
    if (credit_limit && !validatePositiveNumber(credit_limit)) return res.status(400).json({ error: 'Credit limit must be a positive number' });

    const parsedCreditLimit = (credit_limit === '' || credit_limit === undefined || credit_limit === null) ? null : sanitizeNumber(credit_limit);

    const oldValues = { name: customer.name, phone: customer.phone, email: customer.email, address: customer.address, institution: customer.institution, type: customer.type, credit_limit: customer.credit_limit, notes: customer.notes, active: customer.active };
    await customer.update({
      name: name ? sanitizeString(name) : customer.name,
      phone: phone !== undefined ? (phone ? sanitizePhone(phone) : null) : customer.phone,
      email: email !== undefined ? (email ? sanitizeEmail(email) : null) : customer.email,
      address: address !== undefined ? (address ? sanitizeString(address) : null) : customer.address,
      institution: institution !== undefined ? (institution ? sanitizeString(institution) : null) : customer.institution,
      type: type !== undefined ? type : customer.type,
      credit_limit: credit_limit !== undefined ? parsedCreditLimit : customer.credit_limit,
      notes: notes !== undefined ? (notes ? sanitizeString(notes) : null) : customer.notes,
      active: active !== undefined ? active : customer.active
    });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'update_customer',
      module: 'customers',
      record_id: customer.id,
      affected_name: customer.name,
      old_value: oldValues,
      new_value: { name, phone, email, address, institution, type, credit_limit: parsedCreditLimit, notes, active },
      ip_address: req.ip
    });

    res.json(customer);
  } catch (error) {
    next(error);
  }
});

// GET /api/customers/:id/ledger
router.get('/:id/ledger', async (req, res, next) => {
  try {
    const customer = await Customer.findByPk(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const { start_date, end_date } = req.query;
    const where = {
      customer_id: req.params.id,
      status: 'active'
    };
    if (start_date || end_date) {
      where.date = {};
      if (start_date) where.date[Op.gte] = start_date;
      if (end_date) where.date[Op.lte] = end_date;
    }

    const transactions = await Transaction.findAll({
      where,
      order: [['date', 'ASC'], ['id', 'ASC']]
    });

    // Build ledger with running balance
    let balance = parseFloat(customer.opening_balance) || 0;
    const ledger = transactions.map(txn => {
      const amount = parseFloat(txn.amount);
      let debit = 0, credit = 0;

      if (txn.type === 'credit_shop_sale') {
        debit = amount;
        balance += amount;
      } else if (txn.type === 'customer_payment') {
        credit = amount;
        balance -= amount;
      }

      return {
        date: txn.date,
        details: txn.remarks || txn.type.replace(/_/g, ' '),
        reference: txn.reference,
        debit,
        credit,
        balance
      };
    });

    res.json({ customer, ledger, current_balance: balance });
  } catch (error) {
    next(error);
  }
});

// GET /api/customers/:id/statement
router.get('/:id/statement', async (req, res, next) => {
  try {
    const customer = await Customer.findByPk(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const { start_date, end_date } = req.query;
    const where = { customer_id: req.params.id, status: 'active' };
    if (start_date || end_date) {
      where.date = {};
      if (start_date) where.date[Op.gte] = start_date;
      if (end_date) where.date[Op.lte] = end_date;
    }

    const transactions = await Transaction.findAll({ where, order: [['date', 'ASC']] });

    const totalSales = transactions
      .filter(t => t.type === 'credit_shop_sale')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const totalPayments = transactions
      .filter(t => t.type === 'customer_payment')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    res.json({
      customer,
      summary: {
        opening_balance: parseFloat(customer.opening_balance),
        total_credit_sales: totalSales,
        total_payments: totalPayments,
        closing_balance: parseFloat(customer.current_balance)
      },
      transactions
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
