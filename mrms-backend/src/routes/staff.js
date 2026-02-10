const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const ctrl = require('../controllers/staffController');

router.use(authenticate);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);
router.post('/', requireRole('Admin', 'HospitalDirector'), ctrl.create);
router.put('/:id', requireRole('Admin', 'HospitalDirector'), ctrl.update);

module.exports = router;
