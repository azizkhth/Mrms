// ═══════════════════════════════════════════════
// Global Error Handler
// ═══════════════════════════════════════════════

const errorHandler = (err, req, res, _next) => {
  console.error('❌ Error:', err.message);
  if (process.env.NODE_ENV === 'development') console.error(err.stack);

  // Validation errors
  if (err.name === 'ValidationError' || err.type === 'validation') {
    return res.status(400).json({ success: false, message: err.message, errors: err.errors });
  }

  // PostgreSQL errors
  if (err.code === '23505') {
    return res.status(409).json({ success: false, message: 'السجل موجود مسبقاً', message_en: 'Duplicate record' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ success: false, message: 'مرجع غير صالح', message_en: 'Foreign key violation' });
  }

  // Governance errors
  if (err.govCode) {
    return res.status(403).json({ success: false, code: err.govCode, message: err.message });
  }

  // Default
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'خطأ في الخادم' : err.message,
  });
};

module.exports = { errorHandler };
