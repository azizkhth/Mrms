const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');
const ctrl = require('../controllers/dataController');

router.use(authenticate);

// Lookups
router.get('/lookups', ctrl.getLookups);
router.post('/lookups', requireAdmin, ctrl.createLookup);

// Departments
router.get('/departments', ctrl.getDepartments);
router.get('/departments/doctors', ctrl.getDepartmentDoctors);
router.post('/departments', requireAdmin, ctrl.createDepartment);
router.put('/departments/:id', requireAdmin, ctrl.updateDepartment);

// Facilities
router.get('/facilities', ctrl.getFacilities);
router.get('/facilities/:id', ctrl.getFacility);
router.put('/facilities/:id', requireAdmin, ctrl.updateFacility);

// Roles
router.get('/roles', ctrl.getRoles);

module.exports = router;
