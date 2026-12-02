const express = require('express');
const router = express.Router();
const { getStatus, emitirSenha, getCalls } = require('../controllers/ticketController');
const { createEmitRateLimiter } = require('../middlewares/rateLimit');

const emitRateLimiter = createEmitRateLimiter();

// Rotas publicas do Totem e Painel de Chamadas
router.get('/status', getStatus);
router.post('/tickets', emitRateLimiter, emitirSenha);
router.get('/calls', getCalls);

module.exports = router;
