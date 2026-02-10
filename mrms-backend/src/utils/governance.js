// ═══════════════════════════════════════════════
// GA-20: GOVERNANCE ENGINE
// Central business rules for medical report lifecycle
// All state transitions and permissions enforced here
// ═══════════════════════════════════════════════

/**
 * Valid status transitions
 */
const STATUS_TRANSITIONS = {
  Draft:       ['UnderReview', 'Cancelled'],
  UnderReview: ['Signed', 'Draft'],           // Draft = rejection
  Signed:      ['Approved', 'Draft'],          // Draft = rejection
  Approved:    ['Final'],
  Final:       ['Issued'],
  Issued:      [],                             // Terminal
  Cancelled:   [],                             // Terminal
};

/**
 * Immutable statuses — GA-09
 */
const IMMUTABLE_STATUSES = ['Final', 'Issued', 'Cancelled'];

/**
 * Role hierarchy for approval
 */
const APPROVAL_ROLES = ['DeptHead', 'MedicalDirector', 'HospitalDirector'];
const ISSUE_ROLES = ['HospitalDirector', 'MedicalDirector'];

const GOV = {
  // ─── GA-09: Can report be edited? ───
  canEdit(report) {
    if (IMMUTABLE_STATUSES.includes(report.status)) {
      return { ok: false, code: 'GA-09', reason: 'التقرير مُقفل — لا يمكن تعديله', reason_en: 'Report is locked — cannot be modified' };
    }
    return { ok: true };
  },

  // ─── Can submit for review (Draft → UnderReview) ───
  canSubmitForReview(report, userId) {
    if (report.status !== 'Draft')
      return { ok: false, code: 'STATUS', reason: 'التقرير ليس مسودة' };
    if (String(report.entered_by_user_id) !== String(userId))
      return { ok: false, code: 'PERM', reason: 'فقط من أدخل التقرير يمكنه إرساله' };
    if (!report.diagnosis || !report.diagnosis.trim())
      return { ok: false, code: 'VALIDATION', reason: 'التشخيص مطلوب قبل الإرسال' };
    return { ok: true };
  },

  // ─── Can sign (UnderReview → Signed) — only authored_by ───
  canSign(report, staffId) {
    if (report.status !== 'UnderReview')
      return { ok: false, code: 'STATUS', reason: 'التقرير ليس بانتظار التوقيع' };
    if (String(report.authored_by_staff_id) !== String(staffId))
      return { ok: false, code: 'GA-07', reason: 'فقط الطبيب المعالج (صاحب التقرير) يمكنه التوقيع' };
    return { ok: true };
  },

  // ─── Can approve (Signed → Approved) — heads/directors ───
  canApprove(report, userRoles) {
    if (report.status !== 'Signed')
      return { ok: false, code: 'STATUS', reason: 'التقرير لم يُوقّع بعد' };
    const hasRole = userRoles.some(r => APPROVAL_ROLES.includes(r));
    if (!hasRole)
      return { ok: false, code: 'PERM', reason: 'ليس لديك صلاحية الاعتماد' };
    return { ok: true };
  },

  // ─── Can reject (UnderReview/Signed → Draft) ───
  canReject(report, userRoles) {
    if (!['UnderReview', 'Signed'].includes(report.status))
      return { ok: false, code: 'STATUS', reason: 'لا يمكن رفض التقرير في هذه الحالة' };
    const hasRole = userRoles.some(r => [...APPROVAL_ROLES, 'ReportOfficer'].includes(r));
    if (!hasRole)
      return { ok: false, code: 'PERM', reason: 'ليس لديك صلاحية الرفض' };
    return { ok: true };
  },

  // ─── Can finalize (Approved → Final) ───
  canFinalize(report, userRoles) {
    if (report.status !== 'Approved')
      return { ok: false, code: 'STATUS', reason: 'التقرير لم يُعتمد بعد' };
    const hasRole = userRoles.some(r => ISSUE_ROLES.includes(r));
    if (!hasRole)
      return { ok: false, code: 'PERM', reason: 'ليس لديك صلاحية الإقفال النهائي' };
    return { ok: true };
  },

  // ─── Can issue (Final → Issued) ───
  canIssue(report, userRoles) {
    if (report.status !== 'Final')
      return { ok: false, code: 'STATUS', reason: 'التقرير لم يُقفل نهائياً' };
    const hasRole = userRoles.some(r => ISSUE_ROLES.includes(r));
    if (!hasRole)
      return { ok: false, code: 'PERM', reason: 'ليس لديك صلاحية الإصدار' };
    return { ok: true };
  },

  // ─── GA-21: No hard deletes ───
  canDelete() {
    return { ok: false, code: 'GA-21', reason: 'الحذف الفعلي غير مسموح — حذف منطقي فقط' };
  },

  // ─── Validate transition ───
  isValidTransition(fromStatus, toStatus) {
    const allowed = STATUS_TRANSITIONS[fromStatus] || [];
    return allowed.includes(toStatus);
  },

  // ─── Generate report number ───
  generateReportNumber(templateCode, sequenceNum) {
    const year = new Date().getFullYear();
    return `${templateCode}-${year}-${String(sequenceNum).padStart(6, '0')}`;
  },
};

module.exports = { GOV, STATUS_TRANSITIONS, IMMUTABLE_STATUSES, APPROVAL_ROLES, ISSUE_ROLES };
