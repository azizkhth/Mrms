const { GOV } = require('../src/utils/governance');

describe('GOV utility', () => {
  test('generateReportNumber produces padded sequence', () => {
    const num = GOV.generateReportNumber('TEST', 12);
    const year = new Date().getFullYear();
    expect(num).toBe(`TEST-${year}-000012`);
  });

  test('isValidTransition accepts valid transitions', () => {
    expect(GOV.isValidTransition('Draft', 'UnderReview')).toBe(true);
    expect(GOV.isValidTransition('Signed', 'Approved')).toBe(true);
    expect(GOV.isValidTransition('Final', 'Issued')).toBe(true);
  });

  test('canEdit enforces immutability', () => {
    expect(GOV.canEdit({ status: 'Draft' }).ok).toBe(true);
    expect(GOV.canEdit({ status: 'Final' }).ok).toBe(false);
  });

  test('canSubmitForReview requires draft and entered_by_user_id and diagnosis', () => {
    const r1 = { status: 'Draft', entered_by_user_id: 'u1', diagnosis: 'x' };
    expect(GOV.canSubmitForReview(r1, 'u1').ok).toBe(true);
    expect(GOV.canSubmitForReview({ ...r1, status: 'Signed' }, 'u1').ok).toBe(false);
    expect(GOV.canSubmitForReview({ ...r1, diagnosis: '' }, 'u1').ok).toBe(false);
    expect(GOV.canSubmitForReview(r1, 'other').ok).toBe(false);
  });

  test('canSign requires authored_by_staff_id and UnderReview', () => {
    const r = { status: 'UnderReview', authored_by_staff_id: 'S1' };
    expect(GOV.canSign(r, 'S1').ok).toBe(true);
    expect(GOV.canSign({ ...r, status: 'Draft' }, 'S1').ok).toBe(false);
    expect(GOV.canSign(r, 'S2').ok).toBe(false);
  });

  test('approval and issue roles', () => {
    const r = { status: 'Signed' };
    expect(GOV.canApprove(r, ['DeptHead']).ok).toBe(true);
    expect(GOV.canApprove(r, ['Doctor']).ok).toBe(false);

    const r2 = { status: 'Final' };
    expect(GOV.canIssue(r2, ['HospitalDirector']).ok).toBe(true);
    expect(GOV.canIssue(r2, ['DeptHead']).ok).toBe(false);
  });
});
