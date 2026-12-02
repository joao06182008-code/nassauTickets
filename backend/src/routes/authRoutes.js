const express = require('express');
const router = express.Router();
const { login, me, listDesks } = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');

router.post('/auth/login', login);
router.get('/auth/me', authenticate, me);
router.get('/desks', authenticate, listDesks);

module.exports = router;
