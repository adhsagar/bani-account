const express = require('express');
const { ExpenseCategory, Account } = require('../models');
const { adminUp } = require('../middleware/rbac');

const router = express.Router();

// GET /api/expenses/categories
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await ExpenseCategory.findAll({
      where: { active: true },
      include: [{ model: Account, attributes: ['id', 'name', 'code'] }],
      order: [['name', 'ASC']]
    });
    res.json(categories);
  } catch (error) {
    next(error);
  }
});

// POST /api/expenses/categories
router.post('/categories', adminUp, async (req, res, next) => {
  try {
    const { name, account_id } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name is required' });

    const category = await ExpenseCategory.create({ name, account_id });
    res.status(201).json(category);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
