// ═══════════════════════════════════════════════
// Auth Controller — Login, Profile, Password
// ═══════════════════════════════════════════════
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { logAudit, getAuditContext } = require('../middleware/audit');
const { success, error } = require('../utils/helpers');

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return error(res, 'اسم المستخدم وكلمة المرور مطلوبان', 400);

    // Get user
    const result = await query(`
      SELECT u.id, u.username, u.password_hash, u.is_active, u.is_locked, u.failed_login_attempts,
             s.full_name_ar, s.full_name_en
      FROM users u LEFT JOIN staff s ON s.user_id = u.id
      WHERE u.username = $1
    `, [username]);

    if (result.rows.length === 0)
      return error(res, 'اسم المستخدم أو كلمة المرور غير صحيحة', 401);

    const user = result.rows[0];

    if (!user.is_active)
      return error(res, 'الحساب معطل — تواصل مع مدير النظام', 403);
    if (user.is_locked)
      return error(res, 'الحساب مقفل بعد محاولات فاشلة متكررة', 403);

    // Verify password
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      const attempts = (user.failed_login_attempts || 0) + 1;
      const locked = attempts >= 5;
      await query('UPDATE users SET failed_login_attempts = $1, is_locked = $2 WHERE id = $3',
        [attempts, locked, user.id]);
      return error(res, locked ? 'تم قفل الحساب بعد 5 محاولات فاشلة' : 'كلمة المرور غير صحيحة', 401);
    }

    // Reset failed attempts, update last login
    await query(`
      UPDATE users SET failed_login_attempts = 0, last_login_at = NOW(),
                       last_login_ip = $1 WHERE id = $2
    `, [req.ip, user.id]);

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    // GA-11: Audit login
    await logAudit({
      userId: user.id, username: user.username, userNameAr: user.full_name_ar,
      action: 'LOGIN', tableName: 'users', recordId: user.id,
      details: `تسجيل دخول: ${user.full_name_ar || user.username}`,
      ipAddress: req.ip, userAgent: req.headers['user-agent'],
    });

    return success(res, {
      token,
      user: { id: user.id, username: user.username, fullNameAr: user.full_name_ar, fullNameEn: user.full_name_en },
    }, 'تم تسجيل الدخول بنجاح');
  } catch (err) { next(err); }
};

/**
 * GET /api/auth/me — Current user profile
 */
const getProfile = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT u.id, u.username, u.email, u.phone, u.last_login_at,
             s.id AS staff_id, s.full_name_ar, s.full_name_en, s.employee_number,
             s.specialty_ar, s.specialty_en, s.scfhs_number, s.category,
             d.name_ar AS dept_ar, d.name_en AS dept_en,
             f.name_ar AS facility_ar, f.name_en AS facility_en,
             ARRAY_AGG(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL) AS roles,
             ARRAY_AGG(DISTINCT p.code) FILTER (WHERE p.code IS NOT NULL) AS permissions
      FROM users u
      LEFT JOIN staff s ON s.user_id = u.id
      LEFT JOIN departments d ON d.id = s.department_id
      LEFT JOIN facilities f ON f.id = s.facility_id
      LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = true
      LEFT JOIN roles r ON r.id = ur.role_id
      LEFT JOIN role_permissions rp ON rp.role_id = r.id
      LEFT JOIN permissions p ON p.id = rp.permission_id
      WHERE u.id = $1
      GROUP BY u.id, s.id, d.id, f.id
    `, [req.user.id]);

    return success(res, result.rows[0], 'الملف الشخصي');
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/logout
 */
const logout = async (req, res, next) => {
  try {
    await logAudit({
      ...getAuditContext(req),
      action: 'LOGOUT', tableName: 'users', recordId: req.user.id,
      details: `تسجيل خروج: ${req.user.fullNameAr || req.user.username}`,
    });
    return success(res, null, 'تم تسجيل الخروج');
  } catch (err) { next(err); }
};

/**
 * PUT /api/auth/password — Change password
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword)
      return error(res, 'كلمة المرور الحالية والجديدة مطلوبتان', 400);
    if (newPassword.length < 8)
      return error(res, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل', 400);

    const result = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
    if (!valid) return error(res, 'كلمة المرور الحالية غير صحيحة', 401);

    const hash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash = $1, password_changed_at = NOW() WHERE id = $2',
      [hash, req.user.id]);

    await req.audit?.('UPDATE', req.user.id, 'تغيير كلمة المرور');
    return success(res, null, 'تم تغيير كلمة المرور بنجاح');
  } catch (err) { next(err); }
};

module.exports = { login, getProfile, logout, changePassword };
