// ═══════════════════════════════════════════════════════════════
// MRMS API Server v2.0 — Governance-Ready
// Medical Reports Management System
// King Faisal Medical Complex — Taif Health Cluster
// ═══════════════════════════════════════════════════════════════
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

// ─── Security & Middleware ───
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 500,
  message: { success: false, message: 'تم تجاوز الحد المسموح — حاول لاحقاً' },
});
app.use('/api/', limiter);

// Stricter rate limit for auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'محاولات تسجيل دخول كثيرة — حاول بعد 15 دقيقة' },
});
app.use('/api/auth/login', authLimiter);

// ─── Routes ───
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/reports',  require('./routes/reports'));
app.use('/api/patients', require('./routes/patients'));
app.use('/api/staff',    require('./routes/staff'));
app.use('/api/data',     require('./routes/data'));
app.use('/api/audit',    require('./routes/audit'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'MRMS API',
    version: '2.0.0',
    facility: process.env.FACILITY_CODE || 'KFMC_TAIF',
    governance: {
      'GA-01': 'Users/Staff separation ✅',
      'GA-04': 'Triple+ governance columns ✅',
      'GA-09': 'Immutable final reports ✅',
      'GA-10': 'Multi-level signature trail ✅',
      'GA-11': 'Immutable audit logs ✅',
      'GA-20': 'Central governance engine ✅',
      'GA-21': 'Soft delete only ✅',
    },
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'المسار غير موجود', path: req.originalUrl });
});

// Error handler
app.use(errorHandler);

// ─── Start ───
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════════════════╗
  ║  🏥 MRMS API v2.0 — Governance-Ready                   ║
  ║  📍 King Faisal Medical Complex — Taif                  ║
  ║  🌐 http://localhost:${PORT}                              ║
  ║  📋 Health: http://localhost:${PORT}/api/health             ║
  ╠══════════════════════════════════════════════════════════╣
  ║  GA-01 ✅ Users/Staff Separation                        ║
  ║  GA-04 ✅ entered_by / authored_by / signed_by          ║
  ║  GA-09 ✅ Immutable Final/Issued Reports                ║
  ║  GA-10 ✅ Multi-Level Signature Trail                   ║
  ║  GA-11 ✅ Immutable Audit Logs                          ║
  ║  GA-20 ✅ Central Governance Engine                     ║
  ╚══════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
