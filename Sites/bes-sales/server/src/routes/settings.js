const express = require('express');
const { Setting, AuditLog } = require('../models');
const { ownerOnly } = require('../middleware/rbac');
const emailService = require('../services/emailService');
const { validateEmail, validateStringLength, sanitizeString } = require('../middleware/validation');

const router = express.Router();
const SENSITIVE_SETTINGS = new Set(['smtp_pass', 'smtp_password']);

const SETTING_DEFINITIONS = {
  shop_name: { type: 'string', description: 'Shop name' },
  shop_address: { type: 'string', description: 'Shop address' },
  shop_phone: { type: 'string', description: 'Shop phone' },
  shop_email: { type: 'string', description: 'Shop email' },
  currency: { type: 'string', description: 'Currency' },
  denominations: { type: 'json', description: 'Denomination values' },
  fiscal_year_start: { type: 'string', description: 'Fiscal year start' },
  smtp_enabled: { type: 'boolean', description: 'Enable SMTP email sending' },
  smtp_host: { type: 'string', description: 'SMTP host' },
  smtp_port: { type: 'number', description: 'SMTP port' },
  smtp_user: { type: 'string', description: 'SMTP username' },
  smtp_pass: { type: 'string', description: 'SMTP password' },
  smtp_from_name: { type: 'string', description: 'Email sender name' },
  smtp_from_email: { type: 'string', description: 'Email sender address' },
  notify_admin_on_sale: { type: 'boolean', description: 'Notify admin on transactions' },
  notify_admin_email: { type: 'string', description: 'Admin notification email' },
  notify_customer_on_credit: { type: 'boolean', description: 'Notify customer on credit sales' },
  notify_customer_on_payment: { type: 'boolean', description: 'Notify customer on payments' },
  notify_used_book_seller_on_intake: { type: 'boolean', description: 'Notify seller on used book intake' },
  notify_used_book_seller_on_sale: { type: 'boolean', description: 'Notify seller when used book is sold' },
  notify_used_book_buyer_on_sale: { type: 'boolean', description: 'Notify buyer on used book sale receipt' }
};

const ALLOWED_SETTINGS = new Set([
  ...Object.keys(SETTING_DEFINITIONS),
  'smtp_password'
]);

function normalizeSettingKey(key) {
  return key === 'smtp_password' ? 'smtp_pass' : key;
}

function parseSettingValue(setting) {
  let val = setting.value;
  if (setting.type === 'json' && val) {
    try { val = JSON.parse(val); } catch (e) {}
  } else if (setting.type === 'number' && val !== null && val !== '') {
    val = Number(val);
  } else if (setting.type === 'boolean' && val !== null && val !== '') {
    val = val === true || val === 'true';
  }
  return val;
}

function serializeSettingValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'string') return sanitizeString(value);
  return String(value);
}

function validateSetting(key, value) {
  const stringValue = value === null || value === undefined ? '' : String(value).trim();

  if (['shop_email', 'smtp_from_email', 'notify_admin_email'].includes(key) && stringValue && !validateEmail(stringValue)) {
    return `Invalid email for ${key}`;
  }

  if (key === 'smtp_port' && stringValue) {
    const port = Number(stringValue);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return 'SMTP port must be a number between 1 and 65535';
    }
  }

  if (key === 'shop_phone' && stringValue.length > 20) {
    return 'Phone number must not exceed 20 characters';
  }

  if (key === 'shop_name' && !validateStringLength(stringValue, 1, 255)) {
    return 'Shop name must be 1-255 characters';
  }

  if (key === 'shop_address' && stringValue && !validateStringLength(stringValue, 1, 255)) {
    return 'Shop address must be 1-255 characters';
  }

  return null;
}

// GET /api/settings (Owner only)
router.get('/', ownerOnly, async (req, res, next) => {
  try {
    const settings = await Setting.findAll();
    const settingsMap = {};
    settings.forEach(s => {
      const key = normalizeSettingKey(s.key);
      if (SENSITIVE_SETTINGS.has(s.key)) {
        settingsMap[`${key}_configured`] = settingsMap[`${key}_configured`] || !!s.value;
        return;
      }

      settingsMap[key] = parseSettingValue(s);
    });
    res.json(settingsMap);
  } catch (error) {
    next(error);
  }
});

// PUT /api/settings (Owner only)
router.put('/', ownerOnly, async (req, res, next) => {
  try {
    const updates = req.body;
    if (!updates || typeof updates !== 'object' || Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No settings provided' });
    }

    const oldValues = {};
    const newValues = {};

    for (const [rawKey, value] of Object.entries(updates)) {
      if (!ALLOWED_SETTINGS.has(rawKey)) {
        return res.status(400).json({ error: `Invalid setting key: ${rawKey}` });
      }

      const key = normalizeSettingKey(rawKey);
      if (SENSITIVE_SETTINGS.has(rawKey) && !value) {
        continue;
      }

      const validationError = validateSetting(key, value);
      if (validationError) {
        return res.status(400).json({ error: validationError });
      }

      const setting = await Setting.findOne({ where: { key } });
      const definition = SETTING_DEFINITIONS[key] || { type: 'string' };
      const stringValue = serializeSettingValue(value);

      if (setting) {
        oldValues[key] = SENSITIVE_SETTINGS.has(rawKey) ? '<redacted>' : setting.value;
        await setting.update({
          value: stringValue,
          type: definition.type,
          description: definition.description || setting.description
        });
      } else {
        oldValues[key] = null;
        await Setting.create({
          key,
          value: stringValue,
          type: definition.type,
          description: definition.description || null
        });
      }
      newValues[key] = SENSITIVE_SETTINGS.has(rawKey) ? '<redacted>' : stringValue;
    }

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'change_settings',
      module: 'settings',
      old_value: oldValues,
      new_value: newValues,
      ip_address: req.ip
    });

    res.json({ message: 'Settings updated successfully' });
  } catch (error) {
    next(error);
  }
});

// POST /api/settings/test-smtp (Owner only)
router.post('/test-smtp', ownerOnly, async (req, res, next) => {
  try {
    const liveConfig = req.body && Object.keys(req.body).length > 0 ? req.body : null;
    await emailService.testSmtpConnection(liveConfig);
    res.json({ message: 'SMTP test email sent successfully. Email is working.' });
  } catch (error) {
    res.status(400).json({ error: `SMTP test failed: ${error.message}` });
  }
});

module.exports = router;
