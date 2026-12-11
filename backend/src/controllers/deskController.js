const { z } = require('zod');
const pool = require('../config/db');
const {
  DomainError,
  getDeskState,
  callNextTicket,
  transitionTicket,
} = require('../services/queueService');

const callNextSchema = z
  .object({
    deskId: z.coerce.number().int().positive('Selecione um guichê válido.'),
  })
  .strict();

function handleControllerError(res, error, fallbackMessage) {
  if (error instanceof DomainError) {
    return res.status(error.status).json({ erro: error.message, code: error.code });
  }
  console.error(fallbackMessage, error);
  return res.status(500).json({ erro: fallbackMessage });
}

const getState = async (req, res) => {
  try {
    const state = await getDeskState(pool, req.user.id);
    return res.json(state);
  } catch (error) {
    return handleControllerError(res, error, 'Erro ao consultar estado do guichê.');
  }
};

const callNext = async (req, res) => {
  const parsed = callNextSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  try {
    const ticket = await callNextTicket(pool, {
      attendantId: req.user.id,
      deskId: parsed.data.deskId,
    });
    const state = await getDeskState(pool, req.user.id);
    return res.json({ ticket, ...state });
  } catch (error) {
    return handleControllerError(res, error, 'Erro ao chamar próxima senha.');
  }
};

function createTransitionHandler(action, fallbackMessage) {
  return async (req, res) => {
    const rawId = req.params.id;
    const ticketId = typeof rawId === 'string' && /^\d+$/.test(rawId) ? Number(rawId) : null;
    if (!ticketId || !Number.isSafeInteger(ticketId) || ticketId <= 0) {
      return res.status(400).json({ erro: 'ID da senha inválido.' });
    }

    try {
      const ticket = await transitionTicket(pool, {
        ticketId,
        attendantId: req.user.id,
        action,
      });
      const state = await getDeskState(pool, req.user.id);
      return res.json({ ticket, ...state });
    } catch (error) {
      return handleControllerError(res, error, fallbackMessage);
    }
  };
}

module.exports = {
  getState,
  callNext,
  recall: createTransitionHandler('recall', 'Erro ao chamar senha novamente.'),
  start: createTransitionHandler('start', 'Erro ao iniciar atendimento.'),
  finish: createTransitionHandler('finish', 'Erro ao finalizar atendimento.'),
  noShow: createTransitionHandler('noShow', 'Erro ao registrar não comparecimento.'),
};
