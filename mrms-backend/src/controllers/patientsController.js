// ═══════════════════════════════════════════════
// Patients Controller
// ═══════════════════════════════════════════════
const { query } = require('../config/db');
const { success, error, paginated, safeInt } = require('../utils/helpers');
const { logAudit, getAuditContext } = require('../middleware/audit');

const list = async (req, res, next) => {
  try {
    const page = safeInt(req.query.page, 1);
    const limit = Math.min(safeInt(req.query.limit, 20), 100);
    const offset = (page - 1) * limit;
    const { search } = req.query;

    let where = 'is_active = true';
    let params = [];
    if (search) {
      where += ' AND (full_name_ar ILIKE $1 OR mrn ILIKE $1 OR id_number ILIKE $1)';
      params.push(`%${search}%`);
    }

    const count = await query(`SELECT COUNT(*) FROM patients WHERE ${where}`, params);
    const result = await query(`
      SELECT id, mrn, full_name_ar, full_name_en, id_number, gender, age, nationality, phone, blood_type
      FROM patients WHERE ${where} ORDER BY full_name_ar
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, limit, offset]);

    return paginated(res, { rows: result.rows, total: parseInt(count.rows[0].count), page, limit });
  } catch (err) { next(err); }
};

const getById = async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM patients WHERE id = $1 AND is_active = true', [req.params.id]);
    if (result.rows.length === 0) return error(res, 'المريض غير موجود', 404);
    return success(res, result.rows[0]);
  } catch (err) { next(err); }
};

const getByMrn = async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM patients WHERE mrn = $1 AND is_active = true', [req.params.mrn]);
    if (result.rows.length === 0) return error(res, 'المريض غير موجود', 404);
    return success(res, result.rows[0]);
  } catch (err) { next(err); }
};

const create = async (req, res, next) => {
  try {
    const { mrn, fullNameAr, fullNameEn, idNumber, idType, gender, dateOfBirth, age, nationality, phone, email, bloodType, maritalStatus, address } = req.body;
    if (!mrn || !fullNameAr) return error(res, 'رقم السجل والاسم مطلوبان', 400);

    const result = await query(`
      INSERT INTO patients (mrn, full_name_ar, full_name_en, id_number, id_type, gender, date_of_birth, age, nationality, phone, email, blood_type, marital_status, address, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id, mrn, full_name_ar
    `, [mrn, fullNameAr, fullNameEn, idNumber, idType || 'national_id', gender, dateOfBirth, age, nationality, phone, email, bloodType, maritalStatus, address, req.user.id]);

    await logAudit({ ...getAuditContext(req), action: 'CREATE', tableName: 'patients', recordId: result.rows[0].id, details: `إضافة مريض: ${fullNameAr} (${mrn})` });
    return success(res, result.rows[0], 'تم إضافة المريض', 201);
  } catch (err) { next(err); }
};

const update = async (req, res, next) => {
  try {
    const { fullNameAr, fullNameEn, idNumber, gender, age, nationality, phone, email, bloodType, address } = req.body;
    await query(`
      UPDATE patients SET full_name_ar = COALESCE($1, full_name_ar), full_name_en = COALESCE($2, full_name_en),
        id_number = COALESCE($3, id_number), gender = COALESCE($4, gender), age = COALESCE($5, age),
        nationality = COALESCE($6, nationality), phone = COALESCE($7, phone), email = COALESCE($8, email),
        blood_type = COALESCE($9, blood_type), address = COALESCE($10, address),
        updated_at = NOW(), updated_by = $11 WHERE id = $12
    `, [fullNameAr, fullNameEn, idNumber, gender, age, nationality, phone, email, bloodType, address, req.user.id, req.params.id]);

    await logAudit({ ...getAuditContext(req), action: 'UPDATE', tableName: 'patients', recordId: req.params.id, details: 'تحديث بيانات المريض' });
    return success(res, null, 'تم تحديث بيانات المريض');
  } catch (err) { next(err); }
};

module.exports = { list, getById, getByMrn, create, update };
