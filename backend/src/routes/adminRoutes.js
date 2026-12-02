const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const {
  getUsers,
  postUser,
  putUser,
  patchUserStatus,
  getDesks,
  postDesk,
  putDesk,
  patchDeskStatus,
  getTicketTypes,
  putTicketType,
  postDiscardPending,
} = require('../controllers/adminController');

// Todas as rotas de cadastro sao exclusivas do perfil GESTOR.
router.use('/admin', authenticate, requireRole('GESTOR'));

router.get('/admin/users', getUsers);
router.post('/admin/users', postUser);
router.put('/admin/users/:id', putUser);
router.patch('/admin/users/:id/status', patchUserStatus);

router.get('/admin/desks', getDesks);
router.post('/admin/desks', postDesk);
router.put('/admin/desks/:id', putDesk);
router.patch('/admin/desks/:id/status', patchDeskStatus);

router.get('/admin/ticket-types', getTicketTypes);
router.put('/admin/ticket-types/:code', putTicketType);

router.post('/admin/discard-pending', postDiscardPending);

module.exports = router;
