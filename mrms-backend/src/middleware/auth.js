// ═══════════════════════════════════════════════
// Authentication Middleware — JWT
// ═══════════════════════════════════════════════
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'غير مصرح — يرجى تسجيل الدخول', message_en: 'Unauthorized — Please login' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // GA-01: Join users + staff + roles + permissions
    const result = await query(`
      SELECT u.id, u.username, u.email, u.is_active, u.is_locked,
             s.id AS staff_id, s.full_name_ar, s.full_name_en,
             s.department_id, s.facility_id, s.specialty_ar, s.scfhs_number,
             ARRAY_AGG(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL) AS roles,
             ARRAY_AGG(DISTINCT p.code) FILTER (WHERE p.code IS NOT NULL) AS permissions
      FROM users u
      LEFT JOIN staff s ON s.user_id = u.id
      LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = true
      LEFT JOIN roles r ON r.id = ur.role_id AND r.is_active = true
      LEFT JOIN role_permissions rp ON rp.role_id = r.id
      LEFT JOIN permissions p ON p.id = rp.permission_id
      WHERE u.id = $1
      GROUP BY u.id, s.id
    `, [decoded.userId]);

    if (result.rows.length === 0)
      return res.status(401).json({ success: false, message: 'المستخدم غير موجود' });

    const user = result.rows[0];
    if (!user.is_active)
      return res.status(403).json({ success: false, message: 'الحساب معطل' });
    if (user.is_locked)
      return res.status(403).json({ success: false, message: 'الحساب مقفل — تواصل مع مدير النظام' });

    req.user = {
      id: user.id,
      username: user.username,
      email: user.email,
      staffId: user.staff_id,
      fullNameAr: user.full_name_ar,
      fullNameEn: user.full_name_en,
      departmentId: user.department_id,
      facilityId: user.facility_id,
      specialtyAr: user.specialty_ar,
      scfhs: user.scfhs_number,
      roles: user.roles || [],
      permissions: user.permissions || [],
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError')
      return res.status(401).json({ success: false, message: 'انتهت صلاحية الجلسة' });
    if (error.name === 'JsonWebTokenError')
      return res.status(401).json({ success: false, message: 'رمز غير صالح' });
    console.error('Auth middleware error:', error);
    return res.status(500).json({ success: false, message: 'خطأ في المصادقة' });
  }
};

module.exports = { authenticate };
