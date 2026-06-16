const express = require('express');
const { DailyPeriod, Denomination, Transaction, AuditLog, sequelize } = require('../models');
const transactionService = require('../services/transactionService');
const { adminUp, staffUp } = require('../middleware/rbac');
const { parsePagination } = require('../utils/request');

const router = express.Router();

const DENOMINATIONS = [1000, 500, 100, 50, 20, 10, 5];

// GET /api/daily-periods/today
router.get('/today', async (req, res, next) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    // First check for any active session
    let period = await DailyPeriod.findOne({
      where: { status: ['open', 'reopened'] },
      include: [{ model: Denomination, order: [['denomination', 'DESC']] }]
    });

    // If no active session, find if there's a closed session for today
    if (!period) {
      period = await DailyPeriod.findOne({
        where: { date: today },
        include: [{ model: Denomination, order: [['denomination', 'DESC']] }]
      });
    }

    if (!period) {
      const lastClosed = await DailyPeriod.findOne({
        where: { status: 'closed' },
        include: [{ model: Denomination, order: [['denomination', 'DESC']] }],
        order: [['date', 'DESC'], ['id', 'DESC']]
      });
      const previousClosing = lastClosed ? parseFloat(lastClosed.actual_cash) : 0;
      return res.json({
        period: null,
        status: 'not_opened',
        previous_closing_cash: previousClosing,
        previous_denominations: lastClosed ? lastClosed.denominations : []
      });
    }

    // Get cash flow summary
    const cashFlow = await transactionService.getDailyCashFlow(period.id);

    res.json({ period, cashFlow, status: period.status });
  } catch (error) {
    next(error);
  }
});

// GET /api/daily-periods/history
router.get('/history', async (req, res, next) => {
  try {
    const { limit, offset } = parsePagination(req.query, { limit: 30 });
    const periods = await DailyPeriod.findAndCountAll({
      order: [['date', 'DESC']],
      limit,
      offset
    });
    res.json(periods);
  } catch (error) {
    next(error);
  }
});

// GET /api/daily-periods/audit-log (Admin+ only) — denomination audit history
router.get('/audit-log', adminUp, async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const Op = require('sequelize').Op;
    const where = { status: 'closed' };

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date[Op.gte] = startDate;
      if (endDate) where.date[Op.lte] = endDate;
    }

    const { User } = require('../models');
    const periods = await DailyPeriod.findAll({
      where,
      include: [
        { model: Denomination, order: [['denomination', 'DESC']] },
        { model: User, as: 'closer', attributes: ['id', 'full_name'] }
      ],
      order: [['date', 'DESC']]
    });

    // Transform periods to include denomination JSON and update tracking
    const closings = await Promise.all(periods.map(async (period) => {
      const denomObj = {};
      if (period.denominations && period.denominations.length > 0) {
        period.denominations.forEach(d => {
          denomObj[d.denomination] = d.count;
        });
      }

      // Check if there were updates after the close
      const updates = await AuditLog.findOne({
        where: {
          record_id: period.id,
          action_type: 'update_day_totals',
          module: 'daily_period',
          createdAt: { [Op.gt]: period.closed_at }
        },
        order: [['createdAt', 'DESC']]
      });

      // Get the user info for the update if it exists
      let updatedByName = null;
      if (updates) {
        const updateUser = await User.findByPk(updates.user_id, {
          attributes: ['full_name']
        });
        updatedByName = updateUser?.full_name || null;
      }

      return {
        id: period.id,
        date: period.date,
        opening_cash: parseFloat(period.opening_cash),
        expected_cash: parseFloat(period.expected_cash),
        cash_total: parseFloat(period.actual_cash),
        fonepay_total: parseFloat(period.fonepay_total || 0),
        difference: parseFloat(period.difference),
        denominations: denomObj,
        denominations_updated: null, // No separate update tracking in current schema
        was_updated: !!updates,
        updated_by: updatedByName,
        updated_at: updates?.createdAt || null,
        mismatch_reason: period.mismatch_reason,
        remarks: period.remarks
      };
    }));

    res.json({ closings });
  } catch (error) {
    next(error);
  }
});

// GET /api/daily-periods/:id
router.get('/:id', async (req, res, next) => {
  try {
    const period = await DailyPeriod.findByPk(req.params.id, {
      include: [{ model: Denomination }]
    });
    if (!period) return res.status(404).json({ error: 'Period not found' });

    const cashFlow = await transactionService.getDailyCashFlow(period.id);
    res.json({ period, cashFlow });
  } catch (error) {
    next(error);
  }
});

// POST /api/daily-periods/open
router.post('/open', staffUp, async (req, res, next) => {
  try {
    const { date, opening_cash, remarks } = req.body;
    const targetDate = date || new Date().toISOString().split('T')[0];
    const today = new Date().toISOString().split('T')[0];
    const isAdminOrSuper = ['admin', 'super_admin'].includes(req.user.role);

    // If opening today or future, enforce only one active open session
    if (targetDate >= today) {
      const active = await DailyPeriod.findOne({ where: { status: ['open', 'reopened'] } });
      if (active) {
        return res.status(400).json({ error: 'There is already an active day session open. Please close it first.', period: active });
      }
    } else {
      // Opening a back-dated session: only allowed for admins
      if (!isAdminOrSuper) {
        return res.status(403).json({ error: 'Only administrators can open back-dated sessions.' });
      }
    }

    // Check if already opened
    const existing = await DailyPeriod.findOne({ where: { date: targetDate } });
    if (existing) {
      return res.status(409).json({ error: 'Day already opened for this date', period: existing });
    }

    // Get previous day's closing (closest closed day prior to targetDate)
    const { Op } = require('sequelize');
    const previousPeriod = await DailyPeriod.findOne({
      where: {
        status: 'closed',
        date: { [Op.lt]: targetDate }
      },
      order: [['date', 'DESC']]
    });

    const previousClosingCash = previousPeriod ? parseFloat(previousPeriod.actual_cash || previousPeriod.expected_cash || 0) : 0;
    const openingCash = parseFloat(opening_cash);

    let openingMismatchReason = null;
    if (previousPeriod && Math.abs(openingCash - previousClosingCash) > 0.01) {
      openingMismatchReason = req.body.opening_mismatch_reason || 'Mismatch not explained';
    }

    const period = await DailyPeriod.create({
      date: targetDate,
      opening_cash: openingCash,
      previous_closing_cash: previousClosingCash,
      opening_mismatch_reason: openingMismatchReason,
      status: 'open',
      opened_by: req.userId,
      remarks
    });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'open_day',
      module: 'daily_period',
      record_id: period.id,
      new_value: { date: targetDate, opening_cash: openingCash },
      ip_address: req.ip
    });

    res.status(201).json({ period, previous_closing_cash: previousClosingCash });
  } catch (error) {
    next(error);
  }
});

// POST /api/daily-periods/:id/close
router.post('/:id/close', staffUp, async (req, res, next) => {
  try {
    const period = await DailyPeriod.findByPk(req.params.id);
    if (!period) return res.status(404).json({ error: 'Period not found' });
    if (period.status === 'closed') return res.status(409).json({ error: 'Day already closed' });

    const { fonepay_total, cash_total, remarks, denominations, mismatch_reason, bank_deposit } = req.body;

    if (bank_deposit !== undefined && parseFloat(bank_deposit) > 0) {
      await transactionService.createTransaction({
        type: 'cash_deposit',
        date: period.date,
        amount: parseFloat(bank_deposit),
        fromAccount: 'Counter Cash',
        toAccount: 'Bank Account',
        remarks: 'Deposited to bank during closing'
      }, req.userId);
    }

    const t = await sequelize.transaction();
    try {
      // Optional denomination count (kept for backward compat but not required)
      let actualCash = cash_total !== undefined ? parseFloat(cash_total) : 0;

      if (denominations && Object.keys(denominations).length > 0) {
        let denomCash = 0;
        await Denomination.destroy({ where: { daily_period_id: period.id }, transaction: t });
        for (const denom of DENOMINATIONS) {
          const count = parseInt(denominations[denom] || denominations[String(denom)] || 0);
          const total = denom * count;
          denomCash += total;
          if (count > 0) {
            await Denomination.create({
              daily_period_id: period.id,
              denomination: denom,
              count,
              total
            }, { transaction: t });
          }
        }
        // If denominations provided, use that sum as actual cash unless cash_total explicitly set
        if (cash_total === undefined) actualCash = denomCash;
      }

      // Calculate expected cash from transactions
      const cashFlow = await transactionService.getDailyCashFlow(period.id);
      const openingCash = parseFloat(period.opening_cash);
      const expectedCash = openingCash + cashFlow.cashIn - cashFlow.cashOut;
      const difference = actualCash - expectedCash;

      // Require mismatch reason if difference > threshold
      if (Math.abs(difference) > 0.01 && !mismatch_reason) {
        await t.rollback();
        return res.status(400).json({
          error: 'Cash mismatch detected. Please provide a reason.',
          expected_cash: expectedCash,
          actual_cash: actualCash,
          difference
        });
      }

      await period.update({
        expected_cash: expectedCash,
        actual_cash: actualCash,
        cash_total: actualCash,
        fonepay_total: fonepay_total !== undefined ? parseFloat(fonepay_total) : (period.fonepay_total || 0),
        difference,
        mismatch_reason: Math.abs(difference) > 0.01 ? mismatch_reason : null,
        remarks: remarks || period.remarks,
        status: 'closed',
        closed_by: req.userId,
        closed_at: new Date()
      }, { transaction: t });

      await t.commit();

      await AuditLog.create({
        user_id: req.userId,
        action_type: 'close_day',
        module: 'daily_period',
        record_id: period.id,
        new_value: {
          expected_cash: expectedCash,
          actual_cash: actualCash,
          fonepay_total: period.fonepay_total,
          difference
        },
        ip_address: req.ip
      });

      const cashFlowFinal = await transactionService.getDailyCashFlow(period.id);
      res.json({ period: await period.reload({ include: [Denomination] }), cashFlow: cashFlowFinal });
    } catch (err) {
      await t.rollback();
      throw err;
    }
  } catch (error) {
    next(error);
  }
});

// PATCH /api/daily-periods/:id/totals — update Fonepay/Cash totals ANY time (open or closed)
router.patch('/:id/totals', staffUp, async (req, res, next) => {
  try {
    const period = await DailyPeriod.findByPk(req.params.id);
    if (!period) return res.status(404).json({ error: 'Period not found' });

    const today = new Date().toISOString().split('T')[0];
    const isAdminOrSuper = ['admin', 'super_admin'].includes(req.user.role);
    if (period.date < today && !isAdminOrSuper) {
      return res.status(403).json({ error: 'Only administrators can update past counter totals.' });
    }

    const { fonepay_total, cash_total, remarks, denominations } = req.body;

    const t = await sequelize.transaction();
    try {
      const updateData = {};
      if (fonepay_total !== undefined) updateData.fonepay_total = parseFloat(fonepay_total);
      
      let actualCash = cash_total !== undefined ? parseFloat(cash_total) : undefined;

      if (denominations && Object.keys(denominations).length > 0) {
        let denomCash = 0;
        await Denomination.destroy({ where: { daily_period_id: period.id }, transaction: t });
        for (const denom of DENOMINATIONS) {
          const count = parseInt(denominations[denom] || denominations[String(denom)] || 0);
          const total = denom * count;
          denomCash += total;
          if (count > 0) {
            await Denomination.create({
              daily_period_id: period.id,
              denomination: denom,
              count,
              total
            }, { transaction: t });
          }
        }
        if (actualCash === undefined) actualCash = denomCash;
      }

      if (actualCash !== undefined) {
        updateData.cash_total = actualCash;
        updateData.actual_cash = actualCash;
        
        // Recalculate difference
        const cashFlow = await transactionService.getDailyCashFlow(period.id);
        const openingCash = parseFloat(period.opening_cash);
        const expectedCash = openingCash + cashFlow.cashIn - cashFlow.cashOut;
        updateData.expected_cash = expectedCash;
        updateData.difference = actualCash - expectedCash;
      }

      if (remarks !== undefined) updateData.remarks = remarks;

      if (Object.keys(updateData).length > 0) {
        await period.update(updateData, { transaction: t });
      }

      await AuditLog.create({
        user_id: req.userId,
        action_type: 'update_day_totals',
        module: 'daily_period',
        record_id: period.id,
        new_value: { ...updateData, denominations },
        ip_address: req.ip
      }, { transaction: t });

      await t.commit();

      const cashFlow = await transactionService.getDailyCashFlow(period.id);
      const reloadedPeriod = await period.reload({
        include: [{ model: Denomination, order: [['denomination', 'DESC']] }]
      });
      res.json({ period: reloadedPeriod, cashFlow });
    } catch (err) {
      await t.rollback();
      throw err;
    }
  } catch (error) {
    next(error);
  }
});

// POST /api/daily-periods/:id/reopen (Owner/Admin only)
router.post('/:id/reopen', adminUp, async (req, res, next) => {
  try {
    const period = await DailyPeriod.findByPk(req.params.id);
    if (!period) return res.status(404).json({ error: 'Period not found' });
    if (period.status !== 'closed') return res.status(400).json({ error: 'Day is not closed' });

    const { reason } = req.body;
    if (!reason) return res.status(400).json({ error: 'Reason required to reopen a day' });

    await period.update({
      status: 'reopened',
      reopened_by: req.userId,
      reopen_reason: reason,
      reopened_at: new Date()
    });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'reopen_day',
      module: 'daily_period',
      record_id: period.id,
      new_value: { reason },
      ip_address: req.ip
    });

    res.json({ period, message: 'Day reopened successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

