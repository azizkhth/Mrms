import { useState, useEffect, useRef } from "react";

// ═══════════════════════════════════════
// UUID GENERATOR (GA-02 partial)
// ═══════════════════════════════════════
const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16); });

// ═══════════════════════════════════════
// GOVERNANCE ENGINE (GA-20)
// ═══════════════════════════════════════
const GOV = {
  canSubmitForReview: (report, userId) => {
    if (report.status !== "Draft") return { ok: false, reason: "التقرير ليس مسودة" };
    if (report.enteredByUser !== userId) return { ok: false, reason: "فقط من أدخل التقرير يمكنه إرساله" };
    if (!report.diagnosis) return { ok: false, reason: "التشخيص مطلوب" };
    return { ok: true };
  },
  canSign: (report, username) => {
    if (report.status !== "UnderReview") return { ok: false, reason: "التقرير ليس بانتظار التوقيع" };
    if (username !== report.authoredByStaff) return { ok: false, reason: "فقط الطبيب المعالج يمكنه التوقيع" };
    return { ok: true };
  },
  canApprove: (report, userRole) => {
    if (report.status !== "Signed") return { ok: false, reason: "التقرير لم يُوقّع بعد" };
    if (!["DeptHead", "MedicalDirector", "HospitalDirector"].includes(userRole)) return { ok: false, reason: "ليس لديك صلاحية الاعتماد" };
    return { ok: true };
  },
  canFinalize: (report, userRole) => {
    if (report.status !== "Approved") return { ok: false, reason: "التقرير لم يُعتمد بعد" };
    if (!["HospitalDirector", "MedicalDirector"].includes(userRole)) return { ok: false, reason: "ليس لديك صلاحية الإقفال" };
    return { ok: true };
  },
  canIssue: (report) => {
    if (report.status !== "Final") return { ok: false, reason: "التقرير لم يُقفل نهائياً" };
    return { ok: true };
  },
  canEdit: (report) => {
    if (["Final", "Issued", "Cancelled"].includes(report.status)) return { ok: false, reason: "التقرير مُقفل — لا يمكن تعديله (GA-09)" };
    return { ok: true };
  },
  canDelete: () => ({ ok: false, reason: "الحذف الفعلي غير مسموح — حذف منطقي فقط (GA-21)" }),
};

// ═══════════════════════════════════════
// MOCK DATA
// ═══════════════════════════════════════

// ── GA-01: STAFF TABLE (hospital employees — legal identity) ──
const initStaff = () => ({
  "STF-001": { id: "STF-001", name: "د. أمل عبدالله باكر", nameEn: "Dr. Amal Abdullah Baker", role: "Doctor", roleAr: "طبيبة معالجة", dept: "النساء والولادة", deptEn: "OB/GYN", deptCode: "OB_GYN", avatar: "أب", specialty: "استشاري نساء وولادة", specialtyEn: "OB/GYN Consultant", scfhs: "SC-2019-4521", phone: "0551112222", email: "amal@kfmc.sa", idNum: "1044332211", category: "Physicians", status: "Active", createdAt: "2024-01-15" },
  "STF-002": { id: "STF-002", name: "د. عماد عمار الأتيهبي", nameEn: "Dr. Emad Al-Atihibi", role: "ReportOfficer", roleAr: "طبيب التقارير الطبية", dept: "التقارير الطبية", deptEn: "Medical Reports", deptCode: "MED_REPORTS", avatar: "عأ", specialty: "طبيب التقارير الطبية", specialtyEn: "Medical Reports Physician", scfhs: "SC-2018-3312", phone: "0552223333", email: "emad@kfmc.sa", idNum: "1055443322", category: "Physicians", status: "Active", createdAt: "2024-01-15" },
  "STF-003": { id: "STF-003", name: "د. سعد المحمدي", nameEn: "Dr. Saad Al-Mohammadi", role: "DeptHead", roleAr: "رئيس القسم", dept: "الجراحة", deptEn: "Surgery", deptCode: "SURGERY", avatar: "سم", specialty: "رئيس قسم الجراحة", specialtyEn: "Head of Surgery", scfhs: "SC-2015-1102", phone: "0553334444", email: "saad@kfmc.sa", idNum: "1066554433", category: "Physicians", status: "Active", createdAt: "2024-01-15" },
  "STF-004": { id: "STF-004", name: "د. فهد العتيبي", nameEn: "Dr. Fahd Al-Otaibi", role: "MedicalDirector", roleAr: "المدير الطبي", dept: "الإدارة الطبية", deptEn: "Medical Admin", deptCode: "MED_ADMIN", avatar: "فع", specialty: "المدير الطبي", specialtyEn: "Medical Director", scfhs: "SC-2010-0891", phone: "0554445555", email: "fahd@kfmc.sa", idNum: "1077665544", category: "Physicians", status: "Active", createdAt: "2024-01-15" },
  "STF-005": { id: "STF-005", name: "د. خالد بن وصل الله الثمالي", nameEn: "Dr. Khalid Al-Thamali", role: "HospitalDirector", roleAr: "مدير المجمع", dept: "الإدارة", deptEn: "Administration", deptCode: "ADMIN", avatar: "خث", specialty: "مدير مجمع الملك فيصل الطبي بالطائف", specialtyEn: "Director KFMC", scfhs: "SC-2008-0215", phone: "0555556666", email: "khalid@kfmc.sa", idNum: "1088776655", category: "Physicians", status: "Active", createdAt: "2024-01-15" },
  "STF-006": { id: "STF-006", name: "د. حسن عبدالرحمن الغامدي", nameEn: "Dr. Hassan Al-Ghamdi", role: "Doctor", roleAr: "طبيب", dept: "الأطفال", deptEn: "Pediatrics", deptCode: "PEDIATRICS", avatar: "حغ", specialty: "طب الأطفال", specialtyEn: "Pediatrics", scfhs: "SC-2020-5567", phone: "0557778888", email: "hassan@kfmc.sa", idNum: "1033221100", category: "Physicians", status: "Active", createdAt: "2024-03-01" },
  "STF-007": { id: "STF-007", name: "د. منى سعيد الحارثي", nameEn: "Dr. Mona Al-Harthi", role: "Doctor", roleAr: "طبيبة", dept: "الطوارئ", deptEn: "Emergency", deptCode: "ER", avatar: "مح", specialty: "طب الطوارئ", specialtyEn: "Emergency Medicine", scfhs: "SC-2021-6678", phone: "0558889999", email: "mona@kfmc.sa", idNum: "1099887766", category: "Physicians", status: "Active", createdAt: "2024-05-10" },
});

// ── GA-01: USERS TABLE (authentication identity only) ──
const initUsers = () => ({
  "dr.amal": { id: "USR-001", username: "dr.amal", staffId: "STF-001", name: "د. أمل عبدالله باكر", nameEn: "Dr. Amal Abdullah Baker", role: "Doctor", roleAr: "طبيبة معالجة", dept: "النساء والولادة", deptEn: "OB/GYN", avatar: "أب", specialty: "استشاري نساء وولادة", specialtyEn: "OB/GYN Consultant", scfhs: "SC-2019-4521", phone: "0551112222", email: "amal@kfmc.sa", status: "Active", permissions: [] },
  "dr.emad": { id: "USR-002", username: "dr.emad", staffId: "STF-002", name: "د. عماد عمار الأتيهبي", nameEn: "Dr. Emad Al-Atihibi", role: "ReportOfficer", roleAr: "طبيب التقارير الطبية", dept: "التقارير الطبية", deptEn: "Medical Reports", avatar: "عأ", specialty: "طبيب التقارير الطبية", specialtyEn: "Medical Reports Physician", scfhs: "SC-2018-3312", phone: "0552223333", email: "emad@kfmc.sa", status: "Active", permissions: ["ENTER_REPORT_ON_BEHALF"] },
  "depthead": { id: "USR-003", username: "depthead", staffId: "STF-003", name: "د. سعد المحمدي", nameEn: "Dr. Saad Al-Mohammadi", role: "DeptHead", roleAr: "رئيس القسم", dept: "الجراحة", deptEn: "Surgery", avatar: "سم", specialty: "رئيس قسم الجراحة", specialtyEn: "Head of Surgery", scfhs: "SC-2015-1102", phone: "0553334444", email: "saad@kfmc.sa", status: "Active", permissions: ["APPROVE_REPORT"] },
  "meddir": { id: "USR-004", username: "meddir", staffId: "STF-004", name: "د. فهد العتيبي", nameEn: "Dr. Fahd Al-Otaibi", role: "MedicalDirector", roleAr: "المدير الطبي", dept: "الإدارة الطبية", deptEn: "Medical Admin", avatar: "فع", specialty: "المدير الطبي", specialtyEn: "Medical Director", scfhs: "SC-2010-0891", phone: "0554445555", email: "fahd@kfmc.sa", status: "Active", permissions: ["APPROVE_REPORT"] },
  "director": { id: "USR-005", username: "director", staffId: "STF-005", name: "د. خالد بن وصل الله الثمالي", nameEn: "Dr. Khalid Al-Thamali", role: "HospitalDirector", roleAr: "مدير المجمع", dept: "الإدارة", deptEn: "Administration", avatar: "خث", specialty: "مدير مجمع الملك فيصل الطبي بالطائف", specialtyEn: "Director KFMC", scfhs: "SC-2008-0215", phone: "0555556666", email: "khalid@kfmc.sa", status: "Active", permissions: ["APPROVE_REPORT", "ISSUE_REPORT"] },
  admin: { id: "USR-006", username: "admin", staffId: null, name: "مدير النظام", nameEn: "System Admin", role: "Admin", roleAr: "مدير النظام (فني)", dept: "تقنية المعلومات", deptEn: "IT", avatar: "من", specialty: "", specialtyEn: "", scfhs: "", phone: "0556667777", email: "admin@kfmc.sa", status: "Active", permissions: [] },
});

const initFacilityConfig = () => ({
  countryNameEn: "Kingdom of Saudi Arabia",
  countryNameAr: "المملكة العربية السعودية",
  systemNameEn: "Ministry of Health",
  systemNameAr: "وزارة الصحة",
  facilityNameEn: "King Faisal Medical Complex",
  facilityNameAr: "مجمع الملك فيصل الطبي بالطائف",
  departmentEn: "Medical Reports",
  departmentAr: "التقارير الطبية",
  subSystemEn: "Directorate of Health - Taif",
  subSystemAr: "مديرية الشؤون الصحية بمحافظة الطائف",
  logoImage: "",
  logoSubAr: "وزارة الصحة",
  logoSubEn: "Ministry of Health",
  directorName: "الدكتور / خالد بن وصل الله الثمالي",
  directorTitle: "مدير مجمع الملك فيصل الطبي بالطائف",
  directorTitleLabel: "تصديق المشرف العام للمجمع",
  confidentiality: "هذا التقرير سري ولا يجوز نسخه أو توزيعه بدون إذن — This report is confidential",
  stampImage: "",
});

const TEMPLATES = [
  { code: "GENERAL", nameAr: "تقرير طبي عام", nameEn: "General Medical Report", icon: "📋", color: "#2563EB", fields: 25, levels: 3 },
  { code: "DETAILED", nameAr: "تقرير طبي مفصل", nameEn: "Detailed Medical Report", icon: "📑", color: "#7C3AED", fields: 30, levels: 3 },
  { code: "TRAUMA", nameAr: "تقرير طبي إصابي", nameEn: "Traumatic Medical Report", icon: "🚑", color: "#DC2626", fields: 45, levels: 3 },
  { code: "ALTERNATIVE", nameAr: "تقرير طبي بديل", nameEn: "Alternative Medical Report", icon: "📄", color: "#059669", fields: 20, levels: 2 },
  { code: "CONSENT", nameAr: "نموذج موافقة/طلب", nameEn: "Consent/Request Form", icon: "✍️", color: "#D97706", fields: 15, levels: 2 },
];

const initPatients = () => [
  { id: 1, mrn: "192015", name: "أحمد محمد العتيبي", nameEn: "Ahmed Al-Otaibi", idNum: "1034567890", gender: "ذكر", genderEn: "Male", age: 41, nationality: "سعودي", phone: "0551234567", email: "", bloodType: "A+", maritalStatus: "متزوج", address: "الطائف - حي الشهداء", isActive: true },
  { id: 2, mrn: "192010", name: "عبدالله عوض رجاء الديابي", nameEn: "Abdullah Al-Diyabi", idNum: "1079779950", gender: "ذكر", genderEn: "Male", age: 36, nationality: "سعودي", phone: "0559876543", email: "", bloodType: "O+", maritalStatus: "متزوج", address: "الطائف - حي الحوية", isActive: true },
  { id: 3, mrn: "204965", name: "نورة سلطم غازي الزهراني", nameEn: "Noura Al-Zahrani", idNum: "1045454888", gender: "أنثى", genderEn: "Female", age: 48, nationality: "سعودية", phone: "0543216789", email: "", bloodType: "B+", maritalStatus: "متزوجة", address: "الطائف - حي الفيصلية", isActive: true },
  { id: 4, mrn: "187432", name: "فهد سعود المالكي", nameEn: "Fahd Al-Malki", idNum: "1087654321", gender: "ذكر", genderEn: "Male", age: 51, nationality: "سعودي", phone: "0567891234", email: "", bloodType: "AB+", maritalStatus: "متزوج", address: "الطائف - حي القمرية", isActive: true },
  { id: 5, mrn: "210087", name: "سارة أحمد الشريف", nameEn: "Sarah Al-Sharif", idNum: "1098765432", gender: "أنثى", genderEn: "Female", age: 34, nationality: "سعودية", phone: "0578965412", email: "", bloodType: "O-", maritalStatus: "عزباء", address: "الطائف - حي الشرقية", isActive: true },
  { id: 6, mrn: "195620", name: "محمد علي القرشي", nameEn: "Mohammed Al-Qurashi", idNum: "1012398765", gender: "ذكر", genderEn: "Male", age: 38, nationality: "سعودي", phone: "0532147896", email: "", bloodType: "A-", maritalStatus: "متزوج", address: "الطائف - حي السلامة", isActive: true },
];

const initDoctors = () => [
  { id: 1, username: "dr.amal", name: "د. أمل عبدالله باكر", nameEn: "Dr. Amal Baker", idNum: "1044332211", specialty: "استشاري نساء وولادة", specialtyCode: "OB_GYN", dept: "النساء والولادة", deptCode: "OB_GYN", role: "Doctor", scfhs: "SC-2019-4521", scfhsExpiry: "2027-06-15", phone: "0551112222", email: "amal@kfmc.sa", category: "Physicians", status: "Active" },
  { id: 2, username: "dr.emad", name: "د. عماد عمار الأتيهبي", nameEn: "Dr. Emad Al-Atihibi", idNum: "1055443322", specialty: "طبيب التقارير الطبية", specialtyCode: "MED_REPORTS", dept: "التقارير الطبية", deptCode: "MED_REPORTS", role: "Doctor", scfhs: "SC-2018-3312", scfhsExpiry: "2026-12-01", phone: "0552223333", email: "emad@kfmc.sa", category: "Physicians", status: "Active" },
  { id: 3, username: "depthead", name: "د. سعد المحمدي", nameEn: "Dr. Saad Al-Mohammadi", idNum: "1066554433", specialty: "جراحة عامة", specialtyCode: "GEN_SURGERY", dept: "الجراحة", deptCode: "SURGERY", role: "DeptHead", scfhs: "SC-2015-1102", scfhsExpiry: "2026-09-20", phone: "0553334444", email: "saad@kfmc.sa", category: "Physicians", status: "Active" },
  { id: 4, username: "meddir", name: "د. فهد العتيبي", nameEn: "Dr. Fahd Al-Otaibi", idNum: "1077665544", specialty: "طب باطني", specialtyCode: "INT_MED", dept: "الإدارة الطبية", deptCode: "MED_ADMIN", role: "MedicalDirector", scfhs: "SC-2010-0891", scfhsExpiry: "2027-03-10", phone: "0554445555", email: "fahd@kfmc.sa", category: "Physicians", status: "Active" },
  { id: 5, username: "director", name: "د. خالد بن وصل الله الثمالي", nameEn: "Dr. Khalid Al-Thamali", idNum: "1088776655", specialty: "إدارة صحية", specialtyCode: "HEALTH_ADMIN", dept: "الإدارة", deptCode: "ADMIN", role: "HospitalDirector", scfhs: "SC-2008-0215", scfhsExpiry: "2027-01-01", phone: "0555556666", email: "khalid@kfmc.sa", category: "Physicians", status: "Active" },
  { id: 6, username: "dr.hassan", name: "د. حسن عبدالرحمن الغامدي", nameEn: "Dr. Hassan Al-Ghamdi", idNum: "1033221100", specialty: "طب الأطفال", specialtyCode: "PEDIATRICS", dept: "الأطفال", deptCode: "PEDIATRICS", role: "Doctor", scfhs: "SC-2020-5567", scfhsExpiry: "2027-08-15", phone: "0557778888", email: "hassan@kfmc.sa", category: "Physicians", status: "Active" },
  { id: 7, username: "dr.mona", name: "د. منى سعيد الحارثي", nameEn: "Dr. Mona Al-Harthi", idNum: "1099887766", specialty: "طب الطوارئ", specialtyCode: "ER_MED", dept: "الطوارئ", deptCode: "ER", role: "Doctor", scfhs: "SC-2021-6678", scfhsExpiry: "2028-02-28", phone: "0558889999", email: "mona@kfmc.sa", category: "Physicians", status: "Active" },
];

const initDepartments = () => [
  { id: 1, code: "ADMIN", nameAr: "مكتب مدير مجمع الملك فيصل", nameEn: "Director Office", type: "Admin", isActive: true },
  { id: 2, code: "MED_ADMIN", nameAr: "الإدارة الطبية", nameEn: "Medical Administration", type: "Admin", isActive: true },
  { id: 3, code: "ER", nameAr: "قسم الطوارئ", nameEn: "Emergency Department", type: "Clinical", isActive: true },
  { id: 4, code: "SURGERY", nameAr: "قسم الجراحة", nameEn: "Surgery Department", type: "Clinical", isActive: true },
  { id: 5, code: "INT_MED", nameAr: "اقسام الباطنة", nameEn: "Internal Medicine", type: "Clinical", isActive: true },
  { id: 6, code: "OB_GYN", nameAr: "النساء والولادة", nameEn: "OB/GYN", type: "Clinical", isActive: true },
  { id: 7, code: "PEDIATRICS", nameAr: "قسم الأطفال", nameEn: "Pediatrics", type: "Clinical", isActive: true },
  { id: 8, code: "ORTHO", nameAr: "العظام", nameEn: "Orthopedics", type: "Clinical", isActive: true },
  { id: 9, code: "ICU_ADULT", nameAr: "العناية المركزة كبار", nameEn: "Adult ICU", type: "Clinical", isActive: true },
  { id: 10, code: "ICU_PED", nameAr: "العناية المركزة أطفال", nameEn: "Pediatric ICU", type: "Clinical", isActive: true },
  { id: 11, code: "OPTICS", nameAr: "البصريات", nameEn: "Optics", type: "Clinical", isActive: true },
  { id: 12, code: "OPHTH", nameAr: "العيون", nameEn: "Ophthalmology", type: "Clinical", isActive: true },
  { id: 13, code: "CLINICS", nameAr: "قسم العيادات", nameEn: "Clinics", type: "Clinical", isActive: true },
  { id: 14, code: "MED_REPORTS", nameAr: "التقارير الطبية", nameEn: "Medical Reports", type: "Support", isActive: true },
  { id: 15, code: "MED_RECORDS", nameAr: "السجلات الطبية", nameEn: "Medical Records", type: "Support", isActive: true },
  { id: 16, code: "LAB", nameAr: "قسم المختبر", nameEn: "Laboratory", type: "Technical", isActive: true },
  { id: 17, code: "RADIOLOGY", nameAr: "أقسام الأشعة", nameEn: "Radiology", type: "Technical", isActive: true },
  { id: 18, code: "PHARMACY", nameAr: "قسم الصيدلية", nameEn: "Pharmacy", type: "Technical", isActive: true },
  { id: 19, code: "HR", nameAr: "الموارد البشرية", nameEn: "Human Resources", type: "Admin", isActive: true },
  { id: 20, code: "IT", nameAr: "تقنية المعلومات", nameEn: "IT / e-Health", type: "Admin", isActive: true },
];

const initSpecialties = () => [
  { id: 1, code: "OB_GYN", nameAr: "طب النساء والتوليد", nameEn: "Obstetrics & Gynecology", category: "Clinical", isActive: true },
  { id: 2, code: "GEN_SURGERY", nameAr: "الجراحة العامة", nameEn: "General Surgery", category: "Clinical", isActive: true },
  { id: 3, code: "INT_MED", nameAr: "الطب الباطني العام", nameEn: "General Internal Medicine", category: "Clinical", isActive: true },
  { id: 4, code: "ER_MED", nameAr: "طب الطوارئ", nameEn: "Emergency Medicine", category: "Clinical", isActive: true },
  { id: 5, code: "PEDIATRICS", nameAr: "طب الأطفال", nameEn: "Pediatrics", category: "Clinical", isActive: true },
  { id: 6, code: "ORTHOPEDICS", nameAr: "جراحة العظام", nameEn: "Orthopedic Surgery", category: "Clinical", isActive: true },
  { id: 7, code: "CARDIOLOGY", nameAr: "أمراض القلب", nameEn: "Cardiology", category: "Clinical", isActive: true },
  { id: 8, code: "NEUROLOGY", nameAr: "طب الأعصاب", nameEn: "Neurology", category: "Clinical", isActive: true },
  { id: 9, code: "DERMATOLOGY", nameAr: "الأمراض الجلدية", nameEn: "Dermatology", category: "Clinical", isActive: true },
  { id: 10, code: "OPHTHALMOLOGY", nameAr: "طب العيون", nameEn: "Ophthalmology", category: "Clinical", isActive: true },
  { id: 11, code: "ANESTHESIA", nameAr: "التخدير", nameEn: "Anesthesia", category: "Clinical", isActive: true },
  { id: 12, code: "ICU", nameAr: "طب العناية المركزة", nameEn: "Critical Care Medicine", category: "Clinical", isActive: true },
  { id: 13, code: "UROLOGY", nameAr: "طب المسالك البولية", nameEn: "Urology", category: "Clinical", isActive: true },
  { id: 14, code: "ENT", nameAr: "طب الأنف والأذن والحنجرة", nameEn: "Otorhinolaryngology", category: "Clinical", isActive: true },
  { id: 15, code: "PSYCHIATRY", nameAr: "الطب النفسي", nameEn: "Psychiatry", category: "Clinical", isActive: true },
  { id: 16, code: "RADIOLOGY", nameAr: "الأشعة التشخيصية", nameEn: "Diagnostic Radiology", category: "Diagnostic", isActive: true },
  { id: 17, code: "PATHOLOGY", nameAr: "علم الأمراض", nameEn: "Pathology", category: "Diagnostic", isActive: true },
  { id: 18, code: "MED_REPORTS", nameAr: "التقارير الطبية", nameEn: "Medical Reports", category: "Support", isActive: true },
  { id: 19, code: "HEALTH_ADMIN", nameAr: "إدارة صحية", nameEn: "Health Administration", category: "Admin", isActive: true },
  { id: 20, code: "FAMILY_MED", nameAr: "طب الأسرة", nameEn: "Family Medicine", category: "Primary", isActive: true },
];

const initNationalities = () => [
  { code: "SA", nameAr: "سعودي", nameEn: "Saudi" }, { code: "EG", nameAr: "مصري", nameEn: "Egyptian" }, { code: "SY", nameAr: "سوري", nameEn: "Syrian" }, { code: "JO", nameAr: "أردني", nameEn: "Jordanian" }, { code: "PK", nameAr: "باكستاني", nameEn: "Pakistani" }, { code: "IN", nameAr: "هندي", nameEn: "Indian" }, { code: "PH", nameAr: "فلبيني", nameEn: "Philippine" }, { code: "BD", nameAr: "بنغلاديشي", nameEn: "Bangladeshi" }, { code: "SD", nameAr: "سوداني", nameEn: "Sudanese" }, { code: "YE", nameAr: "يمني", nameEn: "Yemeni" },
];

const CATEGORIES = ["Physicians", "Nursing", "Dental", "Technicians", "Professionals", "Health Assistant", "Administrators", "OTHERS"];
const ROLES_MAP = { Doctor: "طبيب", DeptHead: "رئيس قسم", MedicalDirector: "مدير طبي", HospitalDirector: "مدير المجمع", Admin: "مدير نظام", ReportOfficer: "موظف تقارير", DataEntry: "مدخل بيانات" };

const STATUS_CONFIG = { Draft: { ar: "مسودة", color: "#6B7280", bg: "#F3F4F6", icon: "✏️" }, UnderReview: { ar: "بانتظار توقيع الطبيب", color: "#D97706", bg: "#FEF3C7", icon: "🔄" }, Signed: { ar: "موقّع — بانتظار الاعتماد", color: "#2563EB", bg: "#DBEAFE", icon: "✍️" }, Approved: { ar: "معتمد", color: "#7C3AED", bg: "#EDE9FE", icon: "✅" }, Final: { ar: "نهائي (مقفل)", color: "#059669", bg: "#D1FAE5", icon: "🔒" }, Issued: { ar: "صادر", color: "#047857", bg: "#A7F3D0", icon: "📤" }, Cancelled: { ar: "ملغى", color: "#DC2626", bg: "#FEE2E2", icon: "❌" } };

const initReports = () => [
  { id: "RPT-001", number: "GENERAL-2026-000001", template: "GENERAL", patientId: 1, status: "Issued", enteredByUser: "dr.emad", authoredByStaff: "dr.amal", signedByStaff: "dr.amal", signedAt: "2026-01-16T10:30:00", approvedByStaff: "depthead", approvedAt: "2026-01-17T09:00:00", issuedByStaff: "director", issuedAt: "2026-01-18T11:00:00", dept: "النساء والولادة", date: "2026-01-15", dateHijri: "١٤٤٧/٧/١٥", diagnosis: "حمل طبيعي - تمت عملية قيصرية ناجحة للولادة بتاريخ 2026/01/02م", treatment: "تمت الولادة القيصرية بنجاح والعلاجات اللازمة", admDate: "2026-01-02", disDate: "2026-01-05", recipient: "من يهمه الأمر", createdAt: "2026-01-15T08:00:00" },
  { id: "RPT-002", number: "TRAUMA-2026-000001", template: "TRAUMA", patientId: 2, status: "Signed", enteredByUser: "dr.emad", authoredByStaff: "dr.emad", signedByStaff: "dr.emad", signedAt: "2026-02-01T14:20:00", approvedByStaff: null, approvedAt: null, issuedByStaff: null, issuedAt: null, dept: "الطوارئ", date: "2026-02-01", dateHijri: "١٤٤٧/٨/١", diagnosis: "إصابة التوائية في المرفق الأيسر", treatment: "تثبيت وأشعة وعلاج طبيعي", cureTime: "١٥ يوم أو أقل", admDate: "2026-01-31", disDate: "2026-02-01", recipient: "مدير مركز شرطة الحوية", policeRef: "١٧٢٣٥٠٣٩٧١", createdAt: "2026-02-01T10:00:00" },
  { id: "RPT-003", number: "GENERAL-2026-000002", template: "GENERAL", patientId: 3, status: "UnderReview", enteredByUser: "dr.emad", authoredByStaff: "dr.amal", signedByStaff: null, signedAt: null, approvedByStaff: null, approvedAt: null, issuedByStaff: null, issuedAt: null, dept: "المخ والأعصاب", date: "2026-02-03", dateHijri: "١٤٤٧/٨/٣", diagnosis: "عدم تحكم بالبول من النوع العصبي - حصوات بولية", treatment: "متابعة عيادات المخ والأعصاب والمسالك البولية", admDate: "2025-07-13", recipient: "مدير الشؤون القانونية", createdAt: "2026-02-03T09:15:00" },
  { id: "RPT-004", number: "DETAILED-2026-000001", template: "DETAILED", patientId: 4, status: "Draft", enteredByUser: "dr.emad", authoredByStaff: "depthead", signedByStaff: null, signedAt: null, approvedByStaff: null, approvedAt: null, issuedByStaff: null, issuedAt: null, dept: "الجراحة", date: "2026-02-05", diagnosis: "", treatment: "", createdAt: "2026-02-05T11:30:00" },
  { id: "RPT-005", number: "TRAUMA-2026-000002", template: "TRAUMA", patientId: 5, status: "Approved", enteredByUser: "dr.emad", authoredByStaff: "dr.emad", signedByStaff: "dr.emad", signedAt: "2026-01-28T16:00:00", approvedByStaff: "meddir", approvedAt: "2026-01-29T10:15:00", issuedByStaff: null, issuedAt: null, dept: "الطوارئ", date: "2026-01-28", dateHijri: "١٤٤٧/٧/٢٨", diagnosis: "كسر في عظم الساعد الأيمن", treatment: "جبيرة وتثبيت ومتابعة", cureTime: "أكثر من ١٥ يوم", admDate: "2026-01-28", disDate: "2026-01-28", recipient: "مدير مركز شرطة الحوية", policeRef: "١٧٢٣٥٠٣٩٧١", createdAt: "2026-01-28T08:00:00" },
  { id: "RPT-006", number: "CONSENT-2026-000001", template: "CONSENT", patientId: 6, status: "Issued", enteredByUser: "dr.emad", authoredByStaff: "dr.amal", signedByStaff: "dr.amal", signedAt: "2026-01-20T09:15:00", approvedByStaff: "director", approvedAt: "2026-01-20T14:30:00", issuedByStaff: "director", issuedAt: "2026-01-21T08:00:00", dept: "النساء والولادة", date: "2026-01-20", dateHijri: "١٤٤٧/٧/٢٠", diagnosis: "طلب تقرير طبي", recipient: "الجهة المختصة", createdAt: "2026-01-20T07:45:00" },
  { id: "RPT-007", number: "GENERAL-2026-000003", template: "GENERAL", patientId: 1, status: "Draft", enteredByUser: "dr.emad", authoredByStaff: "depthead", signedByStaff: null, signedAt: null, approvedByStaff: null, approvedAt: null, issuedByStaff: null, issuedAt: null, dept: "الجراحة", date: "2026-02-07", diagnosis: "", treatment: "", createdAt: "2026-02-07T13:00:00" },
];

// ── GA-10: REPORT SIGNATURES TABLE ──
const initSignatures = () => [
  { id: "SIG-001", reportId: "RPT-001", staffUsername: "dr.amal", staffName: "د. أمل عبدالله باكر", role: "Doctor", level: 1, type: "SIGN", timestamp: "2026-01-16T10:30:00" },
  { id: "SIG-002", reportId: "RPT-001", staffUsername: "depthead", staffName: "د. سعد المحمدي", role: "DeptHead", level: 2, type: "APPROVE", timestamp: "2026-01-17T09:00:00" },
  { id: "SIG-003", reportId: "RPT-001", staffUsername: "director", staffName: "د. خالد بن وصل الله الثمالي", role: "HospitalDirector", level: 3, type: "ISSUE", timestamp: "2026-01-18T11:00:00" },
  { id: "SIG-004", reportId: "RPT-002", staffUsername: "dr.emad", staffName: "د. عماد عمار الأتيهبي", role: "ReportOfficer", level: 1, type: "SIGN", timestamp: "2026-02-01T14:20:00" },
  { id: "SIG-005", reportId: "RPT-005", staffUsername: "dr.emad", staffName: "د. عماد عمار الأتيهبي", role: "ReportOfficer", level: 1, type: "SIGN", timestamp: "2026-01-28T16:00:00" },
  { id: "SIG-006", reportId: "RPT-005", staffUsername: "meddir", staffName: "د. فهد العتيبي", role: "MedicalDirector", level: 2, type: "APPROVE", timestamp: "2026-01-29T10:15:00" },
  { id: "SIG-007", reportId: "RPT-006", staffUsername: "dr.amal", staffName: "د. أمل عبدالله باكر", role: "Doctor", level: 1, type: "SIGN", timestamp: "2026-01-20T09:15:00" },
  { id: "SIG-008", reportId: "RPT-006", staffUsername: "director", staffName: "د. خالد بن وصل الله الثمالي", role: "HospitalDirector", level: 2, type: "APPROVE", timestamp: "2026-01-20T14:30:00" },
];

// ── GA-11: AUDIT LOGS TABLE ──
const AUDIT_ACTIONS = { CREATE: { ar: "إنشاء", color: "#059669", icon: "📝" }, UPDATE: { ar: "تحديث", color: "#2563EB", icon: "✏️" }, SUBMIT: { ar: "إرسال للتوقيع", color: "#D97706", icon: "📤" }, SIGN: { ar: "توقيع", color: "#7C3AED", icon: "✍️" }, APPROVE: { ar: "اعتماد", color: "#059669", icon: "✅" }, REJECT: { ar: "رفض", color: "#DC2626", icon: "❌" }, FINALIZE: { ar: "إقفال نهائي", color: "#047857", icon: "🔒" }, ISSUE: { ar: "إصدار", color: "#047857", icon: "📤" }, LOGIN: { ar: "تسجيل دخول", color: "#6B7280", icon: "🔑" }, LOGOUT: { ar: "تسجيل خروج", color: "#6B7280", icon: "⏻" } };
const initAuditLogs = () => [
  { id: "AUD-001", userId: "dr.emad", userName: "د. عماد عمار الأتيهبي", action: "CREATE", tableName: "reports", recordId: "RPT-001", details: "إنشاء تقرير GENERAL-2026-000001 للمريض أحمد محمد العتيبي — الطبيب المعالج: د. أمل عبدالله باكر", createdAt: "2026-01-15T08:00:00", ip: "10.0.1.45" },
  { id: "AUD-002", userId: "dr.emad", userName: "د. عماد عمار الأتيهبي", action: "SUBMIT", tableName: "reports", recordId: "RPT-001", details: "إرسال GENERAL-2026-000001 للتوقيع", createdAt: "2026-01-15T08:05:00", ip: "10.0.1.45" },
  { id: "AUD-003", userId: "dr.amal", userName: "د. أمل عبدالله باكر", action: "SIGN", tableName: "reports", recordId: "RPT-001", details: "توقيع إلكتروني على GENERAL-2026-000001 — المسؤولية الطبية والقانونية", createdAt: "2026-01-16T10:30:00", ip: "10.0.1.22" },
  { id: "AUD-004", userId: "depthead", userName: "د. سعد المحمدي", action: "APPROVE", tableName: "reports", recordId: "RPT-001", details: "اعتماد GENERAL-2026-000001", createdAt: "2026-01-17T09:00:00", ip: "10.0.1.12" },
  { id: "AUD-005", userId: "director", userName: "د. خالد بن وصل الله الثمالي", action: "FINALIZE", tableName: "reports", recordId: "RPT-001", details: "إقفال نهائي GENERAL-2026-000001", createdAt: "2026-01-18T10:45:00", ip: "10.0.1.1" },
  { id: "AUD-006", userId: "director", userName: "د. خالد بن وصل الله الثمالي", action: "ISSUE", tableName: "reports", recordId: "RPT-001", details: "إصدار GENERAL-2026-000001", createdAt: "2026-01-18T11:00:00", ip: "10.0.1.1" },
  { id: "AUD-007", userId: "dr.emad", userName: "د. عماد عمار الأتيهبي", action: "CREATE", tableName: "reports", recordId: "RPT-003", details: "إنشاء تقرير GENERAL-2026-000002 للمريض نورة سلطم غازي الزهراني", createdAt: "2026-02-03T09:15:00", ip: "10.0.1.45" },
];

const C = { bg: "#F0F2F5", sidebar: "#0A1628", sidebarHover: "#162240", sidebarActive: "#1E3A5F", primary: "#1D4ED8", primaryBg: "#EFF6FF", success: "#059669", successBg: "#ECFDF5", warning: "#D97706", warningBg: "#FFFBEB", danger: "#DC2626", dangerBg: "#FEF2F2", text: "#1F2937", textLight: "#6B7280", textMuted: "#9CA3AF", white: "#FFF", border: "#E5E7EB", borderLight: "#F3F4F6", accent: "#7C3AED" };
const fonts = `@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Amiri:wght@400;700&display=swap');`;

// ═══════════ UI Components ═══════════
const Badge = ({ status }) => { const s = STATUS_CONFIG[status]; return s ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600, color: s.color, background: s.bg }}>{s.icon} {s.ar}</span> : null; };
const TagBadge = ({ label, color = "#2563EB", bg }) => <span style={{ padding: "3px 10px", borderRadius: 8, fontSize: 11, fontWeight: 600, color, background: bg || color + "15" }}>{label}</span>;
const Btn = ({ children, variant = "primary", size = "md", onClick, disabled, style: sx = {} }) => { const v = { primary: { background: C.primary, color: "#fff" }, success: { background: C.success, color: "#fff" }, danger: { background: C.danger, color: "#fff" }, warning: { background: C.warning, color: "#fff" }, ghost: { background: "transparent", color: C.primary, border: `1px solid ${C.border}` }, outline: { background: "transparent", color: C.primary, border: `2px solid ${C.primary}` } }; const sz = { sm: { padding: "6px 14px", fontSize: 12 }, md: { padding: "10px 20px", fontSize: 13 }, lg: { padding: "12px 28px", fontSize: 14 } }; return <button onClick={disabled ? undefined : onClick} style={{ border: "none", borderRadius: 10, cursor: disabled ? "not-allowed" : "pointer", fontFamily: "inherit", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6, transition: "all .2s", opacity: disabled ? .5 : 1, ...sz[size], ...v[variant], ...sx }}>{children}</button>; };
const Input = ({ label, value, onChange, type = "text", placeholder, required, multiline, options, disabled, style: sx }) => (<div style={{ marginBottom: 16, ...sx }}>{label && <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 6 }}>{label} {required && <span style={{ color: C.danger }}>*</span>}</label>}{options ? <select value={value} onChange={e => onChange(e.target.value)} disabled={disabled} style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", background: disabled ? "#F9FAFB" : C.white, outline: "none" }}><option value="">-- اختر --</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select> : multiline ? <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} rows={4} style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", resize: "vertical", outline: "none", boxSizing: "border-box" }} /> : <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", background: disabled ? "#F9FAFB" : C.white, outline: "none", boxSizing: "border-box" }} />}</div>);
const Modal = ({ open, onClose, title, children, width = 650 }) => { if (!open) return null; return (<div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }} onClick={onClose}><div style={{ background: C.white, borderRadius: 20, width: "92%", maxWidth: width, maxHeight: "90vh", overflow: "auto" }} onClick={e => e.stopPropagation()}><div style={{ padding: "20px 28px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, background: C.white, zIndex: 1, borderRadius: "20px 20px 0 0" }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h3><button onClick={onClose} style={{ border: "none", background: "#F3F4F6", width: 36, height: 36, borderRadius: 10, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button></div><div style={{ padding: "24px 28px" }}>{children}</div></div></div>); };
const StatCard = ({ icon, label, value, color, onClick }) => (<div onClick={onClick} style={{ background: C.white, borderRadius: 16, padding: "20px 24px", flex: 1, minWidth: 180, cursor: onClick ? "pointer" : "default", border: `1px solid ${C.border}`, transition: "all .2s", overflow: "hidden", position: "relative" }} onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 25px rgba(0,0,0,.08)"; }} onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = ""; }}><div style={{ position: "absolute", top: -20, left: -20, width: 80, height: 80, borderRadius: "50%", background: color + "10" }} /><div style={{ display: "flex", justifyContent: "space-between", position: "relative" }}><div><div style={{ fontSize: 13, color: C.textLight, marginBottom: 8 }}>{label}</div><div style={{ fontSize: 32, fontWeight: 800 }}>{value}</div></div><div style={{ width: 48, height: 48, borderRadius: 14, background: color + "15", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>{icon}</div></div></div>);
const Confirm = ({ open, onClose, onConfirm, title, msg }) => <Modal open={open} onClose={onClose} title={title} width={420}><p style={{ fontSize: 14, color: C.textLight, margin: "0 0 20px" }}>{msg}</p><div style={{ display: "flex", gap: 12 }}><Btn variant="danger" onClick={onConfirm}>تأكيد</Btn><Btn variant="ghost" onClick={onClose}>إلغاء</Btn></div></Modal>;
const Toast = ({ msg, type = "success", show }) => { if (!show) return null; return <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", padding: "12px 28px", borderRadius: 12, fontSize: 14, fontWeight: 600, color: "#fff", background: type === "success" ? C.success : C.danger, zIndex: 3000, boxShadow: "0 8px 30px rgba(0,0,0,.2)", display: "flex", alignItems: "center", gap: 8 }}>{type === "success" ? "✅" : "❌"} {msg}</div>; };

// ═══════════════════════════════════════════════════
// 👥 PATIENT MANAGEMENT PAGE
// ═══════════════════════════════════════════════════
const PatientMgmtPage = ({ patients, setPatients }) => {
  const [search, setSearch] = useState(""); const [modal, setModal] = useState(null); const [form, setForm] = useState({}); const [confirmDel, setConfirmDel] = useState(null); const [toast, setToast] = useState(null);
  const show = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };
  const filtered = patients.filter(p => p.isActive !== false && (!search || p.name.includes(search) || p.mrn.includes(search) || p.idNum.includes(search)));
  const openNew = () => { setForm({ mrn: String(200000 + patients.length), name: "", nameEn: "", idNum: "", gender: "ذكر", genderEn: "Male", age: "", nationality: "سعودي", phone: "", bloodType: "", address: "", isActive: true }); setModal("new"); };
  const openEdit = (p) => { setForm({ ...p }); setModal("edit"); };
  const save = () => { if (!form.name || !form.idNum || !form.mrn) return; if (modal === "new") { setPatients([...patients, { ...form, id: patients.length + 1, age: Number(form.age) || 0 }]); show("تمت إضافة المريض بنجاح"); } else { setPatients(patients.map(p => p.id === form.id ? { ...form, age: Number(form.age) || 0 } : p)); show("تم تحديث بيانات المريض"); } setModal(null); };
  const del = (id) => { setPatients(patients.map(p => p.id === id ? { ...p, isActive: false } : p)); setConfirmDel(null); show("تم حذف المريض"); };
  const F = (k, v) => setForm({ ...form, [k]: v });

  return (<div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><div><h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>👥 إدارة المرضى</h1><p style={{ color: C.textLight, margin: "4px 0 0", fontSize: 13 }}>{filtered.length} مريض مسجل</p></div><Btn onClick={openNew} size="lg">➕ إضافة مريض</Btn></div>
    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 بحث بالاسم أو رقم السجل أو الهوية..." style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", marginBottom: 20, outline: "none", boxSizing: "border-box" }} />
    <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ background: "#F9FAFB" }}>{["السجل", "الاسم", "الهوية", "الجنس", "العمر", "الجنسية", "الهاتف", "فصيلة الدم", "إجراءات"].map(h => <th key={h} style={{ padding: "12px 14px", textAlign: "right", fontWeight: 600, color: C.textLight, fontSize: 12 }}>{h}</th>)}</tr></thead>
        <tbody>{filtered.map(p => <tr key={p.id} style={{ borderBottom: `1px solid ${C.borderLight}` }}><td style={{ padding: "12px 14px", fontWeight: 700, color: C.primary, fontFamily: "monospace" }}>{p.mrn}</td><td style={{ padding: "12px 14px", fontWeight: 600 }}><div>{p.name}</div><div style={{ fontSize: 11, color: C.textMuted }}>{p.nameEn}</div></td><td style={{ padding: "12px 14px", fontFamily: "monospace", color: C.textLight }}>{p.idNum}</td><td style={{ padding: "12px 14px" }}>{p.gender}</td><td style={{ padding: "12px 14px" }}>{p.age}</td><td style={{ padding: "12px 14px" }}>{p.nationality}</td><td style={{ padding: "12px 14px", fontFamily: "monospace", fontSize: 12 }}>{p.phone}</td><td style={{ padding: "12px 14px" }}><TagBadge label={p.bloodType || "—"} color="#DC2626" /></td><td style={{ padding: "12px 10px" }}><div style={{ display: "flex", gap: 4 }}><Btn variant="ghost" size="sm" onClick={() => openEdit(p)}>✏️</Btn><Btn variant="ghost" size="sm" onClick={() => setConfirmDel(p.id)} style={{ color: C.danger }}>🗑️</Btn></div></td></tr>)}</tbody>
      </table>
    </div>
    <Modal open={!!modal} onClose={() => setModal(null)} title={modal === "new" ? "➕ إضافة مريض جديد" : "✏️ تعديل بيانات المريض"} width={700}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>
        <Input label="رقم السجل الطبي (MRN)" value={form.mrn || ""} onChange={v => F("mrn", v)} required />
        <Input label="رقم الهوية / الإقامة" value={form.idNum || ""} onChange={v => F("idNum", v)} required />
        <Input label="الاسم بالعربي" value={form.name || ""} onChange={v => F("name", v)} required />
        <Input label="الاسم بالإنجليزي" value={form.nameEn || ""} onChange={v => F("nameEn", v)} />
        <Input label="الجنس" value={form.gender || ""} onChange={v => F("gender", v)} options={[{ value: "ذكر", label: "ذكر" }, { value: "أنثى", label: "أنثى" }]} />
        <Input label="العمر" value={form.age || ""} onChange={v => F("age", v)} type="number" />
        <Input label="الجنسية" value={form.nationality || ""} onChange={v => F("nationality", v)} options={initNationalities().map(n => ({ value: n.nameAr, label: `${n.nameAr} - ${n.nameEn}` }))} />
        <Input label="فصيلة الدم" value={form.bloodType || ""} onChange={v => F("bloodType", v)} options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(b => ({ value: b, label: b }))} />
        <Input label="رقم الجوال" value={form.phone || ""} onChange={v => F("phone", v)} />
        <Input label="الحالة الاجتماعية" value={form.maritalStatus || ""} onChange={v => F("maritalStatus", v)} options={["أعزب", "متزوج", "مطلق", "أرمل", "عزباء", "متزوجة", "مطلقة", "أرملة"].map(s => ({ value: s, label: s }))} />
      </div>
      <Input label="العنوان" value={form.address || ""} onChange={v => F("address", v)} placeholder="المدينة - الحي" />
      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}><Btn variant="ghost" onClick={() => setModal(null)}>إلغاء</Btn><Btn variant="success" onClick={save} disabled={!form.name || !form.idNum}>💾 حفظ</Btn></div>
    </Modal>
    <Confirm open={!!confirmDel} onClose={() => setConfirmDel(null)} onConfirm={() => del(confirmDel)} title="🗑️ حذف مريض" msg="هل أنت متأكد من حذف هذا المريض؟ (حذف منطقي)" />
    <Toast {...(toast || {})} show={!!toast} />
  </div>);
};

// ═══════════════════════════════════════════════════
// 👨‍⚕️ DOCTOR MANAGEMENT PAGE
// ═══════════════════════════════════════════════════
const DoctorMgmtPage = ({ doctors, setDoctors, departments, specialties }) => {
  const [search, setSearch] = useState(""); const [modal, setModal] = useState(null); const [form, setForm] = useState({}); const [confirmDel, setConfirmDel] = useState(null); const [toast, setToast] = useState(null);
  const show = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };
  const filtered = doctors.filter(d => d.status === "Active" && (!search || d.name.includes(search) || d.nameEn.toLowerCase().includes(search.toLowerCase()) || d.scfhs?.includes(search)));
  const openNew = () => { setForm({ name: "", nameEn: "", idNum: "", specialty: "", specialtyCode: "", dept: "", deptCode: "", role: "Doctor", scfhs: "", scfhsExpiry: "", phone: "", email: "", category: "Physicians", status: "Active" }); setModal("new"); };
  const openEdit = (d) => { setForm({ ...d }); setModal("edit"); };
  const save = () => { if (!form.name || !form.specialty) return; if (modal === "new") { setDoctors([...doctors, { ...form, id: doctors.length + 1, username: "dr." + (form.nameEn || "new").split(" ").pop().toLowerCase() }]); show("تمت إضافة الطبيب بنجاح"); } else { setDoctors(doctors.map(d => d.id === form.id ? { ...form } : d)); show("تم تحديث بيانات الطبيب"); } setModal(null); };
  const del = (id) => { setDoctors(doctors.map(d => d.id === id ? { ...d, status: "Inactive" } : d)); setConfirmDel(null); show("تم حذف الطبيب"); };
  const F = (k, v) => setForm({ ...form, [k]: v });

  return (<div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><div><h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>👨‍⚕️ إدارة الأطباء</h1><p style={{ color: C.textLight, margin: "4px 0 0", fontSize: 13 }}>{filtered.length} طبيب</p></div><Btn onClick={openNew} size="lg">➕ إضافة طبيب</Btn></div>
    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 بحث بالاسم أو رقم التصنيف..." style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", marginBottom: 20, outline: "none", boxSizing: "border-box" }} />
    <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ background: "#F9FAFB" }}>{["الاسم", "التخصص", "القسم", "الدور", "SCFHS", "انتهاء التصنيف", "الهاتف", "إجراءات"].map(h => <th key={h} style={{ padding: "12px 14px", textAlign: "right", fontWeight: 600, color: C.textLight, fontSize: 12 }}>{h}</th>)}</tr></thead>
        <tbody>{filtered.map(d => <tr key={d.id} style={{ borderBottom: `1px solid ${C.borderLight}` }}><td style={{ padding: "12px 14px" }}><div style={{ fontWeight: 700 }}>{d.name}</div><div style={{ fontSize: 11, color: C.textMuted }}>{d.nameEn}</div></td><td style={{ padding: "12px 14px" }}><TagBadge label={d.specialty} color={C.accent} /></td><td style={{ padding: "12px 14px" }}>{d.dept}</td><td style={{ padding: "12px 14px" }}><TagBadge label={ROLES_MAP[d.role] || d.role} color={C.primary} /></td><td style={{ padding: "12px 14px", fontFamily: "monospace", fontSize: 12 }}>{d.scfhs}</td><td style={{ padding: "12px 14px", fontSize: 12 }}>{d.scfhsExpiry || "—"}</td><td style={{ padding: "12px 14px", fontFamily: "monospace", fontSize: 12 }}>{d.phone}</td><td style={{ padding: "12px 10px" }}><div style={{ display: "flex", gap: 4 }}><Btn variant="ghost" size="sm" onClick={() => openEdit(d)}>✏️</Btn><Btn variant="ghost" size="sm" onClick={() => setConfirmDel(d.id)} style={{ color: C.danger }}>🗑️</Btn></div></td></tr>)}</tbody>
      </table>
    </div>
    <Modal open={!!modal} onClose={() => setModal(null)} title={modal === "new" ? "➕ إضافة طبيب جديد" : "✏️ تعديل بيانات الطبيب"} width={750}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>
        <Input label="الاسم بالعربي" value={form.name || ""} onChange={v => F("name", v)} required />
        <Input label="الاسم بالإنجليزي" value={form.nameEn || ""} onChange={v => F("nameEn", v)} />
        <Input label="رقم الهوية" value={form.idNum || ""} onChange={v => F("idNum", v)} required />
        <Input label="التخصص" value={form.specialty || ""} onChange={v => { F("specialty", v); const sp = specialties.find(s => s.nameAr === v); if (sp) setForm(prev => ({ ...prev, specialty: v, specialtyCode: sp.code })); }} options={specialties.filter(s => s.isActive).map(s => ({ value: s.nameAr, label: `${s.nameAr} - ${s.nameEn}` }))} required />
        <Input label="القسم" value={form.dept || ""} onChange={v => { F("dept", v); const dp = departments.find(d => d.nameAr === v); if (dp) setForm(prev => ({ ...prev, dept: v, deptCode: dp.code })); }} options={departments.filter(d => d.isActive).map(d => ({ value: d.nameAr, label: `${d.nameAr} - ${d.nameEn}` }))} />
        <Input label="الدور الوظيفي" value={form.role || ""} onChange={v => F("role", v)} options={Object.entries(ROLES_MAP).map(([k, v]) => ({ value: k, label: v }))} />
        <Input label="الفئة" value={form.category || ""} onChange={v => F("category", v)} options={CATEGORIES.map(c => ({ value: c, label: c }))} />
        <Input label="رقم التصنيف SCFHS" value={form.scfhs || ""} onChange={v => F("scfhs", v)} placeholder="SC-2024-XXXX" />
        <Input label="تاريخ انتهاء التصنيف" value={form.scfhsExpiry || ""} onChange={v => F("scfhsExpiry", v)} type="date" />
        <Input label="رقم الجوال" value={form.phone || ""} onChange={v => F("phone", v)} />
        <Input label="البريد الإلكتروني" value={form.email || ""} onChange={v => F("email", v)} type="email" />
      </div>
      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 8 }}><Btn variant="ghost" onClick={() => setModal(null)}>إلغاء</Btn><Btn variant="success" onClick={save} disabled={!form.name || !form.specialty}>💾 حفظ</Btn></div>
    </Modal>
    <Confirm open={!!confirmDel} onClose={() => setConfirmDel(null)} onConfirm={() => del(confirmDel)} title="🗑️ حذف طبيب" msg="هل أنت متأكد؟ (إلغاء تفعيل)" />
    <Toast {...(toast || {})} show={!!toast} />
  </div>);
};

// ═══════════════════════════════════════════════════
// 🏥 DEPARTMENTS & LOOKUPS PAGE
// ═══════════════════════════════════════════════════
const DeptLookupsPage = ({ departments, setDepartments, specialties, setSpecialties }) => {
  const [tab, setTab] = useState("depts"); const [search, setSearch] = useState(""); const [modal, setModal] = useState(null); const [form, setForm] = useState({}); const [toast, setToast] = useState(null);
  const show = (msg) => { setToast({ msg, type: "success" }); setTimeout(() => setToast(null), 2500); };
  const deptTypes = { Clinical: { ar: "سريري", color: "#059669" }, Technical: { ar: "فني", color: "#7C3AED" }, Support: { ar: "مساند", color: "#D97706" }, Admin: { ar: "إداري", color: "#2563EB" } };
  const specCats = { Clinical: { ar: "سريري", color: "#059669" }, Diagnostic: { ar: "تشخيصي", color: "#7C3AED" }, Support: { ar: "مساند", color: "#D97706" }, Admin: { ar: "إداري", color: "#2563EB" }, Primary: { ar: "أولي", color: "#0891B2" } };

  const openNewDept = () => { setForm({ code: "", nameAr: "", nameEn: "", type: "Clinical", isActive: true }); setModal("newDept"); };
  const openEditDept = (d) => { setForm({ ...d }); setModal("editDept"); };
  const saveDept = () => { if (!form.nameAr || !form.code) return; if (modal === "newDept") { setDepartments([...departments, { ...form, id: departments.length + 1 }]); show("تمت إضافة القسم"); } else { setDepartments(departments.map(d => d.id === form.id ? { ...form } : d)); show("تم تحديث القسم"); } setModal(null); };
  const toggleDept = (id) => { setDepartments(departments.map(d => d.id === id ? { ...d, isActive: !d.isActive } : d)); };

  const openNewSpec = () => { setForm({ code: "", nameAr: "", nameEn: "", category: "Clinical", isActive: true }); setModal("newSpec"); };
  const openEditSpec = (s) => { setForm({ ...s }); setModal("editSpec"); };
  const saveSpec = () => { if (!form.nameAr || !form.code) return; if (modal === "newSpec") { setSpecialties([...specialties, { ...form, id: specialties.length + 1 }]); show("تمت إضافة التخصص"); } else { setSpecialties(specialties.map(s => s.id === form.id ? { ...form } : s)); show("تم تحديث التخصص"); } setModal(null); };
  const toggleSpec = (id) => { setSpecialties(specialties.map(s => s.id === id ? { ...s, isActive: !s.isActive } : s)); };

  const F = (k, v) => setForm({ ...form, [k]: v });
  const fDepts = departments.filter(d => !search || d.nameAr.includes(search) || d.nameEn.toLowerCase().includes(search.toLowerCase()) || d.code.includes(search.toUpperCase()));
  const fSpecs = specialties.filter(s => !search || s.nameAr.includes(search) || s.nameEn.toLowerCase().includes(search.toLowerCase()));

  return (<div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><div><h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>🏥 الأقسام والتخصصات</h1><p style={{ color: C.textLight, margin: "4px 0 0", fontSize: 13 }}>{departments.length} قسم • {specialties.length} تخصص</p></div>{tab === "depts" ? <Btn onClick={openNewDept} size="lg">➕ قسم جديد</Btn> : <Btn onClick={openNewSpec} size="lg">➕ تخصص جديد</Btn>}</div>
    {/* Tabs */}
    <div style={{ display: "flex", gap: 4, marginBottom: 20, background: "#F3F4F6", borderRadius: 12, padding: 4, width: "fit-content" }}>
      {[["depts", "🏥 الأقسام", departments.length], ["specs", "🔬 التخصصات", specialties.length]].map(([id, label, count]) => <button key={id} onClick={() => { setTab(id); setSearch(""); }} style={{ padding: "10px 24px", borderRadius: 10, border: "none", fontSize: 13, fontWeight: 600, fontFamily: "inherit", cursor: "pointer", background: tab === id ? C.white : "transparent", color: tab === id ? C.primary : C.textLight, boxShadow: tab === id ? "0 2px 8px rgba(0,0,0,.08)" : "none" }}>{label} ({count})</button>)}
    </div>
    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 بحث..." style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", marginBottom: 20, outline: "none", boxSizing: "border-box" }} />

    {tab === "depts" && <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ background: "#F9FAFB" }}>{["الكود", "الاسم بالعربي", "الاسم بالإنجليزي", "النوع", "الحالة", "إجراءات"].map(h => <th key={h} style={{ padding: "12px 14px", textAlign: "right", fontWeight: 600, color: C.textLight, fontSize: 12 }}>{h}</th>)}</tr></thead>
        <tbody>{fDepts.map(d => <tr key={d.id} style={{ borderBottom: `1px solid ${C.borderLight}`, opacity: d.isActive ? 1 : .5 }}><td style={{ padding: "12px 14px", fontFamily: "monospace", fontWeight: 700, color: C.primary, fontSize: 12 }}>{d.code}</td><td style={{ padding: "12px 14px", fontWeight: 600 }}>{d.nameAr}</td><td style={{ padding: "12px 14px", color: C.textLight }}>{d.nameEn}</td><td style={{ padding: "12px 14px" }}><TagBadge label={deptTypes[d.type]?.ar || d.type} color={deptTypes[d.type]?.color} /></td><td style={{ padding: "12px 14px" }}><span style={{ cursor: "pointer" }} onClick={() => toggleDept(d.id)}>{d.isActive ? <TagBadge label="مفعّل" color={C.success} /> : <TagBadge label="معطّل" color={C.danger} />}</span></td><td style={{ padding: "12px 10px" }}><Btn variant="ghost" size="sm" onClick={() => openEditDept(d)}>✏️</Btn></td></tr>)}</tbody>
      </table>
    </div>}

    {tab === "specs" && <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ background: "#F9FAFB" }}>{["الكود", "التخصص بالعربي", "التخصص بالإنجليزي", "الفئة", "الحالة", "إجراءات"].map(h => <th key={h} style={{ padding: "12px 14px", textAlign: "right", fontWeight: 600, color: C.textLight, fontSize: 12 }}>{h}</th>)}</tr></thead>
        <tbody>{fSpecs.map(s => <tr key={s.id} style={{ borderBottom: `1px solid ${C.borderLight}`, opacity: s.isActive ? 1 : .5 }}><td style={{ padding: "12px 14px", fontFamily: "monospace", fontWeight: 700, color: C.accent, fontSize: 12 }}>{s.code}</td><td style={{ padding: "12px 14px", fontWeight: 600 }}>{s.nameAr}</td><td style={{ padding: "12px 14px", color: C.textLight }}>{s.nameEn}</td><td style={{ padding: "12px 14px" }}><TagBadge label={specCats[s.category]?.ar || s.category} color={specCats[s.category]?.color} /></td><td style={{ padding: "12px 14px" }}><span style={{ cursor: "pointer" }} onClick={() => toggleSpec(s.id)}>{s.isActive ? <TagBadge label="مفعّل" color={C.success} /> : <TagBadge label="معطّل" color={C.danger} />}</span></td><td style={{ padding: "12px 10px" }}><Btn variant="ghost" size="sm" onClick={() => openEditSpec(s)}>✏️</Btn></td></tr>)}</tbody>
      </table>
    </div>}

    {/* Dept Modal */}
    <Modal open={modal === "newDept" || modal === "editDept"} onClose={() => setModal(null)} title={modal === "newDept" ? "➕ قسم جديد" : "✏️ تعديل القسم"} width={550}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>
        <Input label="كود القسم" value={form.code || ""} onChange={v => F("code", v)} required placeholder="مثال: SURGERY" />
        <Input label="نوع القسم" value={form.type || ""} onChange={v => F("type", v)} options={Object.entries(deptTypes).map(([k, v]) => ({ value: k, label: v.ar }))} />
        <Input label="الاسم بالعربي" value={form.nameAr || ""} onChange={v => F("nameAr", v)} required />
        <Input label="الاسم بالإنجليزي" value={form.nameEn || ""} onChange={v => F("nameEn", v)} />
      </div>
      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}><Btn variant="ghost" onClick={() => setModal(null)}>إلغاء</Btn><Btn variant="success" onClick={saveDept} disabled={!form.nameAr || !form.code}>💾 حفظ</Btn></div>
    </Modal>
    {/* Spec Modal */}
    <Modal open={modal === "newSpec" || modal === "editSpec"} onClose={() => setModal(null)} title={modal === "newSpec" ? "➕ تخصص جديد" : "✏️ تعديل التخصص"} width={550}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>
        <Input label="كود التخصص" value={form.code || ""} onChange={v => F("code", v)} required placeholder="مثال: CARDIOLOGY" />
        <Input label="الفئة" value={form.category || ""} onChange={v => F("category", v)} options={Object.entries(specCats).map(([k, v]) => ({ value: k, label: v.ar }))} />
        <Input label="الاسم بالعربي" value={form.nameAr || ""} onChange={v => F("nameAr", v)} required />
        <Input label="الاسم بالإنجليزي" value={form.nameEn || ""} onChange={v => F("nameEn", v)} />
      </div>
      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}><Btn variant="ghost" onClick={() => setModal(null)}>إلغاء</Btn><Btn variant="success" onClick={saveSpec} disabled={!form.nameAr || !form.code}>💾 حفظ</Btn></div>
    </Modal>
    <Toast {...(toast || {})} show={!!toast} />
  </div>);
};

// ═══════════════════════════════════════════════════
// 📄 REPORT PREVIEW & PDF EXPORT
// ═══════════════════════════════════════════════════
const ReportPreview = ({ report, open, onClose, patients, users, cfg }) => {
  const printRef = useRef(null);
  if (!open || !report) return null;
  const patient = patients.find(p => p.id === report.patientId);
  const tmpl = TEMPLATES.find(t => t.code === report.template);
  const author = users[report.authoredByStaff];
  const enterer = users[report.enteredByUser];
  const isTrauma = report.template === "TRAUMA";

  // All styles as objects for inline use
  const S = {
    page: { padding: "28px 32px", fontFamily: "'IBM Plex Sans Arabic',sans-serif", fontSize: 11.5, lineHeight: 1.6, color: "#000", direction: "rtl", position: "relative", background: "#fff" },
    // Header
    hdrWrap: { display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "3px double #000", paddingBottom: 10, marginBottom: 8 },
    hdrR: { textAlign: "right", fontSize: 11, lineHeight: 1.5, flex: 1 },
    hdrC: { textAlign: "center", flex: "0 0 auto", padding: "0 16px" },
    hdrL: { textAlign: "left", fontSize: 10.5, lineHeight: 1.5, flex: 1 },
    hdrBold: { fontWeight: 700, fontSize: 12 },
    hdrBoldEn: { fontWeight: 700, fontSize: 11.5 },
    emblem: { maxHeight: 70, maxWidth: 120, objectFit: "contain", marginBottom: 4 },
    emblemFallback: { fontSize: 36, marginBottom: 2, color: "#999" },
    mohTitle: { fontSize: 12, fontWeight: 700 },
    mohSub: { fontSize: 10 },
    // Title
    titleWrap: { textAlign: "center", margin: "8px 0" },
    titleBox: { fontSize: 15, fontWeight: 700, color: "#000", display: "inline-block", padding: "4px 28px", border: "2px solid #000" },
    // Table
    tbl: { width: "100%", borderCollapse: "collapse", marginBottom: 8, border: "2px solid #000" },
    thSec: { background: "#000", color: "#fff", fontWeight: 700, fontSize: 12, textAlign: "center", padding: "5px 8px", border: "1px solid #000" },
    thSec2: { background: "#444", color: "#fff", fontWeight: 700, fontSize: 11, textAlign: "center", padding: "5px 8px", border: "1px solid #000" },
    lbl: { background: "#eee", fontWeight: 700, color: "#000", textAlign: "right", padding: "5px 8px", border: "1px solid #000", fontSize: 11, whiteSpace: "nowrap", verticalAlign: "middle" },
    lblS: { background: "#eee", fontWeight: 700, color: "#000", textAlign: "right", padding: "5px 8px", border: "1px solid #000", fontSize: 10, whiteSpace: "nowrap", verticalAlign: "middle" },
    val: { textAlign: "right", fontWeight: 600, padding: "5px 8px", border: "1px solid #000", fontSize: 11.5, verticalAlign: "middle" },
    lblEn: { fontSize: 9, color: "#666", fontWeight: 400, display: "block" },
    // Content box
    cboxTitle: { fontWeight: 700, fontSize: 12, color: "#000", marginBottom: 4, borderBottom: "1px solid #000", paddingBottom: 2 },
    cbox: { border: "2px solid #000", padding: "10px 12px", minHeight: 45, fontSize: 12, lineHeight: 2, marginBottom: 8 },
    // Signature table
    sigLbl: { fontSize: 10, color: "#555", marginBottom: 2 },
    sigName: { fontWeight: 700, fontSize: 12, color: "#000" },
    sigSpec: { fontSize: 10, color: "#555" },
    sigOk: { color: "#000", fontSize: 10, fontStyle: "italic", marginTop: 4 },
    // Director
    dirSec: { border: "2px solid #000", marginTop: 8, padding: "12px 16px" },
    dirRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
    stamp: { width: 72, height: 72, border: "3px double #000", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#000", fontSize: 8.5, fontWeight: 700, textAlign: "center", lineHeight: 1.3, padding: 5 },
    stampImg: { width: 80, height: 80, objectFit: "contain" },
    dirTitle: { fontSize: 11, color: "#333" },
    dirName: { fontSize: 14, fontWeight: 700, color: "#000", marginTop: 3 },
    // Police
    policeSec: { border: "2px solid #000", padding: "12px 16px", marginTop: 8, background: "#f9f9f9" },
    policeG: { fontWeight: 700, color: "#000", fontSize: 12 },
    // Footer
    footer: { marginTop: 12, textAlign: "center", fontSize: 8.5, color: "#666", borderTop: "1px solid #999", paddingTop: 5 },
    footerVrf: { fontWeight: 700, fontSize: 9, color: "#333", marginTop: 3 },
    // Watermark
    wm: { position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%) rotate(-35deg)", fontSize: 80, color: "rgba(0,0,0,.04)", fontWeight: 800, pointerEvents: "none", zIndex: 0, whiteSpace: "nowrap" },
    // Type badge
    typeBadge: { padding: "3px 18px", border: "2px solid #000", fontWeight: 700, color: "#000", display: "inline-block" },
  };

  const PRINT_CSS = `@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap');@page{size:A4;margin:10mm 12mm 12mm 12mm}*{box-sizing:border-box}body{font-family:'IBM Plex Sans Arabic',sans-serif;direction:rtl;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}table{border-collapse:collapse}`;

  const handleExport = () => {
    const el = printRef.current;
    if (!el) return;
    const w = window.open("", "_blank");
    w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${report.number}</title><style>${PRINT_CSS}</style></head><body>${el.innerHTML}<script>window.onload=function(){window.print()}<\/script></body></html>`);
    w.document.close();
  };

  const LblCell = ({ ar, en, style: sx }) => (
    <td style={{ ...S.lbl, ...sx }}>{ar}<span style={S.lblEn}>{en}</span></td>
  );
  const LblCellS = ({ ar, en, style: sx }) => (
    <td style={{ ...S.lblS, ...sx }}>{ar}<span style={S.lblEn}>{en}</span></td>
  );
  const ValCell = ({ children, colSpan, style: sx }) => (
    <td style={{ ...S.val, ...sx }} colSpan={colSpan}>{children}</td>
  );
  const SecHeader = ({ text, colSpan = 6 }) => (
    <tr><td colSpan={colSpan} style={S.thSec}>{text}</td></tr>
  );
  const SecHeader2 = ({ text, colSpan = 4 }) => (
    <tr><td colSpan={colSpan} style={S.thSec2}>{text}</td></tr>
  );

  const renderGeneral = () => (
    <div>
      {/* Patient Info Table */}
      <table style={S.tbl}>
        <tbody>
          <SecHeader text="بيانات المريض  —  Patient Information" />
          <tr>
            <LblCell ar="الاسم" en="Name" style={{ width: "15%" }} />
            <ValCell colSpan={3}>{patient?.name}</ValCell>
            <LblCell ar="رقم السجل الطبي" en="File Medical No." style={{ width: "15%" }} />
            <ValCell>{patient?.mrn}</ValCell>
          </tr>
          <tr>
            <LblCell ar="الجنسية" en="Nationality" />
            <ValCell>{patient?.nationality}</ValCell>
            <LblCell ar="العمر" en="Age" />
            <ValCell>{patient?.age} سنة</ValCell>
            <LblCell ar="الجنس" en="Gender" />
            <ValCell>{patient?.gender} / {patient?.genderEn}</ValCell>
          </tr>
          <tr>
            <LblCell ar="رقم الهوية / الإقامة" en="ID / Iqama No." />
            <ValCell colSpan={5}>{patient?.idNum}</ValCell>
          </tr>
        </tbody>
      </table>

      {/* Dates Table */}
      <table style={S.tbl}>
        <tbody>
          <tr>
            <LblCell ar="تاريخ الدخول" en="Admission Date" style={{ width: "15%" }} />
            <ValCell>{report.admDate || "—"}</ValCell>
            <LblCell ar="تاريخ الخروج" en="Discharge Date" style={{ width: "15%" }} />
            <ValCell>{report.disDate || "—"}</ValCell>
            <LblCell ar="تاريخ الكشف" en="Exam Date" style={{ width: "15%" }} />
            <ValCell>{report.date}</ValCell>
          </tr>
        </tbody>
      </table>

      {/* Diagnosis */}
      <div style={S.cboxTitle}>التشخيص / Diagnosis</div>
      <div style={S.cbox}>{report.diagnosis || "—"}</div>

      {/* Treatment */}
      <div style={S.cboxTitle}>العلاج المقدم / Treatment Given</div>
      <div style={S.cbox}>{report.treatment || "—"}</div>

      {/* Recipient */}
      {report.recipient && <>
        <div style={S.cboxTitle}>الجهة المرسل إليها / Recipient</div>
        <div style={S.cbox}>{report.recipient}</div>
      </>}

      {/* Signatures Table - GOVERNANCE COMPLIANT */}
      <table style={{ ...S.tbl, marginTop: 10 }}>
        <tbody>
          <SecHeader text="التوقيعات والمسؤولية / Signatures & Accountability" colSpan={4} />
          <tr>
            <td style={{ ...S.lbl, width: "12%", textAlign: "center" }}></td>
            <td style={{ ...S.lbl, width: "38%", textAlign: "center", fontSize: 12 }}>١. الطبيب المعالج (المسؤول الطبي)<span style={S.lblEn}>Treating Physician (Medical Authority)</span></td>
            <td style={{ ...S.lbl, width: "12%", textAlign: "center" }}></td>
            <td style={{ ...S.lbl, width: "38%", textAlign: "center", fontSize: 12 }}>٢. أدخل بواسطة<span style={S.lblEn}>Entered By</span></td>
          </tr>
          <tr>
            <td style={{ ...S.lbl, textAlign: "center" }}>الاسم</td>
            <td style={{ ...S.val, textAlign: "center" }}><span style={S.sigName}>{author?.name}</span></td>
            <td style={{ ...S.lbl, textAlign: "center" }}>الاسم</td>
            <td style={{ ...S.val, textAlign: "center" }}><span style={S.sigName}>{enterer?.name}</span></td>
          </tr>
          <tr>
            <td style={{ ...S.lbl, textAlign: "center" }}>التخصص</td>
            <td style={{ ...S.val, textAlign: "center" }}><span style={S.sigSpec}>{author?.specialty} — {report.dept}</span></td>
            <td style={{ ...S.lbl, textAlign: "center" }}>الدور</td>
            <td style={{ ...S.val, textAlign: "center" }}><span style={S.sigSpec}>{enterer?.roleAr} — {enterer?.dept}</span></td>
          </tr>
          <tr>
            <td style={{ ...S.lbl, textAlign: "center" }}>التوقيع الإلكتروني</td>
            <td style={{ ...S.val, textAlign: "center", height: 40 }}>
              {report.signedAt && <div><span style={S.sigOk}>✓ تم التوقيع إلكترونياً</span><div style={{ fontSize: 8, color: "#666", marginTop: 2 }}>{new Date(report.signedAt).toLocaleString("ar-SA")}</div></div>}
            </td>
            <td style={{ ...S.lbl, textAlign: "center" }}>تاريخ الإدخال</td>
            <td style={{ ...S.val, textAlign: "center", height: 40 }}>
              <span style={{ fontSize: 9, color: "#555" }}>{report.date}</span>
            </td>
          </tr>
        </tbody>
      </table>

      {/* QR Code placeholder */}
      <div style={{ display: "flex", justifyContent: "flex-start", alignItems: "center", gap: 10, marginTop: 4, marginBottom: 4 }}>
        <div style={{ width: 50, height: 50, border: "1px solid #999", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, color: "#999", textAlign: "center", lineHeight: 1.3 }}>QR<br/>Code</div>
        <div style={{ fontSize: 8, color: "#777", lineHeight: 1.6 }}>
          <div>رقم التحقق: {report.number}-{report.id}VRF</div>
          <div>يمكن التحقق من صحة التقرير عبر مسح رمز QR</div>
        </div>
      </div>
    </div>
  );

  const renderTrauma = () => (
    <div>
      {/* Trauma Type */}
      <div style={{ textAlign: "center", margin: "6px 0 8px", fontSize: 12 }}>
        <span style={{ fontWeight: 700 }}>نوع التقرير: </span>
        <span style={S.typeBadge}>{["Final","Issued"].includes(report.status) ? "نهائي Final" : "مبدئي Primary"}</span>
      </div>

      {/* Patient Info */}
      <table style={S.tbl}>
        <tbody>
          <SecHeader text="بيانات المريض  —  Patient Information" />
          <tr>
            <LblCell ar="الاسم" en="Name" style={{ width: "18%" }} />
            <ValCell colSpan={3}>{patient?.name}</ValCell>
            <LblCell ar="الجنس" en="Sex" style={{ width: "12%" }} />
            <ValCell>{patient?.gender}</ValCell>
          </tr>
          <tr>
            <LblCell ar="العمر" en="Age" />
            <ValCell>{patient?.age} سنة</ValCell>
            <LblCell ar="الجنسية" en="Nationality" />
            <ValCell>{patient?.nationality}</ValCell>
            <LblCell ar="رقم الملف" en="File Medical No." />
            <ValCell>{patient?.mrn}</ValCell>
          </tr>
          <tr>
            <LblCell ar="السجل المدني / الإقامة" en="ID/Iqama/Passport" />
            <ValCell colSpan={3}>{patient?.idNum}</ValCell>
            <LblCell ar="اليوم / التاريخ" en="Day/Date" />
            <ValCell>{report.date}</ValCell>
          </tr>
        </tbody>
      </table>

      {/* Injury Details */}
      <table style={S.tbl}>
        <tbody>
          <SecHeader text="تفاصيل الإصابة  —  Injury Details" colSpan={2} />
          <tr>
            <LblCell ar="الجروح القطعية عددها" en="Number of cut wounds" style={{ width: "35%" }} />
            <ValCell style={{ minHeight: 28 }}></ValCell>
          </tr>
          <tr>
            <LblCell ar="مكان وطول وعمق كل جرح" en="Location, length & depth" />
            <ValCell>{report.diagnosis}</ValCell>
          </tr>
          <tr>
            <LblCell ar="الأداة المتوقع تسببها بالقطع" en="Cause" />
            <ValCell></ValCell>
          </tr>
          <tr>
            <LblCell ar="الجروح الرضية (السحجات والكدمات) عددها" en="Traumatic wounds (ecchymosed & bruises) Number" style={{ whiteSpace: "normal" }} />
            <ValCell></ValCell>
          </tr>
          <tr>
            <LblCell ar="مكان ووصف كل جرح" en="Location & description" />
            <ValCell></ValCell>
          </tr>
          <tr>
            <LblCell ar="الكسور عددها" en="No. of Fractures" />
            <ValCell></ValCell>
          </tr>
          <tr>
            <LblCell ar="مكان ووصف كل كسر والعلاج" en="Location, description & treatment" />
            <ValCell></ValCell>
          </tr>
          <tr>
            <LblCell ar="إصابات أخرى / بياناتها ووصفها" en="Other Trauma Description & Cause" style={{ whiteSpace: "normal" }} />
            <ValCell></ValCell>
          </tr>
        </tbody>
      </table>

      {/* Cure Time */}
      <table style={S.tbl}>
        <tbody>
          <tr>
            <LblCell ar="مدة الشفاء" en="Cure time" style={{ width: "30%" }} />
            <td style={{ ...S.val, textAlign: "center" }}>
              {report.cureTime === "١٥ يوم أو أقل" ? "◉" : "○"} خمسة عشر يوماً فأقل
              <span style={{ display: "block", fontSize: 10 }}>15 Days or less</span>
            </td>
            <td style={{ ...S.val, textAlign: "center" }}>
              {report.cureTime === "أكثر من ١٥ يوم" ? "◉" : "○"} أكثر من خمسة عشر يوماً
              <span style={{ display: "block", fontSize: 10 }}>More than 15 days</span>
            </td>
          </tr>
          <tr>
            <LblCell ar="المدة التقريبية للشفاء" en="Expected cure time" />
            <ValCell colSpan={2} style={{ textAlign: "center" }}>________ يوماً / Days</ValCell>
          </tr>
          <tr>
            <LblCell ar="بيان المنافع البدنية المتعطلة" en="Disabled body function" />
            <ValCell colSpan={2}></ValCell>
          </tr>
          <tr>
            <LblCell ar="الحالة الصحية العامة" en="General Health condition" />
            <ValCell colSpan={2}></ValCell>
          </tr>
          <tr>
            <LblCell ar="وضع المريض" en="Patient" />
            <ValCell colSpan={2}></ValCell>
          </tr>
        </tbody>
      </table>

      {/* Admission / Discharge Doctors */}
      <table style={S.tbl}>
        <tbody>
          <tr>
            <td colSpan={2} style={{ ...S.thSec2, width: "50%" }}>دخول — Admission</td>
            <td colSpan={2} style={S.thSec2}>خروج — Discharge</td>
          </tr>
          <tr>
            <LblCellS ar="اسم الطبيب" en="Dr.Name" />
            <ValCell>{author?.name}</ValCell>
            <LblCellS ar="اسم الطبيب" en="Dr.Name" />
            <ValCell></ValCell>
          </tr>
          <tr>
            <LblCellS ar="توقيع الطبيب" en="Dr.signature" />
            <td style={{ ...S.val, height: 35 }}>
              {report.signedAt && <span style={S.sigOk}>✓ إلكتروني</span>}
            </td>
            <LblCellS ar="توقيع الطبيب" en="Dr.signature" />
            <td style={{ ...S.val, height: 35 }}></td>
          </tr>
          <tr>
            <LblCellS ar="التاريخ" en="Date" />
            <ValCell>{report.admDate || "—"}</ValCell>
            <LblCellS ar="التاريخ" en="Date" />
            <ValCell>{report.disDate || "—"}</ValCell>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.75)", zIndex: 2000, display: "flex", alignItems: "flex-start", justifyContent: "center", backdropFilter: "blur(6px)", overflow: "auto", padding: "20px 0" }} onClick={onClose}>
      <div style={{ width: "100%", maxWidth: 860, margin: "0 auto" }} onClick={e => e.stopPropagation()}>
        {/* Toolbar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, padding: "0 4px" }}>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={handleExport} style={{ padding: "10px 28px", borderRadius: 10, border: "none", background: "#DC2626", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 8 }}>📄 تصدير PDF / طباعة</button>
            <button onClick={onClose} style={{ padding: "10px 20px", borderRadius: 10, border: "1px solid rgba(255,255,255,.3)", background: "rgba(255,255,255,.15)", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>✕ إغلاق</button>
          </div>
          <Badge status={report.status} />
        </div>

        {/* === DOCUMENT === */}
        <div ref={printRef} style={{ background: "#fff", borderRadius: 4, boxShadow: "0 4px 40px rgba(0,0,0,.3)" }}>
          <div style={S.page}>
            {/* Watermark */}
            {report.status === "Issued" && <div style={S.wm}>صادر - ISSUED</div>}
            {report.status === "Draft" && <div style={S.wm}>مسودة - DRAFT</div>}
            {report.status === "Final" && <div style={S.wm}>نهائي - FINAL</div>}

            {/* ═══ HEADER ═══ */}
            <div style={S.hdrWrap}>
              <div style={S.hdrR}>
                <div style={S.hdrBold}>{cfg.countryNameAr}</div>
                <div>{cfg.systemNameAr}</div>
                {cfg.subSystemAr && <div>{cfg.subSystemAr}</div>}
                <div style={S.hdrBold}>{cfg.facilityNameAr}</div>
                <div>{cfg.departmentAr}</div>
              </div>
              <div style={S.hdrC}>
                {cfg.logoImage
                  ? <img src={cfg.logoImage} style={S.emblem} alt="Logo" />
                  : <div style={S.emblemFallback}>⚕️</div>
                }
                <div style={S.mohTitle}>{cfg.logoSubAr}</div>
                <div style={S.mohSub}>{cfg.logoSubEn}</div>
              </div>
              <div style={S.hdrL}>
                <div style={S.hdrBoldEn}>{cfg.countryNameEn}</div>
                <div>{cfg.systemNameEn}</div>
                {cfg.subSystemEn && <div>{cfg.subSystemEn}</div>}
                <div style={S.hdrBoldEn}>{cfg.facilityNameEn}</div>
                <div>{cfg.departmentEn}</div>
              </div>
            </div>

            {/* ═══ TITLE ═══ */}
            <div style={S.titleWrap}>
              <span style={S.titleBox}>
                {isTrauma ? "تقرير طبي إصابي / Traumatic Medical Report" : `${tmpl?.nameAr} / ${tmpl?.nameEn}`}
              </span>
            </div>

            {/* ═══ REF & DATE ═══ */}
            <table style={S.tbl}>
              <tbody>
                <tr>
                  <LblCell ar="الرقم" en="Ref No." style={{ width: "12%" }} />
                  <ValCell style={{ width: "40%" }}>{report.number}</ValCell>
                  <LblCell ar="التاريخ" en="Date" style={{ width: "12%" }} />
                  <ValCell>{report.dateHijri || "—"} هـ &nbsp;/&nbsp; {report.date} م</ValCell>
                </tr>
              </tbody>
            </table>

            {/* ═══ BODY ═══ */}
            {isTrauma ? renderTrauma() : renderGeneral()}

            {/* ═══ POLICE LETTER (Trauma) ═══ */}
            {isTrauma && report.recipient && (
              <div style={S.policeSec}>
                <div style={S.policeG}>المكرم / {report.recipient} &nbsp;&nbsp; المحترم</div>
                <div style={{ marginTop: 4 }}>السلام عليكم ورحمة الله وبركاته</div>
                <div style={{ marginTop: 4 }}>بناءً على خطابكم رقم <strong>{report.policeRef || "—"}</strong> &nbsp; وتاريخ {report.dateHijri || "—"} هـ</div>
                <div>تجدون بطيه التقرير الإصابي المطلب / الاحالي لتقرير رقم <strong>{report.number}</strong></div>
                <div style={{ marginTop: 8 }}>ولكم أطيب تحياتي......</div>
              </div>
            )}

            {/* ═══ DIRECTOR APPROVAL ═══ */}
            <div style={S.dirSec}>
              <div style={S.dirRow}>
                <div style={{ textAlign: "center", flex: 1 }}>
                  {cfg.stampImage
                    ? <img src={cfg.stampImage} style={S.stampImg} alt="Official Stamp" />
                    : <div style={S.stamp}>الختم<br/>الرسمي<br/>Official<br/>Stamp</div>
                  }
                </div>
                <div style={{ textAlign: "center", flex: 1.5 }}>
                  <div style={S.dirTitle}>{cfg.directorTitleLabel}</div>
                  <div style={S.dirTitle}>{cfg.directorTitle}</div>
                  <div style={S.dirName}>{cfg.directorName}</div>
                  {["Final","Issued"].includes(report.status) && (
                    <div style={{ ...S.sigOk, marginTop: 6 }}>✓ تم الاعتماد والتوقيع إلكترونياً</div>
                  )}
                </div>
              </div>
            </div>

            {/* ═══ FOOTER ═══ */}
            <div style={S.footer}>
              <div>هذا التقرير صادر إلكترونياً من نظام إدارة التقارير الطبية (MRMS) - {cfg.facilityNameAr}</div>
              <div>This report is electronically generated from MRMS - {cfg.facilityNameEn}</div>
              {cfg.confidentiality && <div style={{ marginTop: 3, fontSize: 8, color: "#999" }}>{cfg.confidentiality}</div>}
              <div style={S.footerVrf}>رقم التحقق / Verification: {report.number}-{report.id}VRF &nbsp;|&nbsp; Page 1 of 1</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════
// REMAINING PAGES (compact)
// ═══════════════════════════════════════
const DashboardPage = ({ reports, setPage, setSelectedReport, patients, doctors }) => {
  const s = { total: reports.length, drafts: reports.filter(r => r.status === "Draft").length, pending: reports.filter(r => ["UnderReview", "Signed", "Approved"].includes(r.status)).length, issued: reports.filter(r => r.status === "Issued").length };
  const pend = reports.filter(r => ["UnderReview", "Signed", "Approved"].includes(r.status));
  const recent = [...reports].sort((a, b) => b.id - a.id).slice(0, 5);
  return (<div>
    <div style={{ marginBottom: 28 }}><h1 style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>لوحة التحكم</h1><p style={{ color: C.textLight, margin: "6px 0 0", fontSize: 14 }}>مرحباً بك في نظام إدارة التقارير الطبية</p></div>
    <div style={{ display: "flex", gap: 16, marginBottom: 28, flexWrap: "wrap" }}><StatCard icon="📋" label="التقارير" value={s.total} color={C.primary} onClick={() => setPage("reports")} /><StatCard icon="⏳" label="بانتظار الاعتماد" value={s.pending} color={C.warning} onClick={() => setPage("approvals")} /><StatCard icon="📤" label="صادرة" value={s.issued} color={C.success} /><StatCard icon="👥" label="المرضى" value={patients.filter(p => p.isActive !== false).length} color="#7C3AED" onClick={() => setPage("manage-patients")} /><StatCard icon="👨‍⚕️" label="الأطباء" value={doctors.filter(d => d.status === "Active").length} color="#0891B2" onClick={() => setPage("manage-doctors")} /></div>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}><div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between" }}><h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>⏳ طلبات الاعتماد</h3><span style={{ fontSize: 12, color: C.primary, cursor: "pointer", fontWeight: 600 }} onClick={() => setPage("approvals")}>الكل ←</span></div><div style={{ padding: 12 }}>{pend.length === 0 ? <div style={{ padding: 24, textAlign: "center", color: C.textMuted }}>✨</div> : pend.map(r => { const p = patients.find(x => x.id === r.patientId); const t = TEMPLATES.find(x => x.code === r.template); return <div key={r.id} onClick={() => { setSelectedReport(r); setPage("view-report"); }} style={{ padding: 12, borderRadius: 12, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }} onMouseEnter={e => e.currentTarget.style.background = "#F9FAFB"} onMouseLeave={e => e.currentTarget.style.background = ""}><div style={{ display: "flex", alignItems: "center", gap: 10 }}><span>{t?.icon}</span><div><div style={{ fontSize: 13, fontWeight: 600 }}>{p?.name}</div><div style={{ fontSize: 11, color: C.textLight }}>{r.number}</div></div></div><Badge status={r.status} /></div>; })}</div></div>
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}><div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.border}` }}><h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>🕐 آخر التقارير</h3></div><div style={{ padding: 8 }}>{recent.map(r => { const p = patients.find(x => x.id === r.patientId); const t = TEMPLATES.find(x => x.code === r.template); return <div key={r.id} onClick={() => { setSelectedReport(r); setPage("view-report"); }} style={{ padding: "10px 12px", borderRadius: 10, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }} onMouseEnter={e => e.currentTarget.style.background = "#F9FAFB"} onMouseLeave={e => e.currentTarget.style.background = ""}><div><div style={{ fontSize: 13, fontWeight: 600 }}>{p?.name} - {t?.icon} {t?.nameAr}</div><div style={{ fontSize: 11, color: C.textMuted }}>{r.number} • {r.date}</div></div><Badge status={r.status} /></div>; })}</div></div>
    </div>
  </div>);
};

const ReportsPage = ({ reports, setPage, setSelectedReport, setPreviewReport, patients }) => {
  const [search, setSearch] = useState(""); const [fS, setFS] = useState(""); const [fT, setFT] = useState("");
  const fl = reports.filter(r => { const p = patients.find(x => x.id === r.patientId); return (!search || p?.name.includes(search) || r.number.includes(search) || p?.mrn.includes(search)) && (!fS || r.status === fS) && (!fT || r.template === fT); });
  return (<div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><div><h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>التقارير ({fl.length})</h1></div><Btn onClick={() => setPage("create-report")} size="lg">➕ تقرير جديد</Btn></div>
    <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}><input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 بحث..." style={{ flex: 1, minWidth: 250, padding: "10px 16px", borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", outline: "none" }} /><select value={fS} onChange={e => setFS(e.target.value)} style={{ padding: "10px 16px", borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 13, fontFamily: "inherit", background: C.white }}><option value="">كل الحالات</option>{Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.ar}</option>)}</select><select value={fT} onChange={e => setFT(e.target.value)} style={{ padding: "10px 16px", borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 13, fontFamily: "inherit", background: C.white }}><option value="">كل الأنواع</option>{TEMPLATES.map(t => <option key={t.code} value={t.code}>{t.nameAr}</option>)}</select></div>
    <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}><thead><tr style={{ background: "#F9FAFB" }}>{["الرقم", "المريض", "النوع", "القسم", "الحالة", "إجراء"].map(h => <th key={h} style={{ padding: "12px 14px", textAlign: "right", fontWeight: 600, color: C.textLight, fontSize: 12 }}>{h}</th>)}</tr></thead><tbody>{fl.map(r => { const p = patients.find(x => x.id === r.patientId); const t = TEMPLATES.find(x => x.code === r.template); const canPV = r.status !== "Draft" && r.status !== "Cancelled"; return <tr key={r.id} style={{ borderBottom: `1px solid ${C.borderLight}` }}><td style={{ padding: "12px 14px", fontWeight: 600, color: C.primary, fontSize: 12, fontFamily: "monospace" }}>{r.number}</td><td style={{ padding: "12px 14px", fontWeight: 600 }}>{p?.name}<div style={{ fontSize: 11, color: C.textMuted }}>{p?.mrn}</div></td><td style={{ padding: "12px 14px" }}>{t?.icon} {t?.nameAr}</td><td style={{ padding: "12px 14px", color: C.textLight }}>{r.dept}</td><td style={{ padding: "12px 14px" }}><Badge status={r.status} /></td><td style={{ padding: "12px 10px" }}><div style={{ display: "flex", gap: 4 }}><Btn variant="ghost" size="sm" onClick={() => { setSelectedReport(r); setPage("view-report"); }}>عرض</Btn>{canPV && <Btn variant="outline" size="sm" onClick={() => setPreviewReport(r)} style={{ color: "#DC2626", borderColor: "#DC2626" }}>📄</Btn>}</div></td></tr>; })}</tbody></table>{fl.length === 0 && <div style={{ padding: 40, textAlign: "center", color: C.textMuted }}>لا توجد نتائج</div>}</div>
  </div>);
};

const CreateReportPage = ({ setPage, reports, setReports, user, patients, users, addAudit, addSignature }) => {
  const [step, setStep] = useState(1); const [template, setTemplate] = useState(null); const [mrn, setMrn] = useState(""); const [patient, setPatient] = useState(null); const [diagnosis, setDiagnosis] = useState(""); const [treatment, setTreatment] = useState(""); const [admDate, setAdmDate] = useState(""); const [disDate, setDisDate] = useState(""); const [recipient, setRecipient] = useState("");
  const [treatingDoc, setTreatingDoc] = useState(""); const [deptOverride, setDeptOverride] = useState("");
  const canEnterOnBehalf = (user?.permissions || []).includes("ENTER_REPORT_ON_BEHALF");
  const allDoctors = Object.entries(users).filter(([, u]) => ["Doctor", "DeptHead", "MedicalDirector", "ReportOfficer"].includes(u.role)).map(([k, u]) => ({ value: k, label: `${u.name} — ${u.dept}` }));
  const allDepts = [...new Set(Object.values(users).map(u => u.dept))].filter(Boolean).map(d => ({ value: d, label: d }));

  const save = (submit) => {
    const c = template.code; const n = reports.filter(r => r.template === c).length + 1;
    const authored = canEnterOnBehalf ? treatingDoc : user?.username;
    const dept = canEnterOnBehalf && deptOverride ? deptOverride : users[authored]?.dept || user?.dept;
    const reportId = `RPT-${String(reports.length + 1).padStart(3, "0")}`;
    const number = `${c}-2026-${String(n).padStart(6, "0")}`;
    const now = new Date().toISOString();
    const newReport = { id: reportId, number, template: c, patientId: patient.id, status: submit ? "UnderReview" : "Draft",
      enteredByUser: user?.username || "dr.emad", authoredByStaff: authored,
      signedByStaff: null, signedAt: null, approvedByStaff: null, approvedAt: null, issuedByStaff: null, issuedAt: null,
      dept, date: now.slice(0, 10), diagnosis, treatment, recipient, admDate, disDate, createdAt: now };
    setReports([...reports, newReport]);
    // GA-11: Audit log
    addAudit("CREATE", "reports", reportId, `إنشاء تقرير ${number} للمريض ${patient.name} — الطبيب المعالج: ${users[authored]?.name}`);
    if (submit) addAudit("SUBMIT", "reports", reportId, `إرسال ${number} للتوقيع`);
    setPage("reports");
  };

  return (<div>
    <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 16px" }}>إنشاء تقرير جديد</h1>
    {canEnterOnBehalf && <div style={{ background: "#FFFBEB", border: "1px solid #FCD34D", borderRadius: 12, padding: "10px 16px", marginBottom: 16, fontSize: 12, color: "#92400E", display: "flex", alignItems: "center", gap: 8 }}>⚠️ <span>أنت تدخل التقرير نيابةً عن الطبيب المعالج — المسؤولية الطبية والقانونية على الطبيب المعالج وليس مدخل البيانات</span></div>}
    <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>{[1, 2, 3, 4].map(i => <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}><div style={{ width: 32, height: 32, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, background: step >= i ? C.primary : "#E5E7EB", color: step >= i ? "#fff" : C.textLight }}>{i}</div><span style={{ fontSize: 13, fontWeight: step === i ? 700 : 400 }}>{["النموذج", "المريض", canEnterOnBehalf ? "الطبيب المعالج" : "—", "المحتوى"][i - 1]}</span>{i < 4 && <div style={{ width: 40, height: 2, background: step > i ? C.primary : "#E5E7EB" }} />}</div>)}</div>
    {step === 1 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 16 }}>{TEMPLATES.map(t => <div key={t.code} onClick={() => { setTemplate(t); setStep(2); }} style={{ background: C.white, borderRadius: 16, padding: 24, cursor: "pointer", border: `2px solid ${template?.code === t.code ? t.color : C.border}`, transition: "all .2s" }} onMouseEnter={e => { e.currentTarget.style.borderColor = t.color; }} onMouseLeave={e => { if (template?.code !== t.code) e.currentTarget.style.borderColor = C.border; }}><div style={{ fontSize: 36, marginBottom: 12 }}>{t.icon}</div><h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{t.nameAr}</h3><p style={{ margin: "6px 0 0", fontSize: 12, color: C.textLight }}>{t.nameEn}</p></div>)}</div>}
    {step === 2 && <div style={{ background: C.white, borderRadius: 16, padding: 28, border: `1px solid ${C.border}`, maxWidth: 700 }}><div style={{ display: "flex", gap: 12, marginBottom: 20 }}><input value={mrn} onChange={e => { const v = e.target.value; setMrn(v); if (v.trim()) { setPatient(patients.find(p => p.mrn === v.trim() && p.isActive !== false) || null); } else { setPatient(null); } }} placeholder="رقم السجل الطبي — ابدأ بالكتابة للبحث" style={{ flex: 1, padding: "10px 16px", borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: "inherit", outline: "none" }} /><Btn onClick={() => { if (mrn.trim()) setPatient(patients.find(p => p.mrn === mrn.trim() && p.isActive !== false) || null); }}>🔍</Btn></div>{patient && <div style={{ background: "#F0FDF4", borderRadius: 12, padding: 20, border: "1px solid #BBF7D0", marginBottom: 20 }}><div style={{ fontSize: 13, color: C.success, fontWeight: 700, marginBottom: 10 }}>✅ {patient.name}</div><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 20px", fontSize: 13 }}>{[["السجل", patient.mrn], ["الهوية", patient.idNum], ["الجنس", patient.gender], ["العمر", patient.age + " سنة"]].map(([k, v]) => <div key={k}><span style={{ color: C.textLight }}>{k}:</span> <strong>{v}</strong></div>)}</div></div>}{mrn.trim() && !patient && <div style={{ background: C.dangerBg, borderRadius: 12, padding: 16, fontSize: 13, color: C.danger, fontWeight: 600 }}>⚠️ لم يتم العثور على المريض</div>}<div style={{ display: "flex", gap: 12, marginTop: 20 }}><Btn variant="ghost" onClick={() => setStep(1)}>→ السابق</Btn><Btn onClick={() => setStep(canEnterOnBehalf ? 3 : 4)} disabled={!patient}>← التالي</Btn></div></div>}
    {step === 3 && canEnterOnBehalf && <div style={{ background: C.white, borderRadius: 16, padding: 28, border: `1px solid ${C.border}`, maxWidth: 700 }}>
      <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 12, padding: 16, marginBottom: 20, fontSize: 13 }}><strong>👨‍⚕️ تحديد الطبيب المعالج</strong><br/><span style={{ color: C.textLight, fontSize: 12 }}>الطبيب المعالج هو المسؤول طبياً وقانونياً عن محتوى التقرير — وهو الوحيد الذي يمكنه التوقيع عليه</span></div>
      <Input label="الطبيب المعالج (المسؤول الطبي)" value={treatingDoc} onChange={setTreatingDoc} options={allDoctors} required />
      <Input label="القسم" value={deptOverride || (treatingDoc ? users[treatingDoc]?.dept : "")} onChange={setDeptOverride} options={allDepts} required />
      {treatingDoc && <div style={{ background: "#F0FDF4", borderRadius: 12, padding: 16, border: "1px solid #BBF7D0", fontSize: 13 }}><strong style={{ color: C.success }}>✅ {users[treatingDoc]?.name}</strong><br/><span style={{ color: C.textLight }}>{users[treatingDoc]?.specialty} — {users[treatingDoc]?.dept}</span></div>}
      <div style={{ display: "flex", gap: 12, marginTop: 20 }}><Btn variant="ghost" onClick={() => setStep(2)}>→ السابق</Btn><Btn onClick={() => setStep(4)} disabled={!treatingDoc}>← التالي</Btn></div>
    </div>}
    {step === 4 && <div style={{ background: C.white, borderRadius: 16, padding: 28, border: `1px solid ${C.border}`, maxWidth: 700 }}><div style={{ background: C.primaryBg, borderRadius: 12, padding: 16, marginBottom: 20 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: canEnterOnBehalf ? 8 : 0 }}><span style={{ fontSize: 24 }}>{template.icon}</span><div><div style={{ fontWeight: 700 }}>{template.nameAr}</div><div style={{ fontSize: 12, color: C.textLight }}>{patient?.name}</div></div></div>
      {canEnterOnBehalf && <div style={{ borderTop: "1px solid #BFDBFE", paddingTop: 8, marginTop: 8, fontSize: 12, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}><div><span style={{ color: C.textLight }}>أدخل بواسطة:</span> <strong>{user?.name}</strong></div><div><span style={{ color: C.textLight }}>الطبيب المعالج:</span> <strong>{users[treatingDoc]?.name}</strong></div></div>}
    </div><Input label="التشخيص" value={diagnosis} onChange={setDiagnosis} multiline required /><Input label="العلاج" value={treatment} onChange={setTreatment} multiline required /><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}><Input label="تاريخ الدخول" value={admDate} onChange={setAdmDate} type="date" /><Input label="تاريخ الخروج" value={disDate} onChange={setDisDate} type="date" /></div><Input label="الجهة المرسل إليها" value={recipient} onChange={setRecipient} /><div style={{ display: "flex", gap: 12, marginTop: 24, justifyContent: "space-between" }}><Btn variant="ghost" onClick={() => setStep(canEnterOnBehalf ? 3 : 2)}>→</Btn><div style={{ display: "flex", gap: 12 }}><Btn variant="ghost" onClick={() => save(false)} disabled={!diagnosis}>💾 مسودة</Btn><Btn variant="success" onClick={() => save(true)} disabled={!diagnosis || !treatment}>📤 إرسال للتوقيع</Btn></div></div></div>}
  </div>);
};

const ViewReportPage = ({ report, setPage, reports, setReports, setPreviewReport, patients, users, currentUser, addAudit, addSignature, signatures }) => {
  const [approveM, setApproveM] = useState(false); const [rejectM, setRejectM] = useState(false); const [signM, setSignM] = useState(false); const [reason, setReason] = useState("");
  if (!report) return null;
  const p = patients.find(x => x.id === report.patientId);
  const t = TEMPLATES.find(x => x.code === report.template);
  const author = users[report.authoredByStaff];
  const enterer = users[report.enteredByUser];
  const canPV = report.status !== "Draft" && report.status !== "Cancelled";
  const isFinal = ["Final", "Issued"].includes(report.status);

  // GA-20: Governance Engine validation
  const canSubmit = GOV.canSubmitForReview(report, currentUser?.username);
  const canSign = GOV.canSign(report, currentUser?.username);
  const canApprove = GOV.canApprove(report, currentUser?.role);
  const canFinalize = GOV.canFinalize(report, currentUser?.role);
  const canIssueR = GOV.canIssue(report);
  const canEdit = GOV.canEdit(report);

  // GA-10: Report signatures for this report
  const reportSigs = (signatures || []).filter(s => s.reportId === report.id);

  const doSign = () => {
    const now = new Date().toISOString();
    setReports(reports.map(r => r.id === report.id ? { ...r, status: "Signed", signedByStaff: currentUser.username, signedAt: now } : r));
    addSignature(report.id, currentUser.username, currentUser.name, currentUser.role, 1, "SIGN");
    addAudit("SIGN", "reports", report.id, `توقيع إلكتروني على ${report.number} — المسؤولية الطبية والقانونية: ${currentUser.name}`);
    setSignM(false);
  };
  const doApprove = () => {
    const now = new Date().toISOString();
    setReports(reports.map(r => r.id === report.id ? { ...r, status: "Approved", approvedByStaff: currentUser.username, approvedAt: now } : r));
    addSignature(report.id, currentUser.username, currentUser.name, currentUser.role, 2, "APPROVE");
    addAudit("APPROVE", "reports", report.id, `اعتماد ${report.number} بواسطة ${currentUser.name} (${currentUser.roleAr})`);
    setApproveM(false);
  };
  const doFinalize = () => {
    setReports(reports.map(r => r.id === report.id ? { ...r, status: "Final" } : r));
    addAudit("FINALIZE", "reports", report.id, `إقفال نهائي ${report.number} بواسطة ${currentUser.name}`);
  };
  const doIssue = () => {
    const now = new Date().toISOString();
    setReports(reports.map(r => r.id === report.id ? { ...r, status: "Issued", issuedByStaff: currentUser.username, issuedAt: now.slice(0, 10) } : r));
    addSignature(report.id, currentUser.username, currentUser.name, currentUser.role, 3, "ISSUE");
    addAudit("ISSUE", "reports", report.id, `إصدار ${report.number} بواسطة ${currentUser.name}`);
  };
  const doSubmit = () => {
    setReports(reports.map(r => r.id === report.id ? { ...r, status: "UnderReview" } : r));
    addAudit("SUBMIT", "reports", report.id, `إرسال ${report.number} للتوقيع`);
  };
  const doReject = () => {
    setReports(reports.map(r => r.id === report.id ? { ...r, status: "Draft", signedAt: null, signedByStaff: null } : r));
    addAudit("REJECT", "reports", report.id, `رفض ${report.number} — السبب: ${reason}`);
    setRejectM(false);
  };

  // Governance timeline — enriched with actual signature data
  const approver = report.approvedByStaff ? users[report.approvedByStaff] : null;
  const issuer = report.issuedByStaff ? users[report.issuedByStaff] : null;
  const tl = [
    { lv: "إدخال البيانات", nm: enterer?.name, sub: enterer?.roleAr, st: "done", icon: "📝", ts: report.createdAt },
    { lv: "الطبيب المعالج (التوقيع)", nm: author?.name, sub: author?.specialty, st: report.signedAt ? "done" : report.status === "UnderReview" ? "current" : "pending", icon: "✍️", ts: report.signedAt },
    { lv: "الاعتماد", nm: approver?.name || "رئيس القسم / المدير الطبي", sub: approver?.roleAr || "", st: ["Approved", "Final", "Issued"].includes(report.status) ? "done" : report.status === "Signed" ? "current" : "pending", icon: "✅", ts: report.approvedAt },
    { lv: "الإقفال والإصدار", nm: issuer?.name || "مدير المجمع", sub: issuer?.roleAr || "", st: report.status === "Issued" ? "done" : ["Final", "Approved"].includes(report.status) ? "current" : "pending", icon: "📤", ts: report.issuedAt },
  ];

  return (<div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}><button onClick={() => setPage("reports")} style={{ border: "none", background: "#F3F4F6", width: 40, height: 40, borderRadius: 10, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>→</button><div><h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>{report.number}</h1><p style={{ color: C.textLight, margin: 0, fontSize: 13 }}>{t?.icon} {t?.nameAr}</p></div></div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <Badge status={report.status} />
        {canPV && <Btn variant="outline" onClick={() => setPreviewReport(report)} style={{ color: "#DC2626", borderColor: "#DC2626" }}>📄 PDF</Btn>}
        {canSubmit.ok && <Btn onClick={doSubmit}>📤 إرسال للتوقيع</Btn>}
        {canSign.ok && <Btn variant="warning" onClick={() => setSignM(true)}>✍️ توقيع</Btn>}
        {canApprove.ok && <Btn variant="success" onClick={() => setApproveM(true)}>✅ اعتماد</Btn>}
        {canApprove.ok && <Btn variant="danger" onClick={() => setRejectM(true)}>❌ رفض</Btn>}
        {canFinalize.ok && <Btn variant="success" onClick={doFinalize}>🔒 إقفال نهائي</Btn>}
        {canIssueR.ok && <Btn onClick={doIssue}>📤 إصدار</Btn>}
      </div>
    </div>

    {/* GA-09: Governance protection for finalized reports */}
    {isFinal && <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 12, padding: "10px 16px", marginBottom: 16, fontSize: 12, color: "#065F46", display: "flex", alignItems: "center", gap: 8 }}>🔒 <span>هذا التقرير مُقفل نهائياً — لا يمكن تعديله أو حذفه أو إعادة تعيينه. وهو مستند قانوني ملزم. <strong>(GA-09 Enforced)</strong></span></div>}
    {!canEdit.ok && !isFinal && report.status === "Cancelled" && <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 12, padding: "10px 16px", marginBottom: 16, fontSize: 12, color: "#991B1B", display: "flex", alignItems: "center", gap: 8 }}>❌ <span>{canEdit.reason}</span></div>}

    <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
      <div>
        {/* Attribution Card - Governance */}
        <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24, marginBottom: 20 }}>
          <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>📋 المسؤولية والإسناد <TagBadge label="GA-01 / GA-04" color="#7C3AED" /></h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div style={{ padding: 14, background: "#F0F9FF", borderRadius: 12, border: "1px solid #BAE6FD" }}>
              <div style={{ fontSize: 11, color: "#0369A1", fontWeight: 700, marginBottom: 8 }}>✍️ الطبيب المعالج (المسؤول الطبي والقانوني)</div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{author?.name}</div>
              <div style={{ fontSize: 12, color: C.textLight }}>{author?.specialty} — {report.dept}</div>
              {report.signedAt && <div style={{ marginTop: 6, fontSize: 11, color: C.success, fontWeight: 600 }}>✓ وقّع بتاريخ {new Date(report.signedAt).toLocaleString("ar-SA")}</div>}
            </div>
            <div style={{ padding: 14, background: "#F9FAFB", borderRadius: 12, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 11, color: C.textLight, fontWeight: 700, marginBottom: 8 }}>📝 أدخل بواسطة (إدخال البيانات فقط)</div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{enterer?.name}</div>
              <div style={{ fontSize: 12, color: C.textLight }}>{enterer?.roleAr} — {enterer?.dept}</div>
            </div>
            {approver && <div style={{ padding: 14, background: "#F5F3FF", borderRadius: 12, border: "1px solid #DDD6FE" }}>
              <div style={{ fontSize: 11, color: "#5B21B6", fontWeight: 700, marginBottom: 8 }}>✅ اعتمد بواسطة</div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{approver.name}</div>
              <div style={{ fontSize: 12, color: C.textLight }}>{approver.roleAr}</div>
              {report.approvedAt && <div style={{ marginTop: 6, fontSize: 11, color: "#7C3AED", fontWeight: 600 }}>✓ {new Date(report.approvedAt).toLocaleString("ar-SA")}</div>}
            </div>}
            {issuer && <div style={{ padding: 14, background: "#ECFDF5", borderRadius: 12, border: "1px solid #A7F3D0" }}>
              <div style={{ fontSize: 11, color: "#047857", fontWeight: 700, marginBottom: 8 }}>📤 أصدر بواسطة</div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{issuer.name}</div>
              <div style={{ fontSize: 12, color: C.textLight }}>{issuer.roleAr}</div>
              {report.issuedAt && <div style={{ marginTop: 6, fontSize: 11, color: "#059669", fontWeight: 600 }}>✓ {report.issuedAt}</div>}
            </div>}
          </div>
        </div>

        {/* Patient */}
        <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24, marginBottom: 20 }}><h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>👤 بيانات المريض</h3><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px 24px", fontSize: 13 }}>{[["الاسم", p?.name], ["السجل", p?.mrn], ["الهوية", p?.idNum], ["الجنس", p?.gender], ["العمر", p?.age + " سنة"], ["الجنسية", p?.nationality]].map(([k, v]) => <div key={k}><div style={{ color: C.textLight, fontSize: 11 }}>{k}</div><div style={{ fontWeight: 600 }}>{v}</div></div>)}</div></div>

        {/* Content */}
        <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}><h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>📋 المحتوى الطبي</h3>{[["التشخيص", report.diagnosis], ["العلاج", report.treatment], report.recipient && ["الجهة المرسل إليها", report.recipient]].filter(Boolean).map(([k, v]) => <div key={k} style={{ marginBottom: 16 }}><div style={{ fontSize: 12, color: C.textLight, fontWeight: 600, marginBottom: 4 }}>{k}</div><div style={{ padding: "10px 14px", background: "#F9FAFB", borderRadius: 10, lineHeight: 1.8 }}>{v || "—"}</div></div>)}</div>
      </div>

      {/* Governance Timeline */}
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24, height: "fit-content" }}>
        <h3 style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700 }}>🔄 مسار الحوكمة</h3>
        {tl.map((a, i) => <div key={i} style={{ display: "flex", gap: 14, marginBottom: i < tl.length - 1 ? 8 : 0 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ width: 36, height: 36, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, background: a.st === "done" ? "#D1FAE5" : a.st === "current" ? "#FEF3C7" : "#F3F4F6", border: `2px solid ${a.st === "done" ? C.success : a.st === "current" ? C.warning : "#D1D5DB"}` }}>{a.st === "done" ? "✅" : a.st === "current" ? "⏳" : "○"}</div>
            {i < tl.length - 1 && <div style={{ width: 2, height: 28, background: a.st === "done" ? C.success : "#E5E7EB", margin: "4px 0" }} />}
          </div>
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{a.icon} {a.lv}</div>
            <div style={{ fontSize: 12, color: C.textLight }}>{typeof a.nm === "function" ? a.nm(null) : a.nm}</div>
            {a.ts && <div style={{ fontSize: 10, color: C.textMuted, marginTop: 2, fontFamily: "monospace" }}>{new Date(a.ts).toLocaleString("ar-SA")}</div>}
          </div>
        </div>)}

        {/* GA-10: Multi-level Signature Trail */}
        {reportSigs.length > 0 && <div style={{ marginTop: 20, borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
          <h4 style={{ margin: "0 0 12px", fontSize: 13, fontWeight: 700, color: C.textLight }}>🔏 سلسلة التوقيعات <TagBadge label="GA-10" color="#7C3AED" /></h4>
          {reportSigs.sort((a, b) => a.level - b.level).map(sig => <div key={sig.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: "#F9FAFB", borderRadius: 8, marginBottom: 6, fontSize: 12 }}>
            <span style={{ width: 24, height: 24, borderRadius: "50%", background: sig.type === "SIGN" ? "#DBEAFE" : sig.type === "APPROVE" ? "#EDE9FE" : "#D1FAE5", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800 }}>{sig.level}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{sig.staffName}</div>
              <div style={{ fontSize: 10, color: C.textMuted }}>{sig.type === "SIGN" ? "✍️ توقيع" : sig.type === "APPROVE" ? "✅ اعتماد" : "📤 إصدار"} — {new Date(sig.timestamp).toLocaleString("ar-SA")}</div>
            </div>
          </div>)}
        </div>}

        {report.status === "Issued" && <div style={{ marginTop: 20, background: "#ECFDF5", borderRadius: 12, padding: 16, textAlign: "center" }}><div style={{ fontSize: 14, fontWeight: 700, color: C.success }}>📤 تم الإصدار — {report.issuedAt}</div></div>}
        {canPV && <button onClick={() => setPreviewReport(report)} style={{ width: "100%", marginTop: 20, padding: 14, borderRadius: 12, border: "2px solid #DC2626", background: "#FEF2F2", color: "#DC2626", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>📄 معاينة وتصدير PDF</button>}
      </div>
    </div>

    {/* Sign Modal */}
    <Modal open={signM} onClose={() => setSignM(false)} title="✍️ توقيع إلكتروني" width={450}>
      <div style={{ background: "#FFFBEB", border: "1px solid #FCD34D", borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 13, color: "#92400E", fontWeight: 700 }}>⚠️ تنبيه قانوني</div>
        <div style={{ fontSize: 12, color: "#92400E", marginTop: 6, lineHeight: 1.8 }}>بالتوقيع على هذا التقرير، أنت تؤكد أنك الطبيب المعالج المسؤول طبياً وقانونياً عن محتوى التقرير رقم <strong>{report.number}</strong>.</div>
      </div>
      <div style={{ fontSize: 13, marginBottom: 16 }}>
        <div><span style={{ color: C.textLight }}>الطبيب:</span> <strong>{author?.name}</strong></div>
        <div><span style={{ color: C.textLight }}>المريض:</span> <strong>{p?.name}</strong></div>
      </div>
      <div style={{ display: "flex", gap: 12 }}><Btn variant="warning" onClick={doSign}>✍️ أوقّع وأتحمل المسؤولية</Btn><Btn variant="ghost" onClick={() => setSignM(false)}>إلغاء</Btn></div>
    </Modal>

    {/* Approve Modal */}
    <Modal open={approveM} onClose={() => setApproveM(false)} title="✅ اعتماد" width={400}>
      <p style={{ margin: "0 0 8px", fontSize: 13, color: C.textLight }}>اعتماد التقرير <strong>{report.number}</strong></p>
      <p style={{ margin: "0 0 16px", fontSize: 12, color: C.textMuted }}>الطبيب المعالج: {author?.name} — وقّع بتاريخ {report.signedAt ? new Date(report.signedAt).toLocaleString("ar-SA") : "—"}</p>
      <div style={{ display: "flex", gap: 12 }}><Btn variant="success" onClick={doApprove}>✅ تأكيد الاعتماد</Btn><Btn variant="ghost" onClick={() => setApproveM(false)}>إلغاء</Btn></div>
    </Modal>

    {/* Reject Modal */}
    <Modal open={rejectM} onClose={() => setRejectM(false)} title="❌ رفض" width={400}>
      <Input label="سبب الرفض" value={reason} onChange={setReason} multiline required />
      <div style={{ display: "flex", gap: 12 }}><Btn variant="danger" onClick={doReject} disabled={!reason}>❌ رفض وإعادة للمسودة</Btn><Btn variant="ghost" onClick={() => setRejectM(false)}>إلغاء</Btn></div>
    </Modal>
  </div>);
};

const ApprovalsPage = ({ reports, setPage, setSelectedReport, patients, users }) => { const pend = reports.filter(r => ["UnderReview", "Signed", "Approved"].includes(r.status)); return (<div><h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 24px" }}>مسار الحوكمة والاعتمادات ({pend.length})</h1>{pend.length === 0 ? <div style={{ background: C.white, borderRadius: 16, padding: 60, textAlign: "center", border: `1px solid ${C.border}` }}><div style={{ fontSize: 48 }}>✨</div><div style={{ fontSize: 18, fontWeight: 700, marginTop: 12 }}>لا توجد طلبات</div></div> : pend.map(r => { const pa = patients.find(x => x.id === r.patientId); const tp = TEMPLATES.find(x => x.code === r.template); const auth = users[r.authoredByStaff]; return <div key={r.id} style={{ background: C.white, borderRadius: 16, padding: 20, border: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}><div style={{ display: "flex", alignItems: "center", gap: 16 }}><div style={{ width: 48, height: 48, borderRadius: 14, background: tp.color + "15", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>{tp?.icon}</div><div><div style={{ fontSize: 14, fontWeight: 700 }}>{pa?.name}</div><div style={{ fontSize: 12, color: C.textLight }}>{r.number} • {tp?.nameAr}</div><div style={{ fontSize: 11, color: C.textMuted }}>الطبيب المعالج: {auth?.name}</div></div></div><div style={{ display: "flex", alignItems: "center", gap: 12 }}><Badge status={r.status} /><Btn onClick={() => { setSelectedReport(r); setPage("view-report"); }}>مراجعة</Btn></div></div>; })}</div>); };
const AuditPage = ({ auditLogs }) => { const logs = (auditLogs || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); const [filter, setFilter] = useState(""); const filtered = filter ? logs.filter(l => l.action === filter) : logs; const actions = [...new Set(logs.map(l => l.action))]; return (<div><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}><h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>سجل التدقيق <TagBadge label={`GA-11 • ${logs.length} سجل`} color="#7C3AED" /></h1><div style={{ display: "flex", gap: 8 }}><Btn variant={!filter ? "primary" : "ghost"} size="sm" onClick={() => setFilter("")}>الكل ({logs.length})</Btn>{actions.map(a => <Btn key={a} variant={filter === a ? "primary" : "ghost"} size="sm" onClick={() => setFilter(a)}>{AUDIT_ACTIONS[a]?.icon} {AUDIT_ACTIONS[a]?.ar || a} ({logs.filter(l => l.action === a).length})</Btn>)}</div></div><div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}>{filtered.length === 0 ? <div style={{ padding: 40, textAlign: "center", color: C.textMuted }}>لا توجد سجلات</div> : <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}><thead><tr style={{ background: "#F9FAFB" }}>{["الوقت", "المستخدم", "الإجراء", "الجدول", "المعرّف", "التفاصيل", "IP"].map(h => <th key={h} style={{ padding: "12px 14px", textAlign: "right", fontWeight: 600, color: C.textLight, fontSize: 12 }}>{h}</th>)}</tr></thead><tbody>{filtered.map(l => { const ac = AUDIT_ACTIONS[l.action] || {}; return <tr key={l.id} style={{ borderBottom: `1px solid ${C.borderLight}` }}><td style={{ padding: "12px 14px", fontSize: 11, fontFamily: "monospace", color: C.textLight, whiteSpace: "nowrap" }}>{new Date(l.createdAt).toLocaleString("ar-SA")}</td><td style={{ padding: "12px 14px", fontWeight: 600 }}><div>{l.userName || l.userId}</div><div style={{ fontSize: 10, color: C.textMuted }}>{l.userId}</div></td><td style={{ padding: "12px 14px" }}><TagBadge label={`${ac.icon || ""} ${ac.ar || l.action}`} color={ac.color || "#666"} /></td><td style={{ padding: "12px 14px", fontSize: 11, fontFamily: "monospace" }}>{l.tableName}</td><td style={{ padding: "12px 14px", fontSize: 11, fontFamily: "monospace" }}>{l.recordId}</td><td style={{ padding: "12px 14px", color: C.textLight, fontSize: 12, maxWidth: 300 }}>{l.details}</td><td style={{ padding: "12px 14px", fontFamily: "monospace", fontSize: 11, color: C.textMuted }}>{l.ip || "—"}</td></tr>; })}</tbody></table>}</div></div>); };

// ═══════════════════════════════════════════════════
// ⚙️ FACILITY SETTINGS PAGE
// ═══════════════════════════════════════════════════
const FacilitySettingsPage = ({ config, setConfig }) => {
  const [form, setForm] = useState({ ...config });
  const [toast, setToast] = useState(null);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const F = (k, v) => setForm({ ...form, [k]: v });

  // Sync form when config changes externally (e.g. loaded from storage)
  useEffect(() => { setForm({ ...config }); }, [config]);

  const save = async () => {
    setSaving(true);
    try {
      await window.storage.set("facility-config", JSON.stringify(form));
      setConfig({ ...form });
      setToast({ msg: "✅ تم حفظ إعدادات المنشأة بنجاح — الإعدادات محفوظة بشكل دائم", type: "success" });
    } catch (e) {
      setConfig({ ...form });
      setToast({ msg: "⚠️ تم الحفظ في الجلسة الحالية فقط", type: "warning" });
    }
    setSaving(false);
    setTimeout(() => setToast(null), 3000);
  };
  const reset = async () => {
    const defaults = initFacilityConfig();
    setForm(defaults);
    setConfig(defaults);
    try { await window.storage.set("facility-config", JSON.stringify(defaults)); } catch(e) {}
    setToast({ msg: "تم استعادة الإعدادات الافتراضية", type: "success" });
    setTimeout(() => setToast(null), 2500);
  };

  const previewHdr = (cfg) => (
    <div style={{ background: "#fff", border: "2px solid #000", padding: "16px 24px", direction: "rtl" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "3px double #000", paddingBottom: 10 }}>
        <div style={{ textAlign: "right", flex: 1, fontSize: 11, lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700, fontSize: 12 }}>{cfg.countryNameAr}</div>
          <div>{cfg.systemNameAr}</div>
          <div>{cfg.subSystemAr}</div>
          <div style={{ fontWeight: 700, fontSize: 12 }}>{cfg.facilityNameAr}</div>
          <div>{cfg.departmentAr}</div>
        </div>
        <div style={{ textAlign: "center", flex: "0 0 auto", padding: "0 20px" }}>
          <div style={{ fontSize: 36, marginBottom: 2 }}>{cfg.logoImage
            ? <img src={cfg.logoImage} style={{ maxHeight: 60, maxWidth: 100, objectFit: "contain" }} alt="Logo" />
            : <span style={{ color: "#999" }}>⚕️</span>
          }</div>
          <div style={{ fontSize: 11, fontWeight: 700 }}>{cfg.logoSubAr}</div>
          <div style={{ fontSize: 9 }}>{cfg.logoSubEn}</div>
        </div>
        <div style={{ textAlign: "left", flex: 1, fontSize: 10.5, lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700, fontSize: 11.5 }}>{cfg.countryNameEn}</div>
          <div>{cfg.systemNameEn}</div>
          <div>{cfg.subSystemEn}</div>
          <div style={{ fontWeight: 700, fontSize: 11.5 }}>{cfg.facilityNameEn}</div>
          <div>{cfg.departmentEn}</div>
        </div>
      </div>
      {/* Director + Stamp preview */}
      <div style={{ border: "2px solid #000", marginTop: 10, padding: "10px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ textAlign: "center" }}>
          {cfg.stampImage
            ? <img src={cfg.stampImage} style={{ width: 60, height: 60, objectFit: "contain" }} alt="Stamp" />
            : <div style={{ width: 60, height: 60, border: "2px double #000", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 7, fontWeight: 700, color: "#999" }}>الختم<br/>الرسمي</div>
          }
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, color: "#555" }}>{cfg.directorTitleLabel}</div>
          <div style={{ fontSize: 10, color: "#555" }}>{cfg.directorTitle}</div>
          <div style={{ fontSize: 12, fontWeight: 700 }}>{cfg.directorName}</div>
        </div>
      </div>
      {/* Footer preview */}
      <div style={{ borderTop: "1px solid #999", marginTop: 12, paddingTop: 6, textAlign: "center", fontSize: 8.5, color: "#666" }}>
        <div>هذا التقرير صادر إلكترونياً من نظام إدارة التقارير الطبية (MRMS) - {cfg.facilityNameAr}</div>
        <div>This report is electronically generated from MRMS - {cfg.facilityNameEn}</div>
        {cfg.confidentiality && <div style={{ marginTop: 3, fontSize: 8, color: "#999" }}>{cfg.confidentiality}</div>}
        <div style={{ fontWeight: 700, fontSize: 9, color: "#333", marginTop: 3 }}>رقم التحقق / Verification: XXXX-XXXX-VRF &nbsp;|&nbsp; Page 1 of 1</div>
      </div>
    </div>
  );

  return (<div>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>⚙️ إعدادات المنشأة</h1>
        <p style={{ color: C.textLight, margin: "4px 0 0", fontSize: 13 }}>Header & Footer — يتم تطبيقها على جميع نماذج التقارير تلقائياً</p>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <Btn variant="ghost" onClick={() => setPreview(!preview)}>{preview ? "✕ إخفاء المعاينة" : "👁️ معاينة"}</Btn>
        <Btn variant="ghost" onClick={reset}>↺ استعادة الافتراضي</Btn>
        <Btn variant="success" onClick={save} size="lg" disabled={saving}>{saving ? "⏳ جاري الحفظ..." : "💾 حفظ الإعدادات"}</Btn>
      </div>
    </div>

    {/* Live Preview */}
    {preview && <div style={{ marginBottom: 24, borderRadius: 12, overflow: "hidden", boxShadow: "0 4px 20px rgba(0,0,0,.1)" }}>
      <div style={{ background: "#333", color: "#fff", padding: "8px 16px", fontSize: 12, fontWeight: 600 }}>👁️ معاينة مباشرة — Header & Footer</div>
      {previewHdr(form)}
    </div>}

    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      {/* Arabic Column */}
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
        <h3 style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ background: "#000", color: "#fff", padding: "2px 10px", borderRadius: 6, fontSize: 11 }}>العربية</span>
          العمود الأيمن — Right Column
        </h3>
        <Input label="اسم الدولة بالعربي" value={form.countryNameAr} onChange={v => F("countryNameAr", v)} required placeholder="المملكة العربية السعودية" />
        <Input label="اسم المنظومة بالعربي" value={form.systemNameAr} onChange={v => F("systemNameAr", v)} required placeholder="وزارة الصحة" />
        <Input label="الجهة الفرعية بالعربي (اختياري)" value={form.subSystemAr} onChange={v => F("subSystemAr", v)} placeholder="مديرية الشؤون الصحية بمحافظة الطائف" />
        <Input label="اسم المنشأة بالعربي" value={form.facilityNameAr} onChange={v => F("facilityNameAr", v)} required placeholder="مجمع الملك فيصل الطبي بالطائف" />
        <Input label="القسم بالعربي" value={form.departmentAr} onChange={v => F("departmentAr", v)} required placeholder="التقارير الطبية" />
      </div>

      {/* English Column */}
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
        <h3 style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ background: "#000", color: "#fff", padding: "2px 10px", borderRadius: 6, fontSize: 11 }}>EN</span>
          العمود الأيسر — Left Column
        </h3>
        <Input label="Country Name (English)" value={form.countryNameEn} onChange={v => F("countryNameEn", v)} required placeholder="Kingdom of Saudi Arabia" />
        <Input label="System Name (English)" value={form.systemNameEn} onChange={v => F("systemNameEn", v)} required placeholder="Ministry of Health" />
        <Input label="Sub-System (Optional)" value={form.subSystemEn} onChange={v => F("subSystemEn", v)} placeholder="Directorate of Health - Taif" />
        <Input label="Facility Name (English)" value={form.facilityNameEn} onChange={v => F("facilityNameEn", v)} required placeholder="King Faisal Medical Complex" />
        <Input label="Department (English)" value={form.departmentEn} onChange={v => F("departmentEn", v)} required placeholder="Medical Reports" />
      </div>
    </div>

    {/* Center Logo & Director & Footer */}
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 20 }}>
      {/* Logo */}
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
        <h3 style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700 }}>🏛️ الشعار الرسمي — Official Logo</h3>
        {/* Upload area */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 8 }}>رفع صورة الشعار <span style={{ fontSize: 11, color: C.textLight, fontWeight: 400 }}>(PNG, JPG, SVG)</span></label>
          <div style={{ border: `2px dashed ${form.logoImage ? "#059669" : C.border}`, borderRadius: 12, padding: 20, textAlign: "center", background: form.logoImage ? "#F0FDF4" : "#FAFAFA", cursor: "pointer", transition: "all .2s" }}
            onClick={() => document.getElementById("logo-upload").click()}
            onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.background = "#EFF6FF"; }}
            onDragLeave={e => { e.currentTarget.style.borderColor = form.logoImage ? "#059669" : C.border; e.currentTarget.style.background = form.logoImage ? "#F0FDF4" : "#FAFAFA"; }}
            onDrop={e => { e.preventDefault(); e.currentTarget.style.borderColor = form.logoImage ? "#059669" : C.border; const file = e.dataTransfer.files[0]; if (file && file.type.startsWith("image/")) { const reader = new FileReader(); reader.onload = ev => F("logoImage", ev.target.result); reader.readAsDataURL(file); } }}
          >
            {form.logoImage ? (
              <div>
                <img src={form.logoImage} style={{ maxHeight: 80, maxWidth: 160, objectFit: "contain", marginBottom: 8 }} alt="Logo" />
                <div style={{ fontSize: 11, color: "#059669", fontWeight: 600 }}>✓ تم رفع الشعار بنجاح</div>
                <div style={{ fontSize: 10, color: C.textMuted, marginTop: 4 }}>انقر لتغيير الصورة</div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 36, marginBottom: 8, color: "#CCC" }}>📁</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.textLight }}>انقر هنا أو اسحب الصورة</div>
                <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>PNG, JPG, SVG — حجم مناسب للطباعة</div>
              </div>
            )}
          </div>
          <input id="logo-upload" type="file" accept="image/*" style={{ display: "none" }} onChange={e => {
            const file = e.target.files[0];
            if (file) { const reader = new FileReader(); reader.onload = ev => F("logoImage", ev.target.result); reader.readAsDataURL(file); }
            e.target.value = "";
          }} />
          {form.logoImage && <button onClick={() => F("logoImage", "")} style={{ marginTop: 8, padding: "6px 14px", borderRadius: 8, border: `1px solid ${C.danger}`, background: "#FEF2F2", color: C.danger, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>🗑️ حذف الشعار</button>}
        </div>
        <Input label="نص تحت الشعار (عربي)" value={form.logoSubAr} onChange={v => F("logoSubAr", v)} placeholder="وزارة الصحة" />
        <Input label="نص تحت الشعار (English)" value={form.logoSubEn} onChange={v => F("logoSubEn", v)} placeholder="Ministry of Health" />
      </div>

      {/* Director */}
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
        <h3 style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700 }}>👤 المشرف العام — Director</h3>
        <Input label="عنوان التصديق" value={form.directorTitleLabel} onChange={v => F("directorTitleLabel", v)} placeholder="تصديق المشرف العام للمجمع" />
        <Input label="المسمى الوظيفي" value={form.directorTitle} onChange={v => F("directorTitle", v)} placeholder="مدير مجمع الملك فيصل الطبي بالطائف" />
        <Input label="اسم المشرف العام" value={form.directorName} onChange={v => F("directorName", v)} required placeholder="الدكتور / خالد بن وصل الله الثمالي" />
      </div>

      {/* Official Stamp */}
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
        <h3 style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700 }}>🔏 الختم الرسمي — Official Stamp</h3>
        <div style={{ marginBottom: 12 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 8 }}>رفع صورة الختم <span style={{ fontSize: 11, color: C.textLight, fontWeight: 400 }}>(PNG, JPG — خلفية شفافة مفضلة)</span></label>
          <div style={{ border: `2px dashed ${form.stampImage ? "#059669" : C.border}`, borderRadius: 12, padding: 20, textAlign: "center", background: form.stampImage ? "#F0FDF4" : "#FAFAFA", cursor: "pointer", transition: "all .2s" }}
            onClick={() => document.getElementById("stamp-upload").click()}
            onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.background = "#EFF6FF"; }}
            onDragLeave={e => { e.currentTarget.style.borderColor = form.stampImage ? "#059669" : C.border; e.currentTarget.style.background = form.stampImage ? "#F0FDF4" : "#FAFAFA"; }}
            onDrop={e => { e.preventDefault(); e.currentTarget.style.borderColor = form.stampImage ? "#059669" : C.border; const file = e.dataTransfer.files[0]; if (file && file.type.startsWith("image/")) { const reader = new FileReader(); reader.onload = ev => F("stampImage", ev.target.result); reader.readAsDataURL(file); } }}
          >
            {form.stampImage ? (
              <div>
                <img src={form.stampImage} style={{ maxHeight: 80, maxWidth: 80, objectFit: "contain", marginBottom: 8 }} alt="Stamp" />
                <div style={{ fontSize: 11, color: "#059669", fontWeight: 600 }}>✓ تم رفع الختم بنجاح</div>
                <div style={{ fontSize: 10, color: C.textMuted, marginTop: 4 }}>انقر لتغيير الصورة</div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 36, marginBottom: 8, color: "#CCC" }}>🔏</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.textLight }}>انقر هنا أو اسحب الصورة</div>
                <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>يفضّل صورة بخلفية شفافة (PNG)</div>
              </div>
            )}
          </div>
          <input id="stamp-upload" type="file" accept="image/*" style={{ display: "none" }} onChange={e => {
            const file = e.target.files[0];
            if (file) { const reader = new FileReader(); reader.onload = ev => F("stampImage", ev.target.result); reader.readAsDataURL(file); }
            e.target.value = "";
          }} />
          {form.stampImage && <button onClick={() => F("stampImage", "")} style={{ marginTop: 8, padding: "6px 14px", borderRadius: 8, border: `1px solid ${C.danger}`, background: "#FEF2F2", color: C.danger, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>🗑️ حذف الختم</button>}
        </div>
        <div style={{ marginTop: 12, padding: 14, background: "#F9FAFB", borderRadius: 10, fontSize: 11, color: C.textLight, lineHeight: 1.8 }}>
          <strong>💡 ملاحظة:</strong><br/>
          يظهر الختم في قسم اعتماد المشرف العام بجانب التوقيع في جميع التقارير المعتمدة.
        </div>
      </div>

      {/* Footer */}
      <div style={{ background: C.white, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
        <h3 style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700 }}>📝 التذييل — Footer</h3>
        <Input label="نص السرية (اختياري)" value={form.confidentiality} onChange={v => F("confidentiality", v)} multiline placeholder="هذا التقرير سري ولا يجوز نسخه أو توزيعه بدون إذن" />
        <div style={{ marginTop: 12, padding: 14, background: "#F9FAFB", borderRadius: 10, fontSize: 11, color: C.textLight, lineHeight: 1.8 }}>
          <strong>يتم تضمين تلقائياً:</strong><br/>
          • اسم النظام واسم المنشأة<br/>
          • رقم التحقق الإلكتروني<br/>
          • رقم الصفحة<br/>
          • نص السرية (إن وُجد)
        </div>
      </div>
    </div>

    <Toast {...(toast || {})} show={!!toast} />
  </div>);
};

// LOGIN
const LoginPage = ({ onLogin }) => { const [u, setU] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [ld, setLd] = useState(false); const go = () => { setLd(true); setTimeout(() => { if (initUsers()[u] && pw === "Admin@1234") onLogin(u); else { setErr("خطأ"); setLd(false); } }, 500); }; return (<div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0A1628,#1E3A5F,#0D2847)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'IBM Plex Sans Arabic',sans-serif" }}><div style={{ width: 420, padding: 40, background: "rgba(255,255,255,.97)", borderRadius: 24, boxShadow: "0 25px 60px rgba(0,0,0,.3)" }}><div style={{ textAlign: "center", marginBottom: 32 }}><div style={{ fontSize: 42, marginBottom: 12 }}>🏥</div><h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>نظام إدارة التقارير الطبية</h1><p style={{ fontSize: 13, color: C.textLight, margin: "8px 0 0" }}>مجمع الملك فيصل الطبي بالطائف</p></div>{err && <div style={{ background: C.dangerBg, color: C.danger, padding: "10px 14px", borderRadius: 10, fontSize: 13, marginBottom: 16, fontWeight: 600 }}>⚠️ {err}</div>}<Input label="المستخدم" value={u} onChange={v => { setU(v); setErr(""); }} placeholder="dr.emad" /><Input label="كلمة المرور" value={pw} onChange={v => { setPw(v); setErr(""); }} type="password" placeholder="Admin@1234" /><button onClick={go} disabled={ld || !u || !pw} style={{ width: "100%", padding: 14, borderRadius: 12, border: "none", background: ld ? "#93C5FD" : C.primary, color: "#fff", fontSize: 15, fontWeight: 700, cursor: ld ? "wait" : "pointer", fontFamily: "inherit", marginTop: 8 }}>{ld ? "⏳..." : "دخول"}</button><div style={{ marginTop: 24, padding: 16, background: "#F0F7FF", borderRadius: 12, fontSize: 12 }}><div style={{ fontWeight: 700, marginBottom: 8, color: C.primary }}>👤 حسابات:</div><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>{Object.entries(initUsers()).slice(0, 6).map(([k, v]) => <div key={k} style={{ cursor: "pointer", padding: "4px 8px", borderRadius: 6 }} onClick={() => { setU(k); setPw("Admin@1234"); setErr(""); }} onMouseEnter={e => e.currentTarget.style.background = "#DBEAFE"} onMouseLeave={e => e.currentTarget.style.background = ""}><strong>{k}</strong> <span style={{ fontSize: 10, color: C.textMuted }}>({v.roleAr})</span></div>)}</div><div style={{ marginTop: 8, fontSize: 11, color: C.textMuted }}>Pass: <code>Admin@1234</code></div></div></div></div>); };

// ═══════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════
export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [page, setPage] = useState("dashboard");
  const [reports, setReports] = useState(initReports);
  const [patients, setPatients] = useState(initPatients);
  const [doctors, setDoctors] = useState(initDoctors);
  const [departments, setDepartments] = useState(initDepartments);
  const [specialties, setSpecialties] = useState(initSpecialties);
  const [users] = useState(initUsers);
  const [staff] = useState(initStaff);
  const [signatures, setSignatures] = useState(initSignatures);
  const [auditLogs, setAuditLogs] = useState(initAuditLogs);
  const [selectedReport, setSelectedReport] = useState(null);
  const [previewReport, setPreviewReport] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [facilityConfig, setFacilityConfig] = useState(initFacilityConfig);
  const [facilityLoaded, setFacilityLoaded] = useState(false);

  // Load facility config from persistent storage on mount
  useEffect(() => {
    (async () => {
      try {
        const result = await window.storage.get("facility-config");
        if (result && result.value) {
          const saved = JSON.parse(result.value);
          setFacilityConfig({ ...initFacilityConfig(), ...saved });
        }
      } catch (e) { /* first time — no saved config */ }
      setFacilityLoaded(true);
    })();
  }, []);

  // GA-11: Audit helper
  const addAudit = (action, tableName, recordId, details, userId) => {
    const u = userId || currentUser?.username;
    const userName = userId ? (users[userId]?.name || userId) : currentUser?.name;
    setAuditLogs(prev => [...prev, { id: `AUD-${String(prev.length + 1).padStart(3, "0")}`, userId: u, userName, action, tableName, recordId, details, createdAt: new Date().toISOString(), ip: "10.0.1." + Math.floor(Math.random() * 254 + 1) }]);
  };

  // GA-10: Signature helper
  const addSignature = (reportId, staffUsername, staffName, role, level, type) => {
    setSignatures(prev => [...prev, { id: `SIG-${String(prev.length + 1).padStart(3, "0")}`, reportId, staffUsername, staffName, role, level, type, timestamp: new Date().toISOString() }]);
  };

  const login = (u) => {
    setCurrentUser({ username: u, ...initUsers()[u] });
    setLoggedIn(true);
    // GA-11: Log login
    setTimeout(() => addAudit("LOGIN", "users", u, `تسجيل دخول: ${initUsers()[u]?.name}`, u), 0);
  };
  useEffect(() => { if (selectedReport) { const u = reports.find(r => r.id === selectedReport.id); if (u) setSelectedReport(u); } }, [reports]);

  if (!loggedIn) return (<><style>{fonts}</style><LoginPage onLogin={login} /></>);

  const menu = [
    { id: "dashboard", icon: "📊", label: "لوحة التحكم" },
    { id: "reports", icon: "📋", label: "التقارير", badge: reports.length },
    { id: "create-report", icon: "➕", label: "تقرير جديد" },
    { id: "approvals", icon: "✅", label: "الاعتمادات", badge: reports.filter(r => ["UnderReview", "Signed", "Approved"].includes(r.status)).length },
    { id: "_sep1", sep: true, label: "إدارة البيانات" },
    { id: "manage-patients", icon: "👥", label: "إدارة المرضى" },
    { id: "manage-doctors", icon: "👨‍⚕️", label: "إدارة الأطباء" },
    { id: "manage-depts", icon: "🏥", label: "الأقسام والتخصصات" },
    { id: "_sep2", sep: true, label: "النظام" },
    { id: "facility-settings", icon: "⚙️", label: "إعدادات المنشأة" },
    { id: "audit", icon: "🔍", label: "سجل التدقيق", badge: auditLogs.length },
  ];
  const pc = reports.filter(r => ["UnderReview", "Signed", "Approved"].includes(r.status)).length;
  const sw = sidebarCollapsed ? 70 : 270;

  return (<>
    <style>{fonts}{`*{box-sizing:border-box;margin:0;padding:0}body{font-family:'IBM Plex Sans Arabic',sans-serif;background:${C.bg}}::-webkit-scrollbar{width:6px}::-webkit-scrollbar-thumb{background:#CBD5E1;border-radius:3px}`}</style>
    <div style={{ display: "flex", direction: "rtl", minHeight: "100vh", fontFamily: "'IBM Plex Sans Arabic',sans-serif" }}>
      {/* Sidebar */}
      <div style={{ width: sw, background: C.sidebar, color: "#fff", display: "flex", flexDirection: "column", transition: "width .3s", position: "fixed", top: 0, right: 0, bottom: 0, zIndex: 100, overflow: "hidden" }}>
        <div style={{ padding: sidebarCollapsed ? "20px 10px" : "24px 20px", borderBottom: "1px solid rgba(255,255,255,.08)", display: "flex", alignItems: "center", gap: 12 }}><div style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg,#3B82F6,#1D4ED8)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>🏥</div>{!sidebarCollapsed && <div><div style={{ fontSize: 14, fontWeight: 700 }}>التقارير الطبية</div><div style={{ fontSize: 10, color: "rgba(255,255,255,.5)" }}>MRMS v2.0</div></div>}</div>
        <nav style={{ flex: 1, padding: "12px 8px", overflowY: "auto" }}>
          {menu.map(item => {
            if (item.sep) return !sidebarCollapsed ? <div key={item.id} style={{ padding: "16px 16px 6px", fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,.3)", textTransform: "uppercase", letterSpacing: 1 }}>{item.label}</div> : <div key={item.id} style={{ borderBottom: "1px solid rgba(255,255,255,.08)", margin: "8px 12px" }} />;
            const act = page === item.id || (item.id === "reports" && page === "view-report");
            return <div key={item.id} onClick={() => setPage(item.id)} style={{ display: "flex", alignItems: "center", gap: 12, padding: sidebarCollapsed ? 12 : "11px 16px", borderRadius: 10, cursor: "pointer", marginBottom: 3, background: act ? C.sidebarActive : "transparent", color: act ? "#fff" : "rgba(255,255,255,.65)", transition: "all .15s", justifyContent: sidebarCollapsed ? "center" : "flex-start" }} onMouseEnter={e => { if (!act) e.currentTarget.style.background = C.sidebarHover; }} onMouseLeave={e => { if (!act) e.currentTarget.style.background = act ? C.sidebarActive : "transparent"; }}><span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>{!sidebarCollapsed && <span style={{ fontSize: 13, fontWeight: act ? 700 : 500, flex: 1 }}>{item.label}</span>}{!sidebarCollapsed && item.badge > 0 && <span style={{ background: item.id === "approvals" ? C.warning : "rgba(255,255,255,.15)", color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 10 }}>{item.badge}</span>}</div>;
          })}
        </nav>
        <div style={{ padding: sidebarCollapsed ? "16px 8px" : 16, borderTop: "1px solid rgba(255,255,255,.08)" }}><div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: sidebarCollapsed ? "center" : "flex-start" }}><div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg,#3B82F6,#8B5CF6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, flexShrink: 0 }}>{currentUser?.avatar}</div>{!sidebarCollapsed && <div style={{ flex: 1 }}><div style={{ fontSize: 12, fontWeight: 700 }}>{currentUser?.name}</div><div style={{ fontSize: 10, color: "rgba(255,255,255,.45)" }}>{currentUser?.roleAr}</div></div>}{!sidebarCollapsed && <button onClick={() => { setLoggedIn(false); setCurrentUser(null); setPage("dashboard"); }} style={{ border: "none", background: "rgba(255,255,255,.1)", color: "rgba(255,255,255,.6)", width: 30, height: 30, borderRadius: 8, cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>⏻</button>}</div></div>
      </div>
      {/* Main */}
      <div style={{ flex: 1, marginRight: sw, transition: "margin .3s" }}>
        <div style={{ background: C.white, padding: "12px 28px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, zIndex: 50 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}><button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} style={{ border: "none", background: "#F3F4F6", width: 36, height: 36, borderRadius: 8, cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>☰</button><span style={{ fontSize: 13, color: C.textLight }}>{facilityConfig.facilityNameAr}</span></div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}><div style={{ position: "relative" }}><button style={{ border: "none", background: "#F3F4F6", width: 36, height: 36, borderRadius: 8, cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>🔔</button>{pc > 0 && <span style={{ position: "absolute", top: -4, left: -4, width: 18, height: 18, borderRadius: "50%", background: C.danger, color: "#fff", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{pc}</span>}</div><div style={{ fontSize: 13, color: C.textLight }}>{new Date().toLocaleDateString("ar-SA", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</div></div>
        </div>
        <div style={{ padding: 28 }}>
          {page === "dashboard" && <DashboardPage reports={reports} setPage={setPage} setSelectedReport={setSelectedReport} patients={patients} doctors={doctors} />}
          {page === "reports" && <ReportsPage reports={reports} setPage={setPage} setSelectedReport={setSelectedReport} setPreviewReport={setPreviewReport} patients={patients} />}
          {page === "create-report" && <CreateReportPage setPage={setPage} reports={reports} setReports={setReports} user={currentUser} patients={patients} users={users} addAudit={addAudit} addSignature={addSignature} />}
          {page === "view-report" && <ViewReportPage report={selectedReport} setPage={setPage} reports={reports} setReports={setReports} setPreviewReport={setPreviewReport} patients={patients} users={users} currentUser={currentUser} addAudit={addAudit} addSignature={addSignature} signatures={signatures} />}
          {page === "approvals" && <ApprovalsPage reports={reports} setPage={setPage} setSelectedReport={setSelectedReport} patients={patients} users={users} />}
          {page === "manage-patients" && <PatientMgmtPage patients={patients} setPatients={setPatients} />}
          {page === "manage-doctors" && <DoctorMgmtPage doctors={doctors} setDoctors={setDoctors} departments={departments} specialties={specialties} />}
          {page === "manage-depts" && <DeptLookupsPage departments={departments} setDepartments={setDepartments} specialties={specialties} setSpecialties={setSpecialties} />}
          {page === "facility-settings" && <FacilitySettingsPage config={facilityConfig} setConfig={setFacilityConfig} />}
          {page === "audit" && <AuditPage auditLogs={auditLogs} />}
        </div>
      </div>
    </div>
    <ReportPreview report={previewReport} open={!!previewReport} onClose={() => setPreviewReport(null)} patients={patients} users={users} cfg={facilityConfig} />
  </>);
}
