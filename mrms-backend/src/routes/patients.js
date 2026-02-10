const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const ctrl = require('../controllers/patientsController');

router.use(authenticate);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);
router.get('/mrn/:mrn', ctrl.getByMrn);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);

module.exports = router;
