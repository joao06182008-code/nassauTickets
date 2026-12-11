const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const {
  getState,
  callNext,
  recall,
  start,
  finish,
  noShow,
} = require('../controllers/deskController');

router.use('/desk', authenticate, requireRole('ATENDENTE', 'GESTOR'));

router.get('/desk/state', getState);
router.post('/desk/call-next', callNext);
router.post('/desk/tickets/:id/recall', recall);
router.post('/desk/tickets/:id/start', start);
router.post('/desk/tickets/:id/finish', finish);
router.post('/desk/tickets/:id/no-show', noShow);

module.exports = router;
