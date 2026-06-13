// ═══════════════════════════════════════════════
// Data Controller — Admin CRUD for reference data
// ═══════════════════════════════════════════════
const { query } = require('../config/db');
const { success, error } = require('../utils/helpers');
const { logAudit, getAuditContext } = require('../middleware/audit');

// ─── LOOKUPS ───
const getLookups = async (req, res, next) => {
  try {
    const { category } = req.query;
    let sql = 'SELECT * FROM lookups WHERE is_active = true';
    let params = [];
    if (category) { sql += ' AND category = $1'; params.push(category); }
    sql += ' ORDER BY category, sort_order, name_ar';
    const result = await query(sql, params);
    return success(res, result.rows);
  } catch (err) { next(err); }
};

const createLookup = async (req, res, next) => {
  try {
    const { category, code, nameAr, nameEn, sortOrder } = req.body;
    if (!category || !code || !nameAr) return error(res, 'البيانات ناقصة', 400);
    const result = await query(
      'INSERT INTO lookups (category, code, name_ar, name_en, sort_order) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [category, code, nameAr, nameEn || '', sortOrder || 0]
    );
    await logAudit({ ...getAuditContext(req), action: 'CREATE', tableName: 'lookups', recordId: result.rows[0].id, details: `إضافة ${category}: ${nameAr}` });
    return success(res, result.rows[0], 'تمت الإضافة', 201);
  } catch (err) { next(err); }
};

// ─── DEPARTMENTS ───
const getDepartments = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT d.*, f.name_ar AS facility_name, COUNT(s.id) AS staff_count
      FROM departments d LEFT JOIN facilities f ON f.id = d.facility_id
      LEFT JOIN staff s ON s.department_id = d.id AND s.is_active = true
      WHERE d.is_active = true GROUP BY d.id, f.id ORDER BY d.name_ar
    `);
    return success(res, result.rows);
  } catch (err) { next(err); }
};

const getDepartmentDoctors = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT d.id, d.code, d.name_ar, d.name_en, d.is_clinical,
             COALESCE(JSON_AGG(
               JSON_BUILD_OBJECT(
                 'id', s.id,
                 'employeeNumber', s.employee_number,
                 'fullNameAr', s.full_name_ar,
                 'fullNameEn', s.full_name_en,
                 'specialtyAr', s.specialty_ar,
                 'specialtyEn', s.specialty_en,
                 'category', s.category,
                 'status', s.status,
                 'scfhsNumber', s.scfhs_number,
                 'scfhsExpiry', s.scfhs_expiry,
                 'phone', s.phone,
                 'email', s.email
               )
             ) FILTER (WHERE s.id IS NOT NULL), '[]') AS doctors
      FROM departments d
      LEFT JOIN staff s ON s.department_id = d.id AND s.is_active = true
      WHERE d.is_active = true
      GROUP BY d.id
      ORDER BY d.name_ar
    `);
    return success(res, result.rows);
  } catch (err) { next(err); }
};

const createDepartment = async (req, res, next) => {
  try {
    const { code, nameAr, nameEn, facilityId, isClinical } = req.body;
    if (!code || !nameAr) return error(res, 'الكود والاسم مطلوبان', 400);
    const result = await query(
      'INSERT INTO departments (code, name_ar, name_en, facility_id, is_clinical) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [code, nameAr, nameEn || '', facilityId, isClinical ?? true]
    );
    await logAudit({ ...getAuditContext(req), action: 'CREATE', tableName: 'departments', recordId: result.rows[0].id, details: `إضافة قسم: ${nameAr}` });
    return success(res, result.rows[0], 'تم إضافة القسم', 201);
  } catch (err) { next(err); }
};

const updateDepartment = async (req, res, next) => {
  try {
    const { nameAr, nameEn, isClinical, isActive } = req.body;
    await query(`UPDATE departments SET name_ar = COALESCE($1, name_ar), name_en = COALESCE($2, name_en),
      is_clinical = COALESCE($3, is_clinical), is_active = COALESCE($4, is_active), updated_at = NOW() WHERE id = $5`,
      [nameAr, nameEn, isClinical, isActive, req.params.id]);
    return success(res, null, 'تم التحديث');
  } catch (err) { next(err); }
};

// ─── FACILITIES ───
const getFacilities = async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM facilities WHERE is_active = true ORDER BY name_ar');
    return success(res, result.rows);
  } catch (err) { next(err); }
};

const getFacility = async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM facilities WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return error(res, 'المنشأة غير موجودة', 404);
    return success(res, result.rows[0]);
  } catch (err) { next(err); }
};

const updateFacility = async (req, res, next) => {
  try {
    const { nameAr, nameEn, directorName, directorTitle, departmentAr, departmentEn, logoUrl, stampUrl, confidentialityText } = req.body;
    await query(`UPDATE facilities SET name_ar = COALESCE($1, name_ar), name_en = COALESCE($2, name_en),
      director_name = COALESCE($3, director_name), director_title = COALESCE($4, director_title),
      department_ar = COALESCE($5, department_ar), department_en = COALESCE($6, department_en),
      logo_url = COALESCE($7, logo_url), stamp_url = COALESCE($8, stamp_url),
      confidentiality_text = COALESCE($9, confidentiality_text), updated_at = NOW() WHERE id = $10`,
      [nameAr, nameEn, directorName, directorTitle, departmentAr, departmentEn, logoUrl, stampUrl, confidentialityText, req.params.id]);
    await logAudit({ ...getAuditContext(req), action: 'UPDATE', tableName: 'facilities', recordId: req.params.id, details: 'تحديث بيانات المنشأة' });
    return success(res, null, 'تم التحديث');
  } catch (err) { next(err); }
};

// ─── ROLES ───
const getRoles = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT r.*, COUNT(ur.id) AS user_count,
             ARRAY_AGG(DISTINCT p.code) FILTER (WHERE p.code IS NOT NULL) AS permissions
      FROM roles r
      LEFT JOIN user_roles ur ON ur.role_id = r.id AND ur.is_active = true
      LEFT JOIN role_permissions rp ON rp.role_id = r.id
      LEFT JOIN permissions p ON p.id = rp.permission_id
      WHERE r.is_active = true GROUP BY r.id ORDER BY r.name
    `);
    return success(res, result.rows);
  } catch (err) { next(err); }
};

module.exports = { getLookups, createLookup, getDepartments, getDepartmentDoctors, createDepartment, updateDepartment, getFacilities, getFacility, updateFacility, getRoles };
