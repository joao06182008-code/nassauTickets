const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const { getSummaryReport } = require('../controllers/reportController');

router.use('/reports', authenticate);

router.get('/reports/summary', getSummaryReport);

module.exports = router;
