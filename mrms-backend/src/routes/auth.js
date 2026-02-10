const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { login, getProfile, logout, changePassword } = require('../controllers/authController');

router.post('/login', login);
router.get('/me', authenticate, getProfile);
router.post('/logout', authenticate, logout);
router.put('/password', authenticate, changePassword);

module.exports = router;
