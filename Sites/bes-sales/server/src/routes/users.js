const express = require('express');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const { User, AuditLog } = require('../models');
const { ownerOnly } = require('../middleware/rbac');
const { uploadImage } = require('../middleware/upload');
const { validateEmail, validatePhone, validateUsername, validateStringLength, sanitizeString, sanitizeEmail, sanitizePhone } = require('../middleware/validation');

const router = express.Router();
const ALLOWED_ROLES = new Set(['super_admin', 'admin', 'accountant', 'staff', 'viewer']);

function normalizeOptionalString(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function validatePassword(password) {
  return typeof password === 'string' && password.length >= 8;
}

// GET /api/users (Owner only)
router.get('/', ownerOnly, async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: { exclude: ['password_hash'] },
      order: [['created_at', 'DESC']]
    });
    res.json(users);
  } catch (error) {
    next(error);
  }
});

// POST /api/users (Owner only)
router.post('/', ownerOnly, async (req, res, next) => {
  try {
    const username = normalizeOptionalString(req.body.username);
    const full_name = normalizeOptionalString(req.body.full_name);
    const email = normalizeOptionalString(req.body.email);
    const phone = normalizeOptionalString(req.body.phone);
    const { password, role = 'staff' } = req.body;

    if (!username || !password || !full_name) {
      return res.status(400).json({ error: 'Username, full name, and password are required' });
    }

    if (!validateUsername(username)) {
      return res.status(400).json({ error: 'Username must be 3-20 alphanumeric characters with hyphens or underscores' });
    }

    if (!validateStringLength(full_name, 1, 100)) {
      return res.status(400).json({ error: 'Full name must be 1-100 characters' });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    if (password.length > 128) {
      return res.status(400).json({ error: 'Password must not exceed 128 characters' });
    }

    if (email && !validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    if (phone && !validatePhone(phone)) {
      return res.status(400).json({ error: 'Invalid phone format' });
    }

    if (!ALLOWED_ROLES.has(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({
      username: sanitizeString(username),
      full_name: sanitizeString(full_name),
      email: email ? sanitizeEmail(email) : null,
      phone: phone ? sanitizePhone(phone) : null,
      password_hash: hash,
      role
    });

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'create_user',
      module: 'users',
      record_id: user.id,
      new_value: { username, role: user.role },
      ip_address: req.ip
    });

    const { password_hash, ...userData } = user.toJSON();
    res.status(201).json(userData);
  } catch (error) {
    next(error);
  }
});

// PUT /api/users/:id (Owner only)
router.put('/:id', ownerOnly, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { role, active, password } = req.body;
    const full_name = normalizeOptionalString(req.body.full_name);
    const email = normalizeOptionalString(req.body.email);
    const phone = normalizeOptionalString(req.body.phone);
    const oldValues = { role: user.role, active: user.active };

    if (role && !ALLOWED_ROLES.has(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    if (full_name && !validateStringLength(full_name, 1, 100)) {
      return res.status(400).json({ error: 'Full name must be 1-100 characters' });
    }

    if (email && !validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    if (phone && !validatePhone(phone)) {
      return res.status(400).json({ error: 'Invalid phone format' });
    }

    if (password && !validatePassword(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    if (password && password.length > 128) {
      return res.status(400).json({ error: 'Password must not exceed 128 characters' });
    }

    if (Number(user.id) === Number(req.userId)) {
      if (role && role !== user.role) {
        return res.status(400).json({ error: 'You cannot change your own role' });
      }
      if (active === false || active === 'false') {
        return res.status(400).json({ error: 'You cannot deactivate your own account' });
      }
    }

    const updateData = {
      full_name: full_name ? sanitizeString(full_name) : undefined,
      email: email ? sanitizeEmail(email) : undefined,
      phone: phone ? sanitizePhone(phone) : undefined,
      role,
      active
    };
    Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);

    if (password) {
      updateData.password_hash = await bcrypt.hash(password, 12);
    }

    await user.update(updateData);

    await AuditLog.create({
      user_id: req.userId,
      action_type: 'update_user',
      module: 'users',
      record_id: user.id,
      old_value: oldValues,
      new_value: { role: user.role, active: user.active },
      ip_address: req.ip
    });

    const { password_hash, ...userData } = user.toJSON();
    res.json(userData);
  } catch (error) {
    next(error);
  }
});

// POST /api/users/:id/avatar — upload or replace profile photo
router.post('/:id/avatar', ownerOnly, uploadImage.single('avatar'), async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId) || userId <= 0) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '../../uploads', req.file.filename));
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    if (!req.file) return res.status(400).json({ error: 'No image file provided' });

    const user = await User.findByPk(userId);
    if (!user) {
      fs.unlinkSync(path.join(__dirname, '../../uploads', req.file.filename));
      return res.status(404).json({ error: 'User not found' });
    }

    // Delete old avatar if it exists
    if (user.avatar_url) {
      const uploadDir = path.join(__dirname, '../../uploads');
      const oldFile = path.join(uploadDir, path.basename(user.avatar_url));
      if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
    }

    const avatarUrl = `/uploads/${req.file.filename}`;
    await user.update({ avatar_url: avatarUrl });

    res.json({ avatar_url: avatarUrl });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/users/:id/avatar — remove profile photo
router.delete('/:id/avatar', ownerOnly, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.avatar_url) {
      const uploadDir = path.join(__dirname, '../../uploads');
      const oldFile = path.join(uploadDir, path.basename(user.avatar_url));
      if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
      await user.update({ avatar_url: null });
    }

    res.json({ message: 'Avatar removed' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
