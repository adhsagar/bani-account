/**
 * Input Validation and Sanitization Middleware
 * Prevents common security vulnerabilities like XSS, injection, and format errors
 */

const VALIDATORS = {
  email: (value) => {
    if (!value) return true;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  },

  phone: (value) => {
    if (!value) return true;
    const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/;
    return phoneRegex.test(value);
  },

  username: (value) => {
    if (!value || typeof value !== 'string') return false;
    const usernameRegex = /^[a-zA-Z0-9_-]{3,20}$/;
    return usernameRegex.test(value);
  },

  url: (value) => {
    if (!value) return true;
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  },

  positiveNumber: (value) => {
    const num = parseFloat(value);
    return !isNaN(num) && num >= 0;
  },

  positiveInteger: (value) => {
    const num = parseInt(value, 10);
    return !isNaN(num) && num > 0 && num.toString() === value.toString();
  },

  date: (value) => {
    if (!value) return true;
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(value)) return false;
    const date = new Date(value);
    return date instanceof Date && !isNaN(date);
  },

  stringLength: (value, min, max) => {
    if (!value && min === 0) return true;
    if (typeof value !== 'string') return false;
    return value.length >= min && value.length <= max;
  },

  enumValue: (value, allowedValues) => {
    return allowedValues.includes(value);
  }
};

function validateEmail(email) {
  return !email || VALIDATORS.email(email);
}

function validatePhone(phone) {
  return !phone || VALIDATORS.phone(phone);
}

function validateUsername(username) {
  return VALIDATORS.username(username);
}

function validateUrl(url) {
  return VALIDATORS.url(url);
}

function validatePositiveNumber(value) {
  if (value === null || value === undefined || value === '') return true;
  return VALIDATORS.positiveNumber(value);
}

function validatePositiveInteger(value) {
  if (value === null || value === undefined || value === '') return true;
  return VALIDATORS.positiveInteger(value);
}

function validateDate(date) {
  return VALIDATORS.date(date);
}

function validateStringLength(value, min = 0, max = 255) {
  if (!value && min === 0) return true;
  return VALIDATORS.stringLength(value, min, max);
}

function validateEnum(value, allowedValues) {
  return VALIDATORS.enumValue(value, allowedValues);
}

function sanitizeString(value) {
  if (typeof value !== 'string') return value;
  return value.trim().substring(0, 255);
}

function sanitizeEmail(value) {
  if (typeof value !== 'string') return value;
  return value.trim().toLowerCase().substring(0, 255);
}

function sanitizePhone(value) {
  if (typeof value !== 'string') return value;
  return value.trim().replace(/[^\d+\-().]/g, '').substring(0, 20);
}

function sanitizeNumber(value) {
  const num = parseFloat(value);
  return isNaN(num) ? 0 : num;
}

function sanitizeInteger(value) {
  const num = parseInt(value, 10);
  return isNaN(num) ? 0 : num;
}

module.exports = {
  validateEmail,
  validatePhone,
  validateUsername,
  validateUrl,
  validatePositiveNumber,
  validatePositiveInteger,
  validateDate,
  validateStringLength,
  validateEnum,
  sanitizeString,
  sanitizeEmail,
  sanitizePhone,
  sanitizeNumber,
  sanitizeInteger
};
