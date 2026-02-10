// ═══════════════════════════════════════════════
// GA-01: Staff Controller (Hospital Employee Identity)
// ═══════════════════════════════════════════════
const { query } = require('../config/db');
const { success, error, paginated, safeInt } = require('../utils/helpers');
const { logAudit, getAuditContext } = require('../middleware/audit');

const list = async (req, res, next) => {
  try {
    const page = safeInt(req.query.page, 1);
    const limit = Math.min(safeInt(req.query.limit, 20), 100);
    const offset = (page - 1) * limit;
    const { search, department, category, status } = req.query;

    let where = ['s.is_active = true'];
    let params = []; let idx = 1;
    if (search) { where.push(`(s.full_name_ar ILIKE $${idx} OR s.full_name_en ILIKE $${idx} OR s.employee_number ILIKE $${idx})`); params.push(`%${search}%`); idx++; }
    if (department) { where.push(`s.department_id = $${idx++}`); params.push(department); }
    if (category) { where.push(`s.category = $${idx++}`); params.push(category); }
    if (status) { where.push(`s.status = $${idx++}`); params.push(status); }

    const wc = where.join(' AND ');
    const count = await query(`SELECT COUNT(*) FROM staff s WHERE ${wc}`, params);
    const result = await query(`
      SELECT s.id, s.employee_number, s.full_name_ar, s.full_name_en, s.specialty_ar, s.specialty_en,
             s.category, s.status, s.scfhs_number, s.scfhs_expiry, s.gender, s.nationality,
             d.name_ar AS dept_name, u.username,
             ARRAY_AGG(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
      FROM staff s
      LEFT JOIN departments d ON d.id = s.department_id
      LEFT JOIN users u ON u.id = s.user_id
      LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = true
      LEFT JOIN roles r ON r.id = ur.role_id
      WHERE ${wc}
      GROUP BY s.id, d.id, u.id
      ORDER BY s.full_name_ar LIMIT $${idx++} OFFSET $${idx++}
    `, [...params, limit, offset]);

    return paginated(res, { rows: result.rows, total: parseInt(count.rows[0].count), page, limit });
  } catch (err) { next(err); }
};

const getById = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT s.*, d.name_ar AS dept_name, d.name_en AS dept_name_en,
             f.name_ar AS facility_name, u.username, u.email AS user_email,
             ARRAY_AGG(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
      FROM staff s
      LEFT JOIN departments d ON d.id = s.department_id
      LEFT JOIN facilities f ON f.id = s.facility_id
      LEFT JOIN users u ON u.id = s.user_id
      LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = true
      LEFT JOIN roles r ON r.id = ur.role_id
      WHERE s.id = $1 GROUP BY s.id, d.id, f.id, u.id
    `, [req.params.id]);
    if (result.rows.length === 0) return error(res, 'الموظف غير موجود', 404);
    return success(res, result.rows[0]);
  } catch (err) { next(err); }
};

const create = async (req, res, next) => {
  try {
    const { employeeNumber, fullNameAr, fullNameEn, idNumber, idType, gender, nationality,
            departmentId, facilityId, specialtyAr, specialtyEn, category, scfhsNumber, scfhsExpiry,
            actualPositionAr, phone, email } = req.body;
    if (!fullNameAr) return error(res, 'الاسم بالعربي مطلوب', 400);

    const result = await query(`
      INSERT INTO staff (employee_number, full_name_ar, full_name_en, id_number, id_type, gender, nationality,
        department_id, facility_id, specialty_ar, specialty_en, category, scfhs_number, scfhs_expiry,
        actual_position_ar, phone, email, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id, full_name_ar
    `, [employeeNumber, fullNameAr, fullNameEn, idNumber, idType, gender, nationality,
        departmentId, facilityId, specialtyAr, specialtyEn, category, scfhsNumber, scfhsExpiry,
        actualPositionAr, phone, email, req.user.id]);

    await logAudit({ ...getAuditContext(req), action: 'CREATE', tableName: 'staff', recordId: result.rows[0].id, details: `إضافة موظف: ${fullNameAr}` });
    return success(res, result.rows[0], 'تم إضافة الموظف', 201);
  } catch (err) { next(err); }
};

const update = async (req, res, next) => {
  try {
    const { fullNameAr, fullNameEn, departmentId, specialtyAr, specialtyEn, category, scfhsNumber, scfhsExpiry, status, phone, email } = req.body;
    await query(`
      UPDATE staff SET full_name_ar = COALESCE($1, full_name_ar), full_name_en = COALESCE($2, full_name_en),
        department_id = COALESCE($3, department_id), specialty_ar = COALESCE($4, specialty_ar),
        specialty_en = COALESCE($5, specialty_en), category = COALESCE($6, category),
        scfhs_number = COALESCE($7, scfhs_number), scfhs_expiry = COALESCE($8, scfhs_expiry),
        status = COALESCE($9, status), phone = COALESCE($10, phone), email = COALESCE($11, email),
        updated_at = NOW(), updated_by = $12 WHERE id = $13
    `, [fullNameAr, fullNameEn, departmentId, specialtyAr, specialtyEn, category, scfhsNumber, scfhsExpiry, status, phone, email, req.user.id, req.params.id]);

    await logAudit({ ...getAuditContext(req), action: 'UPDATE', tableName: 'staff', recordId: req.params.id, details: 'تحديث بيانات الموظف' });
    return success(res, null, 'تم تحديث بيانات الموظف');
  } catch (err) { next(err); }
};

module.exports = { list, getById, create, update };
