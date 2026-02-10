// ═══════════════════════════════════════════════
// GA-11: Audit Logging Middleware & Utility
// Immutable audit trail for all operations
// ═══════════════════════════════════════════════
const { query } = require('../config/db');

/**
 * Log an audit event
 * @param {Object} params
 * @param {string} params.userId - User performing action
 * @param {string} params.username - Username
 * @param {string} params.userNameAr - Arabic display name
 * @param {string} params.action - CREATE|UPDATE|DELETE|SUBMIT|SIGN|APPROVE|REJECT|FINALIZE|ISSUE|LOGIN|LOGOUT|VIEW|EXPORT
 * @param {string} params.tableName - Table affected
 * @param {string} params.recordId - Record UUID
 * @param {string} params.details - Human-readable description
 * @param {Object} params.oldValues - Previous values (for UPDATE)
 * @param {Object} params.newValues - New values (for UPDATE)
 * @param {string} params.ipAddress - Client IP
 * @param {string} params.userAgent - Client user agent
 * @param {string} params.sessionId - Session identifier
 */
const logAudit = async ({
  userId, username, userNameAr, action, tableName, recordId,
  details, oldValues, newValues, ipAddress, userAgent, sessionId
}) => {
  try {
    await query(`
      INSERT INTO audit_logs (user_id, username, user_name_ar, action, table_name, record_id,
                              details, old_values, new_values, ip_address, user_agent, session_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `, [
      userId, username, userNameAr, action, tableName, recordId,
      details, oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      ipAddress, userAgent, sessionId
    ]);
  } catch (err) {
    // Never let audit failure break the main operation
    console.error('⚠️ Audit log failed:', err.message);
  }
};

/**
 * Helper to extract request context for audit
 */
const getAuditContext = (req) => ({
  userId: req.user?.id,
  username: req.user?.username,
  userNameAr: req.user?.fullNameAr,
  ipAddress: req.ip || req.connection?.remoteAddress,
  userAgent: req.headers?.['user-agent'],
  sessionId: req.headers?.['x-session-id'],
});

/**
 * Express middleware that automatically logs specific HTTP methods
 */
const auditMiddleware = (tableName) => (req, res, next) => {
  // Attach audit helper to request
  req.audit = async (action, recordId, details, extra = {}) => {
    const ctx = getAuditContext(req);
    await logAudit({ ...ctx, action, tableName, recordId, details, ...extra });
  };
  next();
};

module.exports = { logAudit, getAuditContext, auditMiddleware };
