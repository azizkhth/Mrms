// ═══════════════════════════════════════════════
// Utility Helpers
// ═══════════════════════════════════════════════
const momentHijri = require('moment-hijri');

/**
 * Convert Gregorian date to Hijri
 */
const toHijri = (date) => {
  if (!date) return null;
  return momentHijri(date).format('iYYYY/iMM/iDD');
};

/**
 * Standard API response
 */
const success = (res, data, message, statusCode = 200) => {
  return res.status(statusCode).json({ success: true, message, data });
};

const error = (res, message, statusCode = 400, extra = {}) => {
  return res.status(statusCode).json({ success: false, message, ...extra });
};

/**
 * Paginated response
 */
const paginated = (res, { rows, total, page, limit }) => {
  return res.json({
    success: true,
    data: rows,
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(total / limit),
    },
  });
};

/**
 * Safe parseInt with default
 */
const safeInt = (val, def = 0) => {
  const n = parseInt(val);
  return isNaN(n) ? def : n;
};

module.exports = { toHijri, success, error, paginated, safeInt };
