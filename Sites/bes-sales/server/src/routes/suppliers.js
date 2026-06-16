const express = require('express');
const { Supplier, Transaction, PurchaseBill, AuditLog, sequelize } = require('../models');
const { Op } = require('sequelize');
const { staffUp } = require('../middleware/rbac');
const { parsePagination } = require('../utils/request');
const { validatePhone, validateStringLength, validatePositiveNumber, sanitizeString, sanitizePhone, sanitizeNumber } = require('../middleware/validation');

const router = express.Router();

// GET /api/suppliers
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

    const result = await Supplier.findAndCountAll({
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

// GET /api/suppliers/:id
router.get('/:id', async (req, res, next) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });
    res.json(supplier);
  } catch (error) {
    next(error);
  }
});

// POST /api/suppliers
router.post('/', staffUp, async (req, res, next) => {
  try {
    const { name, phone, address, type, opening_balance, notes } = req.body;

    if (!name) return res.status(400).json({ error: 'Supplier name is required' });
    if (!validateStringLength(name, 1, 100)) return res.status(400).json({ error: 'Supplier name must be 1-100 characters' });

    if (phone && !validatePhone(phone)) return res.status(400).json({ error: 'Invalid phone format' });
    if (address && !validateStringLength(address, 0, 255)) return res.status(400).json({ error: 'Address must not exceed 255 characters' });
    if (notes && !validateStringLength(notes, 0, 500)) return res.status(400).json({ error: 'Notes must not exceed 500 characters' });

    if (opening_balance && !validatePositiveNumber(opening_balance)) return res.status(400).json({ error: 'Opening balance must be a positive number' });

    const supplier = await Supplier.create({
      name: sanitizeString(name),
      phone: phone ? sanitizePhone(phone) : null,
      address: address ? sanitizeString(address) : null,
      type: type || 'other',
      opening_balance: opening_balance ? sanitizeNumber(opening_balance) : 0,
      current_balance: opening_balance ? sanitizeNumber(opening_balance) : 0,
      notes: notes ? sanitizeString(notes) : null
    });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'create_supplier',
      module: 'suppliers',
      record_id: supplier.id,
      affected_name: supplier.name,
      new_value: { name, phone, address, type: supplier.type },
      ip_address: req.ip
    });

    res.status(201).json(supplier);
  } catch (error) {
    next(error);
  }
});

// PUT /api/suppliers/:id
router.put('/:id', staffUp, async (req, res, next) => {
  try {
    const supplierId = parseInt(req.params.id, 10);
    if (isNaN(supplierId) || supplierId <= 0) {
      return res.status(400).json({ error: 'Invalid supplier ID' });
    }

    const supplier = await Supplier.findByPk(supplierId);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

    const { name, phone, address, type, notes, active } = req.body;

    if (name && !validateStringLength(name, 1, 100)) return res.status(400).json({ error: 'Supplier name must be 1-100 characters' });
    if (phone && !validatePhone(phone)) return res.status(400).json({ error: 'Invalid phone format' });
    if (address && !validateStringLength(address, 0, 255)) return res.status(400).json({ error: 'Address must not exceed 255 characters' });
    if (notes && !validateStringLength(notes, 0, 500)) return res.status(400).json({ error: 'Notes must not exceed 500 characters' });

    const oldValues = { name: supplier.name, phone: supplier.phone, address: supplier.address, type: supplier.type, notes: supplier.notes, active: supplier.active };
    await supplier.update({
      name: name ? sanitizeString(name) : supplier.name,
      phone: phone !== undefined ? (phone ? sanitizePhone(phone) : null) : supplier.phone,
      address: address !== undefined ? (address ? sanitizeString(address) : null) : supplier.address,
      type: type !== undefined ? type : supplier.type,
      notes: notes !== undefined ? (notes ? sanitizeString(notes) : null) : supplier.notes,
      active: active !== undefined ? active : supplier.active
    });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'update_supplier',
      module: 'suppliers',
      record_id: supplier.id,
      affected_name: supplier.name,
      old_value: oldValues,
      new_value: { name, phone, address, type, notes, active },
      ip_address: req.ip
    });

    res.json(supplier);
  } catch (error) {
    next(error);
  }
});

// GET /api/suppliers/:id/ledger
router.get('/:id/ledger', async (req, res, next) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

    const { start_date, end_date } = req.query;
    const where = { supplier_id: req.params.id, status: 'active' };
    if (start_date || end_date) {
      where.date = {};
      if (start_date) where.date[Op.gte] = start_date;
      if (end_date) where.date[Op.lte] = end_date;
    }

    const transactions = await Transaction.findAll({
      where,
      order: [['date', 'ASC'], ['id', 'ASC']]
    });

    let balance = parseFloat(supplier.opening_balance) || 0;
    const ledger = transactions.map(txn => {
      const amount = parseFloat(txn.amount);
      let debit = 0, credit = 0;

      if (txn.type === 'purchase_bill') {
        credit = amount;
        balance += amount;
      } else if (txn.type === 'supplier_payment') {
        debit = amount;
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

    res.json({ supplier, ledger, current_balance: balance });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
