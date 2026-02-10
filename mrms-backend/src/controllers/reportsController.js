// ═══════════════════════════════════════════════
// Reports Controller — Full Governance Lifecycle
// GA-04: Triple separation | GA-09: Immutable final
// GA-10: Multi-level signatures | GA-11: Audit trail
// GA-20: Central governance engine
// ═══════════════════════════════════════════════
const { query, getClient } = require('../config/db');
const { GOV } = require('../utils/governance');
const { logAudit, getAuditContext } = require('../middleware/audit');
const { success, error, paginated, toHijri, safeInt } = require('../utils/helpers');
const { v4: uuidv4 } = require('uuid');

// ─── LIST REPORTS ───
const listReports = async (req, res, next) => {
  try {
    const page = safeInt(req.query.page, 1);
    const limit = Math.min(safeInt(req.query.limit, 20), 100);
    const offset = (page - 1) * limit;
    const { status, template, department, search } = req.query;

    let where = ['r.is_active = true'];
    let params = [];
    let idx = 1;

    if (status) { where.push(`r.status = $${idx++}`); params.push(status); }
    if (template) { where.push(`rt.code = $${idx++}`); params.push(template); }
    if (department) { where.push(`r.department_id = $${idx++}`); params.push(department); }
    if (search) {
      where.push(`(p.full_name_ar ILIKE $${idx} OR r.report_number ILIKE $${idx} OR r.diagnosis ILIKE $${idx})`);
      params.push(`%${search}%`); idx++;
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const countResult = await query(`
      SELECT COUNT(*) FROM reports r
      LEFT JOIN patients p ON p.id = r.patient_id
      LEFT JOIN report_templates rt ON rt.id = r.template_id
      ${whereClause}
    `, params);

    const result = await query(`
      SELECT r.id, r.report_number, r.status, r.report_date, r.report_date_hijri,
             r.diagnosis, r.signed_at, r.approved_at, r.issued_at, r.created_at,
             rt.code AS template_code, rt.name_ar AS template_name_ar, rt.icon AS template_icon,
             p.full_name_ar AS patient_name, p.mrn AS patient_mrn,
             author.full_name_ar AS author_name, author.specialty_ar AS author_specialty,
             enterer.username AS enterer_username,
             d.name_ar AS dept_name
      FROM reports r
      LEFT JOIN report_templates rt ON rt.id = r.template_id
      LEFT JOIN patients p ON p.id = r.patient_id
      LEFT JOIN staff author ON author.id = r.authored_by_staff_id
      LEFT JOIN users enterer ON enterer.id = r.entered_by_user_id
      LEFT JOIN departments d ON d.id = r.department_id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `, [...params, limit, offset]);

    return paginated(res, {
      rows: result.rows,
      total: parseInt(countResult.rows[0].count),
      page, limit,
    });
  } catch (err) { next(err); }
};

// ─── GET SINGLE REPORT ───
const getReport = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT r.*,
             rt.code AS template_code, rt.name_ar AS template_name_ar, rt.name_en AS template_name_en, rt.icon AS template_icon,
             p.full_name_ar AS patient_name, p.full_name_en AS patient_name_en, p.mrn, p.id_number AS patient_id_number,
             p.gender AS patient_gender, p.age AS patient_age, p.nationality AS patient_nationality,
             author.full_name_ar AS author_name, author.specialty_ar AS author_specialty, author.scfhs_number AS author_scfhs,
             signer.full_name_ar AS signer_name,
             approver.full_name_ar AS approver_name,
             issuer_s.full_name_ar AS issuer_name,
             enterer.username AS enterer_username,
             enterer_staff.full_name_ar AS enterer_name,
             d.name_ar AS dept_name, d.name_en AS dept_name_en,
             f.name_ar AS facility_name
      FROM reports r
      LEFT JOIN report_templates rt ON rt.id = r.template_id
      LEFT JOIN patients p ON p.id = r.patient_id
      LEFT JOIN staff author ON author.id = r.authored_by_staff_id
      LEFT JOIN staff signer ON signer.id = r.signed_by_staff_id
      LEFT JOIN staff approver ON approver.id = r.approved_by_staff_id
      LEFT JOIN staff issuer_s ON issuer_s.id = r.issued_by_staff_id
      LEFT JOIN users enterer ON enterer.id = r.entered_by_user_id
      LEFT JOIN staff enterer_staff ON enterer_staff.user_id = enterer.id
      LEFT JOIN departments d ON d.id = r.department_id
      LEFT JOIN facilities f ON f.id = r.facility_id
      WHERE r.id = $1 AND r.is_active = true
    `, [req.params.id]);

    if (result.rows.length === 0)
      return error(res, 'التقرير غير موجود', 404);

    // Get signatures for this report (GA-10)
    const sigs = await query(`
      SELECT rs.*, s.full_name_ar AS staff_name, s.specialty_ar
      FROM report_signatures rs
      LEFT JOIN staff s ON s.id = rs.staff_id
      WHERE rs.report_id = $1
      ORDER BY rs.level, rs.timestamp
    `, [req.params.id]);

    const report = result.rows[0];
    report.signatures = sigs.rows;

    // GA-11: Log view
    await logAudit({
      ...getAuditContext(req),
      action: 'VIEW', tableName: 'reports', recordId: report.id,
      details: `عرض التقرير ${report.report_number}`,
    });

    return success(res, report);
  } catch (err) { next(err); }
};

// ─── CREATE REPORT ───
const createReport = async (req, res, next) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const {
      templateCode, patientId, authoredByStaffId, departmentId,
      diagnosis, treatment, chiefComplaint, medicalHistory, physicalExamination,
      labTests, radiology, recommendations, dischargeMedications, followUp,
      admissionDate, dischargeDate, examinationDate, recipient, purpose,
      // Trauma fields
      incidentDate, incidentDeclared, cutWoundsCount, cutWoundsDetails, cutWoundsCause,
      traumaticWoundsCount, traumaticWoundsDetails, traumaticWoundsCause,
      fracturesCount, fracturesDetails, fracturesCause, otherTrauma,
      cureTime, expectedCureDays, generalHealth, disabledFunction,
      policeStation, policeRef, letterNo,
      submitForReview,
    } = req.body;

    // Validate template
    const tmpl = await client.query('SELECT id, code FROM report_templates WHERE code = $1 AND is_active = true', [templateCode]);
    if (tmpl.rows.length === 0) return error(res, 'نوع التقرير غير صالح', 400);

    // Validate patient
    const pat = await client.query('SELECT id, full_name_ar FROM patients WHERE id = $1 AND is_active = true', [patientId]);
    if (pat.rows.length === 0) return error(res, 'المريض غير موجود', 400);

    // GA-01: Validate authored_by is a staff member
    const authorStaff = await client.query('SELECT id, full_name_ar FROM staff WHERE id = $1 AND is_active = true', [authoredByStaffId]);
    if (authorStaff.rows.length === 0) return error(res, 'الطبيب المعالج غير موجود', 400);

    // Generate report number
    const seqResult = await client.query(
      "SELECT COUNT(*) + 1 AS seq FROM reports WHERE template_id = $1", [tmpl.rows[0].id]
    );
    const reportNumber = GOV.generateReportNumber(tmpl.rows[0].code, seqResult.rows[0].seq);
    const status = submitForReview ? 'UnderReview' : 'Draft';
    const reportDate = new Date();

    // Get staff's facility & department
    const staffInfo = await client.query('SELECT facility_id, department_id FROM staff WHERE id = $1', [authoredByStaffId]);

    const result = await client.query(`
      INSERT INTO reports (
        report_number, template_id, patient_id, facility_id, department_id, status,
        entered_by_user_id, authored_by_staff_id,
        report_date, report_date_hijri,
        diagnosis, treatment, chief_complaint, medical_history, physical_examination,
        lab_tests, radiology, recommendations, discharge_medications, follow_up,
        admission_date, discharge_date, examination_date, recipient, purpose,
        incident_date, incident_declared, cut_wounds_count, cut_wounds_details, cut_wounds_cause,
        traumatic_wounds_count, traumatic_wounds_details, traumatic_wounds_cause,
        fractures_count, fractures_details, fractures_cause, other_trauma,
        cure_time, expected_cure_days, general_health, disabled_function,
        police_station, police_ref, letter_no,
        created_by
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,
        $21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41,$42,$43,$44,$45
      ) RETURNING id, report_number, status
    `, [
      reportNumber, tmpl.rows[0].id, patientId,
      departmentId || staffInfo.rows[0]?.facility_id, departmentId || staffInfo.rows[0]?.department_id,
      status, req.user.id, authoredByStaffId,
      reportDate, toHijri(reportDate),
      diagnosis, treatment, chiefComplaint, medicalHistory, physicalExamination,
      labTests, radiology, recommendations, dischargeMedications, followUp,
      admissionDate || null, dischargeDate || null, examinationDate || null, recipient, purpose,
      incidentDate || null, incidentDeclared ?? null,
      cutWoundsCount ?? null, cutWoundsDetails, cutWoundsCause,
      traumaticWoundsCount ?? null, traumaticWoundsDetails, traumaticWoundsCause,
      fracturesCount ?? null, fracturesDetails, fracturesCause, otherTrauma,
      cureTime, expectedCureDays ?? null, generalHealth, disabledFunction,
      policeStation, policeRef, letterNo,
      req.user.id,
    ]);

    const newReport = result.rows[0];

    // GA-11: Audit
    await logAudit({
      ...getAuditContext(req),
      action: 'CREATE', tableName: 'reports', recordId: newReport.id,
      details: `إنشاء تقرير ${reportNumber} — المريض: ${pat.rows[0].full_name_ar} — الطبيب المعالج: ${authorStaff.rows[0].full_name_ar}`,
    });

    if (submitForReview) {
      await logAudit({
        ...getAuditContext(req),
        action: 'SUBMIT', tableName: 'reports', recordId: newReport.id,
        details: `إرسال ${reportNumber} للتوقيع`,
      });
    }

    await client.query('COMMIT');
    return success(res, newReport, 'تم إنشاء التقرير بنجاح', 201);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// ─── UPDATE REPORT (Draft only — GA-09) ───
const updateReport = async (req, res, next) => {
  try {
    const report = await query('SELECT * FROM reports WHERE id = $1 AND is_active = true', [req.params.id]);
    if (report.rows.length === 0) return error(res, 'التقرير غير موجود', 404);

    // GA-09: Check immutability
    const editCheck = GOV.canEdit(report.rows[0]);
    if (!editCheck.ok) return error(res, editCheck.reason, 403);

    const r = report.rows[0];
    const {
      diagnosis, treatment, chiefComplaint, medicalHistory, physicalExamination,
      labTests, radiology, recommendations, dischargeMedications, followUp,
      admissionDate, dischargeDate, recipient, purpose,
      cutWoundsCount, cutWoundsDetails, cutWoundsCause,
      traumaticWoundsCount, traumaticWoundsDetails, traumaticWoundsCause,
      fracturesCount, fracturesDetails, fracturesCause, otherTrauma,
      cureTime, expectedCureDays, generalHealth, disabledFunction,
    } = req.body;

    await query(`
      UPDATE reports SET
        diagnosis = COALESCE($1, diagnosis), treatment = COALESCE($2, treatment),
        chief_complaint = COALESCE($3, chief_complaint), medical_history = COALESCE($4, medical_history),
        physical_examination = COALESCE($5, physical_examination), lab_tests = COALESCE($6, lab_tests),
        radiology = COALESCE($7, radiology), recommendations = COALESCE($8, recommendations),
        discharge_medications = COALESCE($9, discharge_medications), follow_up = COALESCE($10, follow_up),
        admission_date = COALESCE($11, admission_date), discharge_date = COALESCE($12, discharge_date),
        recipient = COALESCE($13, recipient), purpose = COALESCE($14, purpose),
        cut_wounds_count = COALESCE($15, cut_wounds_count), cut_wounds_details = COALESCE($16, cut_wounds_details),
        cut_wounds_cause = COALESCE($17, cut_wounds_cause),
        traumatic_wounds_count = COALESCE($18, traumatic_wounds_count), traumatic_wounds_details = COALESCE($19, traumatic_wounds_details),
        traumatic_wounds_cause = COALESCE($20, traumatic_wounds_cause),
        fractures_count = COALESCE($21, fractures_count), fractures_details = COALESCE($22, fractures_details),
        fractures_cause = COALESCE($23, fractures_cause), other_trauma = COALESCE($24, other_trauma),
        cure_time = COALESCE($25, cure_time), expected_cure_days = COALESCE($26, expected_cure_days),
        general_health = COALESCE($27, general_health), disabled_function = COALESCE($28, disabled_function),
        updated_at = NOW(), updated_by = $29
      WHERE id = $30
    `, [
      diagnosis, treatment, chiefComplaint, medicalHistory, physicalExamination,
      labTests, radiology, recommendations, dischargeMedications, followUp,
      admissionDate, dischargeDate, recipient, purpose,
      cutWoundsCount, cutWoundsDetails, cutWoundsCause,
      traumaticWoundsCount, traumaticWoundsDetails, traumaticWoundsCause,
      fracturesCount, fracturesDetails, fracturesCause, otherTrauma,
      cureTime, expectedCureDays, generalHealth, disabledFunction,
      req.user.id, req.params.id,
    ]);

    await logAudit({
      ...getAuditContext(req), action: 'UPDATE', tableName: 'reports', recordId: req.params.id,
      details: `تحديث التقرير ${r.report_number}`,
    });

    return success(res, null, 'تم تحديث التقرير');
  } catch (err) { next(err); }
};

// ─── SUBMIT FOR REVIEW (Draft → UnderReview) ───
const submitForReview = async (req, res, next) => {
  try {
    const r = (await query('SELECT * FROM reports WHERE id = $1', [req.params.id])).rows[0];
    if (!r) return error(res, 'التقرير غير موجود', 404);

    const check = GOV.canSubmitForReview(r, req.user.id);
    if (!check.ok) return error(res, check.reason, 403);

    await query("UPDATE reports SET status = 'UnderReview', updated_at = NOW(), updated_by = $1 WHERE id = $2",
      [req.user.id, r.id]);

    await logAudit({
      ...getAuditContext(req), action: 'SUBMIT', tableName: 'reports', recordId: r.id,
      details: `إرسال ${r.report_number} للتوقيع`,
    });

    return success(res, { status: 'UnderReview' }, 'تم إرسال التقرير للتوقيع');
  } catch (err) { next(err); }
};

// ─── SIGN (UnderReview → Signed) — GA-04/GA-10 ───
const signReport = async (req, res, next) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const r = (await client.query('SELECT * FROM reports WHERE id = $1', [req.params.id])).rows[0];
    if (!r) { await client.query('ROLLBACK'); return error(res, 'التقرير غير موجود', 404); }

    const check = GOV.canSign(r, req.user.staffId);
    if (!check.ok) { await client.query('ROLLBACK'); return error(res, check.reason, 403); }

    const now = new Date().toISOString();

    // Update report status + signed_by
    await client.query(`
      UPDATE reports SET status = 'Signed', signed_by_staff_id = $1, signed_at = $2,
                         updated_at = NOW(), updated_by = $3 WHERE id = $4
    `, [req.user.staffId, now, req.user.id, r.id]);

    // GA-10: Record signature
    await client.query(`
      INSERT INTO report_signatures (report_id, staff_id, user_id, level, type, staff_name_ar, staff_role, staff_specialty, staff_scfhs, ip_address, user_agent, timestamp)
      VALUES ($1, $2, $3, 1, 'SIGN', $4, $5, $6, $7, $8, $9, $10)
    `, [r.id, req.user.staffId, req.user.id, req.user.fullNameAr,
        req.user.roles[0], req.user.specialtyAr, req.user.scfhs,
        req.ip, req.headers['user-agent'], now]);

    // GA-11: Audit
    await logAudit({
      ...getAuditContext(req), action: 'SIGN', tableName: 'reports', recordId: r.id,
      details: `توقيع إلكتروني على ${r.report_number} — المسؤولية الطبية والقانونية: ${req.user.fullNameAr}`,
    });

    await client.query('COMMIT');
    return success(res, { status: 'Signed', signedAt: now }, 'تم التوقيع بنجاح');
  } catch (err) { await client.query('ROLLBACK'); next(err); }
  finally { client.release(); }
};

// ─── APPROVE (Signed → Approved) — GA-10 ───
const approveReport = async (req, res, next) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const r = (await client.query('SELECT * FROM reports WHERE id = $1', [req.params.id])).rows[0];
    if (!r) { await client.query('ROLLBACK'); return error(res, 'التقرير غير موجود', 404); }

    const check = GOV.canApprove(r, req.user.roles);
    if (!check.ok) { await client.query('ROLLBACK'); return error(res, check.reason, 403); }

    const now = new Date().toISOString();

    await client.query(`
      UPDATE reports SET status = 'Approved', approved_by_staff_id = $1, approved_at = $2,
                         updated_at = NOW(), updated_by = $3 WHERE id = $4
    `, [req.user.staffId, now, req.user.id, r.id]);

    await client.query(`
      INSERT INTO report_signatures (report_id, staff_id, user_id, level, type, staff_name_ar, staff_role, ip_address, user_agent, timestamp)
      VALUES ($1, $2, $3, 2, 'APPROVE', $4, $5, $6, $7, $8)
    `, [r.id, req.user.staffId, req.user.id, req.user.fullNameAr,
        req.user.roles[0], req.ip, req.headers['user-agent'], now]);

    await logAudit({
      ...getAuditContext(req), action: 'APPROVE', tableName: 'reports', recordId: r.id,
      details: `اعتماد ${r.report_number} بواسطة ${req.user.fullNameAr}`,
    });

    await client.query('COMMIT');
    return success(res, { status: 'Approved', approvedAt: now }, 'تم الاعتماد بنجاح');
  } catch (err) { await client.query('ROLLBACK'); next(err); }
  finally { client.release(); }
};

// ─── REJECT (→ Draft) ───
const rejectReport = async (req, res, next) => {
  try {
    const r = (await query('SELECT * FROM reports WHERE id = $1', [req.params.id])).rows[0];
    if (!r) return error(res, 'التقرير غير موجود', 404);

    const check = GOV.canReject(r, req.user.roles);
    if (!check.ok) return error(res, check.reason, 403);

    const { reason: rejectionReason } = req.body;
    if (!rejectionReason) return error(res, 'سبب الرفض مطلوب', 400);

    await query(`
      UPDATE reports SET status = 'Draft', rejection_reason = $1, rejected_by_user_id = $2, rejected_at = NOW(),
                         signed_by_staff_id = NULL, signed_at = NULL,
                         updated_at = NOW(), updated_by = $2 WHERE id = $3
    `, [rejectionReason, req.user.id, r.id]);

    await logAudit({
      ...getAuditContext(req), action: 'REJECT', tableName: 'reports', recordId: r.id,
      details: `رفض ${r.report_number} — السبب: ${rejectionReason}`,
    });

    return success(res, { status: 'Draft' }, 'تم رفض التقرير');
  } catch (err) { next(err); }
};

// ─── FINALIZE (Approved → Final) ───
const finalizeReport = async (req, res, next) => {
  try {
    const r = (await query('SELECT * FROM reports WHERE id = $1', [req.params.id])).rows[0];
    if (!r) return error(res, 'التقرير غير موجود', 404);

    const check = GOV.canFinalize(r, req.user.roles);
    if (!check.ok) return error(res, check.reason, 403);

    await query("UPDATE reports SET status = 'Final', updated_at = NOW(), updated_by = $1 WHERE id = $2",
      [req.user.id, r.id]);

    await logAudit({
      ...getAuditContext(req), action: 'FINALIZE', tableName: 'reports', recordId: r.id,
      details: `إقفال نهائي ${r.report_number}`,
    });

    return success(res, { status: 'Final' }, 'تم الإقفال النهائي');
  } catch (err) { next(err); }
};

// ─── ISSUE (Final → Issued) — GA-10 ───
const issueReport = async (req, res, next) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const r = (await client.query('SELECT * FROM reports WHERE id = $1', [req.params.id])).rows[0];
    if (!r) { await client.query('ROLLBACK'); return error(res, 'التقرير غير موجود', 404); }

    const check = GOV.canIssue(r, req.user.roles);
    if (!check.ok) { await client.query('ROLLBACK'); return error(res, check.reason, 403); }

    const now = new Date().toISOString();

    await client.query(`
      UPDATE reports SET status = 'Issued', issued_by_staff_id = $1, issued_at = $2,
                         updated_at = NOW(), updated_by = $3 WHERE id = $4
    `, [req.user.staffId, now, req.user.id, r.id]);

    await client.query(`
      INSERT INTO report_signatures (report_id, staff_id, user_id, level, type, staff_name_ar, staff_role, ip_address, user_agent, timestamp)
      VALUES ($1, $2, $3, 3, 'ISSUE', $4, $5, $6, $7, $8)
    `, [r.id, req.user.staffId, req.user.id, req.user.fullNameAr,
        req.user.roles[0], req.ip, req.headers['user-agent'], now]);

    await logAudit({
      ...getAuditContext(req), action: 'ISSUE', tableName: 'reports', recordId: r.id,
      details: `إصدار ${r.report_number} بواسطة ${req.user.fullNameAr}`,
    });

    await client.query('COMMIT');
    return success(res, { status: 'Issued', issuedAt: now }, 'تم إصدار التقرير');
  } catch (err) { await client.query('ROLLBACK'); next(err); }
  finally { client.release(); }
};

// ─── SOFT DELETE (GA-21) ───
const deleteReport = async (req, res, next) => {
  try {
    const r = (await query('SELECT * FROM reports WHERE id = $1', [req.params.id])).rows[0];
    if (!r) return error(res, 'التقرير غير موجود', 404);

    const editCheck = GOV.canEdit(r);
    if (!editCheck.ok) return error(res, editCheck.reason, 403);

    await query("UPDATE reports SET is_active = false, cancelled_reason = $1, cancelled_by_user_id = $2, cancelled_at = NOW(), status = 'Cancelled' WHERE id = $3",
      [req.body.reason || 'حذف بواسطة المستخدم', req.user.id, r.id]);

    await logAudit({
      ...getAuditContext(req), action: 'DELETE', tableName: 'reports', recordId: r.id,
      details: `حذف منطقي ${r.report_number}`,
    });

    return success(res, null, 'تم حذف التقرير (حذف منطقي)');
  } catch (err) { next(err); }
};

// ─── REPORT STATISTICS ───
const getStats = async (req, res, next) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'Draft') AS draft,
        COUNT(*) FILTER (WHERE status = 'UnderReview') AS under_review,
        COUNT(*) FILTER (WHERE status = 'Signed') AS signed,
        COUNT(*) FILTER (WHERE status = 'Approved') AS approved,
        COUNT(*) FILTER (WHERE status = 'Final') AS final,
        COUNT(*) FILTER (WHERE status = 'Issued') AS issued,
        COUNT(*) FILTER (WHERE status = 'Cancelled') AS cancelled
      FROM reports WHERE is_active = true
    `);
    return success(res, stats.rows[0], 'إحصائيات التقارير');
  } catch (err) { next(err); }
};

module.exports = {
  listReports, getReport, createReport, updateReport,
  submitForReview, signReport, approveReport, rejectReport,
  finalizeReport, issueReport, deleteReport, getStats,
};
