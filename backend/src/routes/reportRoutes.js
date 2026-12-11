const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { getSummaryReport } = require('../controllers/reportController');

router.use('/reports', authenticate, requireRole('ATENDENTE', 'GESTOR'));

router.get('/reports/summary', getSummaryReport);

module.exports = router;
