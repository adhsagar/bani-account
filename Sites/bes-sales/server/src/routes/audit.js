const express = require('express');
const { Op } = require('sequelize');
const { AuditLog, User, Setting, Customer, Supplier } = require('../models');
const { adminUp } = require('../middleware/rbac');
const { parsePagination } = require('../utils/request');

const router = express.Router();

// GET /api/audit (Admin and above only)
router.get('/', adminUp, async (req, res, next) => {
  try {
    const { module, action_type, user_id, date_from, date_to } = req.query;
    const { limit, offset } = parsePagination(req.query);
    const where = {};
    if (module) where.module = module;
    if (action_type) where.action_type = action_type;
    if (user_id) where.user_id = user_id;
    if (date_from || date_to) {
      where.created_at = {};
      if (date_from) where.created_at[Op.gte] = new Date(date_from + 'T00:00:00');
      if (date_to) where.created_at[Op.lte] = new Date(date_to + 'T23:59:59');
    }

    const result = await AuditLog.findAndCountAll({
      where,
      include: [
        { model: User, attributes: ['id', 'username', 'full_name', 'role'] }
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/audit/:id/undo (Admin and above only)
const UNDOABLE_ACTIONS = ['change_settings', 'update_user', 'update_customer', 'update_supplier'];

router.post('/:id/undo', adminUp, async (req, res, next) => {
  try {
    const log = await AuditLog.findByPk(req.params.id);
    if (!log) return res.status(404).json({ error: 'Audit log entry not found' });
    if (log.is_undone) return res.status(400).json({ error: 'This action has already been undone' });
    if (!UNDOABLE_ACTIONS.includes(log.action_type)) {
      return res.status(400).json({ error: 'This action cannot be automatically undone' });
    }
    if (!log.old_value) {
      return res.status(400).json({ error: 'No previous state available to restore' });
    }

    if (log.action_type === 'change_settings') {
      for (const [key, value] of Object.entries(log.old_value)) {
        await Setting.update({ value: String(value) }, { where: { key } });
      }
    } else if (log.action_type === 'update_user') {
      const target = await User.findByPk(log.record_id);
      if (!target) return res.status(404).json({ error: 'Target user not found' });
      await target.update(log.old_value);
    } else if (log.action_type === 'update_customer') {
      const target = await Customer.findByPk(log.record_id);
      if (!target) return res.status(404).json({ error: 'Customer not found' });
      await target.update(log.old_value);
    } else if (log.action_type === 'update_supplier') {
      const target = await Supplier.findByPk(log.record_id);
      if (!target) return res.status(404).json({ error: 'Supplier not found' });
      await target.update(log.old_value);
    }

    await log.update({ is_undone: true, undone_by: req.userId, undone_at: new Date() });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'undo_action',
      module: log.module,
      record_id: log.record_id,
      affected_name: log.affected_name,
      old_value: log.new_value,
      new_value: log.old_value,
      reason: `Undid action #${log.id} (${log.action_type})`,
      ip_address: req.ip
    });

    res.json({ message: 'Action successfully undone' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
