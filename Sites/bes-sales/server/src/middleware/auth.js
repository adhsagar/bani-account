require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });

const jwt = require('jsonwebtoken');
const { User } = require('../models');

const INSECURE_DEFAULT_SECRET = 'your-super-secret-jwt-key-change-in-production';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret === INSECURE_DEFAULT_SECRET || secret.length < 32) {
    throw new Error('JWT_SECRET must be set to a unique value with at least 32 characters');
  }

  return secret;
}

/**
 * Generate a JWT token for a user.
 */
function generateToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );
}

/**
 * Middleware: Verify JWT token and attach user to req.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256']
    });

    const user = await User.findByPk(decoded.id, {
      attributes: { exclude: ['password_hash'] }
    });

    if (!user || !user.active) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    req.user = user;
    req.userId = user.id;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = { authenticate, generateToken, getJwtSecret };
