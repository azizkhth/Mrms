// ═══════════════════════════════════════════════
// RBAC Middleware — Role & Permission Checks
// ═══════════════════════════════════════════════

/**
 * Require specific roles
 * Usage: requireRole('Doctor', 'DeptHead')
 */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'غير مصرح' });
  const hasRole = req.user.roles.some(r => roles.includes(r));
  if (!hasRole) {
    return res.status(403).json({
      success: false,
      message: 'ليس لديك الصلاحية المطلوبة',
      message_en: `Required role: ${roles.join(' or ')}`,
      required: roles,
      current: req.user.roles,
    });
  }
  next();
};

/**
 * Require specific permissions
 * Usage: requirePermission('SIGN_REPORT', 'APPROVE_REPORT')
 */
const requirePermission = (...perms) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'غير مصرح' });
  const hasPerm = perms.some(p => req.user.permissions.includes(p));
  if (!hasPerm) {
    return res.status(403).json({
      success: false,
      message: 'ليس لديك الصلاحية المطلوبة',
      required: perms,
    });
  }
  next();
};

/**
 * Require admin role
 */
const requireAdmin = requireRole('Admin');

module.exports = { requireRole, requirePermission, requireAdmin };
