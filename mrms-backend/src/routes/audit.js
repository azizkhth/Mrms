const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const ctrl = require('../controllers/auditController');

router.use(authenticate);
router.use(requireRole('Admin', 'HospitalDirector', 'MedicalDirector'));

router.get('/', ctrl.list);
router.get('/stats', ctrl.getStats);
router.get('/:tableName/:recordId', ctrl.getByRecord);

module.exports = router;
