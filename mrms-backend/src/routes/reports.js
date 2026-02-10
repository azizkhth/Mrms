// ═══════════════════════════════════════════════
// Reports Routes — Governance Lifecycle
// ═══════════════════════════════════════════════
const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { requireRole, requirePermission } = require('../middleware/rbac');
const { auditMiddleware } = require('../middleware/audit');
const ctrl = require('../controllers/reportsController');

// All routes require authentication
router.use(authenticate);
router.use(auditMiddleware('reports'));

// CRUD
router.get('/', ctrl.listReports);
router.get('/stats', ctrl.getStats);
router.get('/:id', ctrl.getReport);
router.post('/', ctrl.createReport);
router.put('/:id', ctrl.updateReport);
router.delete('/:id', ctrl.deleteReport);

// Governance Lifecycle Transitions
router.post('/:id/submit',    ctrl.submitForReview);     // Draft → UnderReview
router.post('/:id/sign',      ctrl.signReport);          // UnderReview → Signed (authored_by only)
router.post('/:id/approve',   ctrl.approveReport);       // Signed → Approved (DeptHead/Director)
router.post('/:id/reject',    ctrl.rejectReport);        // UnderReview/Signed → Draft
router.post('/:id/finalize',  ctrl.finalizeReport);      // Approved → Final
router.post('/:id/issue',     ctrl.issueReport);         // Final → Issued

module.exports = router;
