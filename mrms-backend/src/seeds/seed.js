// ═══════════════════════════════════════════════
// Database Seed — Sample Data
// Matches frontend prototype data
// ═══════════════════════════════════════════════
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const bcrypt = require('bcryptjs');
const { pool, query } = require('../config/db');
const { migrate } = require('./migrate');

async function seed() {
  console.log('🌱 Seeding MRMS database...\n');

  try {
    // Run migration first
    await migrate();

    const hash = await bcrypt.hash('P@ssw0rd', 12);

    // ─── Facility ───
    const [facility] = (await query(`
      INSERT INTO facilities (code, name_ar, name_en, city, region, sub_system_ar, sub_system_en, director_name, director_title)
      VALUES ('KFMC_TAIF', 'مجمع الملك فيصل الطبي بالطائف', 'King Faisal Medical Complex - Taif',
              'الطائف', 'مكة المكرمة',
              'مديرية الشؤون الصحية بمحافظة الطائف', 'Directorate of Health Affairs - Taif',
              'د. خالد بن وصل الله الثمالي', 'مدير مجمع الملك فيصل الطبي بالطائف')
      ON CONFLICT (code) DO UPDATE SET updated_at = NOW() RETURNING id
    `)).rows;

    // ─── Departments ───
    const depts = [
      ['ADMIN', 'مكتب مدير مجمع الملك فيصل', 'Director Office'],
      ['MED_ADMIN', 'الإدارة الطبية', 'Medical Administration'],
      ['ER', 'قسم الطوارئ', 'Emergency Department'],
      ['SURGERY', 'قسم الجراحة', 'Surgery Department'],
      ['INT_MED', 'اقسام الباطنة', 'Internal Medicine'],
      ['OB_GYN', 'النساء والولادة', 'OB/GYN'],
      ['PEDIATRICS', 'قسم الأطفال', 'Pediatrics'],
      ['ORTHO', 'العظام', 'Orthopedics'],
      ['ICU_ADULT', 'العناية المركزة كبار', 'Adult ICU'],
      ['ICU_PED', 'العناية المركزة أطفال', 'Pediatric ICU'],
      ['OPTICS', 'البصريات', 'Optics'],
      ['OPHTH', 'العيون', 'Ophthalmology'],
      ['CLINICS', 'قسم العيادات', 'Clinics'],
      ['MED_REPORTS', 'التقارير الطبية', 'Medical Reports'],
      ['MED_RECORDS', 'السجلات الطبية', 'Medical Records'],
      ['LAB', 'قسم المختبر', 'Laboratory'],
      ['RADIOLOGY', 'أقسام الأشعة', 'Radiology'],
      ['PHARMACY', 'قسم الصيدلية', 'Pharmacy'],
      ['HR', 'الموارد البشرية', 'Human Resources'],
      ['IT', 'تقنية المعلومات', 'IT / e-Health']
    ];
    const deptMap = {};
    for (const [code, ar, en] of depts) {
      const r = (await query(`
        INSERT INTO departments (code, name_ar, name_en, facility_id)
        VALUES ($1, $2, $3, $4) ON CONFLICT (code) DO UPDATE SET updated_at = NOW() RETURNING id
      `, [code, ar, en, facility.id])).rows[0];
      deptMap[code] = r.id;
    }

    // ─── Roles ───
    const roles = [
      ['Admin', 'مدير النظام', true],
      ['Doctor', 'طبيب', false],
      ['DeptHead', 'رئيس قسم', false],
      ['MedicalDirector', 'مدير طبي', false],
      ['HospitalDirector', 'مدير المجمع', false],
      ['ReportOfficer', 'موظف تقارير طبية', false],
      ['DataEntry', 'مدخل بيانات', false]
    ];
    const roleMap = {};
    for (const [name, nameAr, isSystem] of roles) {
      const r = (await query(`
        INSERT INTO roles (name, name_ar, is_system) VALUES ($1, $2, $3)
        ON CONFLICT (name) DO UPDATE SET updated_at = NOW() RETURNING id
      `, [name, nameAr, isSystem])).rows[0];
      roleMap[name] = r.id;
    }

    // ─── Permissions ───
    const perms = [
      ['CREATE_REPORT', 'إنشاء تقرير', 'Create Report', 'reports'],
      ['EDIT_REPORT', 'تعديل تقرير', 'Edit Report', 'reports'],
      ['VIEW_REPORT', 'عرض تقرير', 'View Report', 'reports'],
      ['SIGN_REPORT', 'توقيع تقرير', 'Sign Report', 'reports'],
      ['APPROVE_REPORT', 'اعتماد تقرير', 'Approve Report', 'reports'],
      ['ISSUE_REPORT', 'إصدار تقرير', 'Issue Report', 'reports'],
      ['DELETE_REPORT', 'حذف تقرير', 'Delete Report', 'reports'],
      ['ENTER_REPORT_ON_BEHALF', 'إدخال تقرير نيابة عن طبيب', 'Enter Report on Behalf', 'reports'],
      ['VIEW_AUDIT', 'عرض سجل التدقيق', 'View Audit Log', 'audit'],
      ['MANAGE_USERS', 'إدارة المستخدمين', 'Manage Users', 'admin'],
      ['MANAGE_STAFF', 'إدارة الموظفين', 'Manage Staff', 'admin'],
      ['MANAGE_PATIENTS', 'إدارة المرضى', 'Manage Patients', 'admin'],
      ['MANAGE_DATA', 'إدارة البيانات المرجعية', 'Manage Reference Data', 'admin']
    ];
    const permMap = {};
    for (const [code, ar, en, mod] of perms) {
      const r = (await query(`
        INSERT INTO permissions (code, name_ar, name_en, module) VALUES ($1, $2, $3, $4)
        ON CONFLICT (code) DO UPDATE SET name_ar = $2 RETURNING id
      `, [code, ar, en, mod])).rows[0];
      permMap[code] = r.id;
    }

    // ─── Role ↔ Permission mapping ───
    const rolePerms = {
      Admin: Object.keys(permMap),
      Doctor: ['CREATE_REPORT', 'EDIT_REPORT', 'VIEW_REPORT', 'SIGN_REPORT'],
      DeptHead: ['CREATE_REPORT', 'EDIT_REPORT', 'VIEW_REPORT', 'SIGN_REPORT', 'APPROVE_REPORT'],
      MedicalDirector: ['VIEW_REPORT', 'APPROVE_REPORT', 'ISSUE_REPORT', 'VIEW_AUDIT'],
      HospitalDirector: ['VIEW_REPORT', 'APPROVE_REPORT', 'ISSUE_REPORT', 'VIEW_AUDIT'],
      ReportOfficer: ['CREATE_REPORT', 'EDIT_REPORT', 'VIEW_REPORT', 'ENTER_REPORT_ON_BEHALF', 'MANAGE_PATIENTS'],
      DataEntry: ['CREATE_REPORT', 'EDIT_REPORT', 'VIEW_REPORT', 'ENTER_REPORT_ON_BEHALF']
    };
    for (const [role, permCodes] of Object.entries(rolePerms)) {
      for (const code of permCodes) {
        if (roleMap[role] && permMap[code]) {
          await query('INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [roleMap[role], permMap[code]]);
        }
      }
    }

    // ─── Users ───
    const usersData = [
      ['dr.emad', 'dr.emad@kfmc.sa', hash],
      ['dr.amal', 'dr.amal@kfmc.sa', hash],
      ['depthead', 'depthead@kfmc.sa', hash],
      ['meddir', 'meddir@kfmc.sa', hash],
      ['director', 'director@kfmc.sa', hash],
      ['dr.hassan', 'dr.hassan@kfmc.sa', hash],
      ['dr.mona', 'dr.mona@kfmc.sa', hash],
      ['reports.officer', 'reports@kfmc.sa', hash],
      ['admin', 'admin@kfmc.sa', hash]
    ];
    const userMap = {};
    for (const [username, email, pw] of usersData) {
      const r = (await query(`
        INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3)
        ON CONFLICT (username) DO UPDATE SET updated_at = NOW() RETURNING id
      `, [username, email, pw])).rows[0];
      userMap[username] = r.id;
    }

    // ─── User ↔ Role mapping ───
    const userRolesMap = {
      'dr.emad': ['Doctor'],
      'dr.amal': ['Doctor'],
      'depthead': ['DeptHead'],
      'meddir': ['MedicalDirector'],
      'director': ['HospitalDirector'],
      'dr.hassan': ['Doctor'],
      'dr.mona': ['Doctor'],
      'reports.officer': ['ReportOfficer'],
      'admin': ['Admin']
    };
    for (const [username, roleNames] of Object.entries(userRolesMap)) {
      for (const roleName of roleNames) {
        await query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [userMap[username], roleMap[roleName]]);
      }
    }

    // ─── GA-01: Staff (Hospital Employee Identity) ───
    const staffData = [
      ['dr.emad', 'EMP-001', 'د. عماد عمار الأتيهبي', 'Dr. Emad Al-Atihibi', 'MED_REPORTS', 'طبيب التقارير الطبية', 'Medical Reports Physician', 'Physicians', '12345'],
      ['dr.amal', 'EMP-002', 'د. أمل عبدالله باكر', 'Dr. Amal Abdullah Baker', 'OB_GYN', 'استشاري نساء وولادة', 'OB/GYN Consultant', 'Physicians', '12346'],
      ['depthead', 'EMP-003', 'د. سعد المحمدي', 'Dr. Saad Al-Mohammadi', 'SURGERY', 'رئيس قسم الجراحة', 'Head of Surgery', 'Physicians', '12347'],
      ['meddir', 'EMP-004', 'د. فهد العتيبي', 'Dr. Fahd Al-Otaibi', 'MED_ADMIN', 'المدير الطبي', 'Medical Director', 'Physicians', '12348'],
      ['director', 'EMP-005', 'د. خالد بن وصل الله الثمالي', 'Dr. Khalid Al-Thamali', 'ADMIN', 'مدير المجمع', 'Hospital Director', 'Physicians', '12349'],
      ['dr.hassan', 'EMP-006', 'د. حسن عبدالرحمن الغامدي', 'Dr. Hassan Al-Ghamdi', 'PEDIATRICS', 'طب الأطفال', 'Pediatrics', 'Physicians', '12350'],
      ['dr.mona', 'EMP-007', 'د. منى سعيد الحارثي', 'Dr. Mona Al-Harthi', 'ER', 'طب الطوارئ', 'Emergency Medicine', 'Physicians', '12351'],
      ['reports.officer', 'EMP-008', 'سارة أحمد الحربي', 'Sarah Al-Harbi', 'MED_REPORTS', 'موظفة تقارير طبية', 'Reports Officer', 'Administrators', null]
    ];
    const staffMap = {};
    for (const [username, empNum, ar, en, deptCode, specAr, specEn, cat, scfhs] of staffData) {
      const r = (await query(`
        INSERT INTO staff (user_id, employee_number, full_name_ar, full_name_en, department_id, facility_id,
                           specialty_ar, specialty_en, category, scfhs_number, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW() RETURNING id
      `, [userMap[username], empNum, ar, en, deptCode ? deptMap[deptCode] : null, facility.id,
          specAr, specEn, cat, scfhs, userMap.admin])).rows[0];
      staffMap[username] = r.id;
    }

    // ─── Report Templates ───
    const templates = [
      ['MEDICAL', 'تقرير طبي عام', 'General Medical Report', '📋', '#2563EB', 25, 3],
      ['CONSENT', 'نموذج موافقة/طلب', 'Consent/Request Form', '📝', '#059669', 15, 2],
      ['DETAILED', 'تقرير طبي مفصل', 'Detailed Medical Report', '📑', '#7C3AED', 30, 3],
      ['ALTERNATIVE', 'تقرير طبي بديل', 'Alternative Medical Report', '📄', '#D97706', 20, 2],
      ['TRAUMA', 'تقرير الحالات الإصابية', 'Traumatic Medical Report', '🚑', '#DC2626', 45, 3]
    ];
    const tmplMap = {};
    for (const [code, ar, en, icon, color, fields, levels] of templates) {
      const r = (await query(`
        INSERT INTO report_templates (code, name_ar, name_en, icon, color, field_count, approval_levels)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (code) DO UPDATE SET updated_at = NOW() RETURNING id
      `, [code, ar, en, icon, color, fields, levels])).rows[0];
      tmplMap[code] = r.id;
    }

    // ─── Patients ───
    const patientsData = [
      ['102030', 'نورة مسفر غازي الأحمدي', '1045454888', 'أنثى', 47, 'سعودية'],
      ['192010', 'عبدالله عواض رجاء الذيابي', '1077979950', 'ذكر', 32, 'سعودي'],
      ['301045', 'فاطمة علي الزهراني', '1088776655', 'أنثى', 29, 'سعودية']
    ];
    const patientMap = {};
    for (const [mrn, name, idNum, gender, age, nat] of patientsData) {
      const r = (await query(`
        INSERT INTO patients (mrn, full_name_ar, id_number, gender, age, nationality, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (mrn) DO UPDATE SET updated_at = NOW() RETURNING id
      `, [mrn, name, idNum, gender, age, nat, userMap.admin])).rows[0];
      patientMap[mrn] = r.id;
    }

    // ─── Sample Reports ───
    await query(`
      INSERT INTO reports (report_number, template_id, patient_id, facility_id, department_id, status,
        entered_by_user_id, authored_by_staff_id, signed_by_staff_id, signed_at,
        approved_by_staff_id, approved_at, issued_by_staff_id, issued_at,
        report_date, diagnosis, treatment, recipient, created_by)
      VALUES ($1, $2, $3, $4, $5, 'Issued',
        $6, $7, $7, NOW() - INTERVAL '3 days',
        $8, NOW() - INTERVAL '2 days', $9, NOW() - INTERVAL '1 day',
        CURRENT_DATE - 5, 'الحمل والولادة — ولادة قيصرية', 'عملية قيصرية', 'ضابط خفر مركز شرطة الفيصلية', $6)
      ON CONFLICT (report_number) DO NOTHING
    `, [
      'MEDICAL-2026-000001', tmplMap.MEDICAL, patientMap['102030'], facility.id, deptMap.OBGYN,
      userMap['reports.officer'], staffMap['dr.amal'],
      staffMap['depthead'], staffMap['director']
    ]);

    await query(`
      INSERT INTO reports (report_number, template_id, patient_id, facility_id, department_id, status,
        entered_by_user_id, authored_by_staff_id,
        report_date, diagnosis, treatment, recipient, created_by)
      VALUES ($1, $2, $3, $4, $5, 'UnderReview',
        $6, $7, CURRENT_DATE, 'إصابة في المرفق الأيسر', 'فحص وأشعة', 'مدير مركز شرطة الحوية', $6)
      ON CONFLICT (report_number) DO NOTHING
    `, [
      'TRAUMA-2026-000001', tmplMap.TRAUMA, patientMap['192010'], facility.id, deptMap.SURGERY,
      userMap['dr.emad'], staffMap['dr.emad']
    ]);

    console.log('\n✅ Seed complete!');
    console.log('  ├─ 1 Facility');
    console.log(`  ├─ ${depts.length} Departments`);
    console.log(`  ├─ ${roles.length} Roles + ${perms.length} Permissions`);
    console.log(`  ├─ ${usersData.length} Users + ${staffData.length} Staff`);
    console.log(`  ├─ ${templates.length} Report Templates`);
    console.log(`  ├─ ${patientsData.length} Patients`);
    console.log('  └─ 2 Sample Reports');
    console.log('\n📝 Login credentials (all passwords: P@ssw0rd):');
    console.log('  dr.emad / dr.amal / depthead / director / reports.officer / admin');

  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    console.error(err.stack);
  } finally {
    await pool.end();
  }
}

seed();
