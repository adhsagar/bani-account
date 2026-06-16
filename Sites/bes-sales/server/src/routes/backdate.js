const express = require('express');
const router = express.Router();
const { ownerOnly } = require('../middleware/rbac');
const backdateService = require('../services/backdateService');

// POST /api/backdate/submit-day
// Allows an owner to submit a full day of historical data
router.post('/submit-day', ownerOnly, async (req, res, next) => {
  try {
    const summary = await backdateService.processHistoricalDay(req.body, req.user.id);
    res.json({
      message: `Successfully processed historical data for ${req.body.date}`,
      summary,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
