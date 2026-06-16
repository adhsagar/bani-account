const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { User, AuditLog } = require('../models');
const { generateToken, authenticate } = require('../middleware/auth');
const { validateEmail, validateUsername, sanitizeEmail } = require('../middleware/validation');

const router = express.Router();

const passwordChangeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many password change attempts. Please try again later.' }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const username = typeof req.body.username === 'string' ? req.body.username.trim() : req.body.username;
    const { password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    if (!validateUsername(username)) {
      return res.status(400).json({ error: 'Invalid username format' });
    }

    if (typeof password !== 'string' || password.length < 1) {
      return res.status(400).json({ error: 'Invalid password format' });
    }

    const user = await User.findOne({ where: { username } });

    if (!user || !user.active) {
      await AuditLog.create({
        action_type: 'failed_login',
        module: 'auth',
        new_value: { username, reason: user ? 'inactive' : 'not_found' },
        ip_address: req.ip
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      await AuditLog.create({
        user_id: user.id,
        action_type: 'failed_login',
        module: 'auth',
        new_value: { reason: 'wrong_password' },
        ip_address: req.ip
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    await user.update({ last_login: new Date() });

    // Audit
    await AuditLog.create({
      user_id: user.id,
      action_type: 'login',
      module: 'auth',
      ip_address: req.ip
    });

    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      full_name: req.user.full_name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role
    }
  });
});

// POST /api/auth/change-password
router.post('/change-password', authenticate, passwordChangeLimiter, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password required' });
    }

    if (typeof currentPassword !== 'string') {
      return res.status(400).json({ error: 'Invalid current password format' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    if (newPassword.length > 128) {
      return res.status(400).json({ error: 'Password must not exceed 128 characters' });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must be different from current password' });
    }

    const user = await User.findByPk(req.user.id);
    const validPassword = await bcrypt.compare(currentPassword, user.password_hash);

    if (!validPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const hash = await bcrypt.hash(newPassword, 12);
    await user.update({ password_hash: hash });

    await AuditLog.create({
      user_id: req.user.id,
      action_type: 'change_password',
      module: 'auth',
      ip_address: req.ip
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
