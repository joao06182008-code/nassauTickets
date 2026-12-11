const express = require('express');
const router = express.Router();
const { login, logout, me, listDesks } = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { createLoginRateLimiter } = require('../middlewares/rateLimit');

const loginRateLimiter = createLoginRateLimiter();

router.post('/auth/login', loginRateLimiter, login);
router.post('/auth/logout', authenticate, logout);
router.get('/auth/me', authenticate, me);
router.get('/desks', authenticate, listDesks);

module.exports = router;
