const { z } = require('zod');
const pool = require('../config/db');
const { DomainError } = require('../services/queueService');
const {
  listUsers,
  createUser,
  updateUser,
  listDesks,
  createDesk,
  updateDesk,
  listTicketTypes,
  updateTicketType,
  discardPendingTickets,
} = require('../services/adminService');

const strongPasswordSchema = z
  .string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres.')
  .max(100, 'A senha deve ter no máximo 100 caracteres.')
  .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
    message: 'A senha deve conter pelo menos uma letra e um número.',
  });

const createUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe o nome completo (mínimo 2 caracteres).').max(120),
    registration: z.string().trim().min(2, 'Informe a matrícula.').max(30),
    email: z.string().trim().email('Informe um e-mail válido.').max(160),
    password: strongPasswordSchema,
    role: z.enum(['ATENDENTE', 'GESTOR']).default('ATENDENTE'),
  })
  .strict();

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe o nome completo.').max(120).optional(),
    registration: z.string().trim().min(2, 'Informe a matrícula.').max(30).optional(),
    email: z.string().trim().email('Informe um e-mail válido.').max(160).optional(),
    password: strongPasswordSchema.optional().or(z.literal('')),
    role: z.enum(['ATENDENTE', 'GESTOR']).optional(),
    active: z.boolean().optional(),
  })
  .strict();

const statusSchema = z
  .object({
    active: z.boolean(),
  })
  .strict();

const createDeskSchema = z
  .object({
    number: z.coerce.number().int().min(1, 'O número do guichê deve ser no mínimo 1.').max(99, 'Número máximo permitido: 99.'),
    label: z.string().trim().min(2, 'Informe a descrição do guichê.').max(80),
  })
  .strict();

const updateDeskSchema = z
  .object({
    number: z.coerce.number().int().min(1, 'O número do guichê deve ser no mínimo 1.').max(99).optional(),
    label: z.string().trim().min(2, 'Informe a descrição do guichê.').max(80).optional(),
    active: z.boolean().optional(),
  })
  .strict();

const updateTicketTypeSchema = z
  .object({
    label: z.string().trim().min(2, 'Informe o nome do tipo de senha.').max(60),
    description: z.string().trim().min(4, 'Informe a descrição do tipo de senha.').max(255),
  })
  .strict();

function handleError(res, error, fallbackMessage) {
  if (error instanceof DomainError) {
    return res.status(error.status).json({ erro: error.message, code: error.code });
  }
  console.error(fallbackMessage, error);
  return res.status(500).json({ erro: fallbackMessage });
}

function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

const getUsers = async (req, res) => {
  try {
    const users = await listUsers(pool);
    return res.json({ users });
  } catch (error) {
    return handleError(res, error, 'Erro ao listar usuários.');
  }
};

const postUser = async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  try {
    const user = await createUser(pool, parsed.data);
    return res.status(201).json({ user });
  } catch (error) {
    return handleError(res, error, 'Erro ao cadastrar usuário.');
  }
};

const putUser = async (req, res) => {
  const userId = parsePositiveId(req.params.id);
  if (!userId) return res.status(400).json({ erro: 'ID de usuário inválido.' });

  const parsed = updateUserSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  try {
    const payload = { ...parsed.data };
    if (!payload.password) delete payload.password;
    const user = await updateUser(pool, userId, payload, req.user.id);
    return res.json({ user });
  } catch (error) {
    return handleError(res, error, 'Erro ao atualizar usuário.');
  }
};

const patchUserStatus = async (req, res) => {
  const userId = parsePositiveId(req.params.id);
  if (!userId) return res.status(400).json({ erro: 'ID de usuário inválido.' });

  const parsed = statusSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: 'Informe o novo status (ativo/inativo).' });
  }

  try {
    const user = await updateUser(pool, userId, { active: parsed.data.active }, req.user.id);
    return res.json({ user });
  } catch (error) {
    return handleError(res, error, 'Erro ao alterar status do usuário.');
  }
};

const getDesks = async (req, res) => {
  try {
    const desks = await listDesks(pool);
    return res.json({ desks });
  } catch (error) {
    return handleError(res, error, 'Erro ao listar guichês.');
  }
};

const postDesk = async (req, res) => {
  const parsed = createDeskSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  try {
    const desk = await createDesk(pool, parsed.data);
    return res.status(201).json({ desk });
  } catch (error) {
    return handleError(res, error, 'Erro ao cadastrar guichê.');
  }
};

const putDesk = async (req, res) => {
  const deskId = parsePositiveId(req.params.id);
  if (!deskId) return res.status(400).json({ erro: 'ID de guichê inválido.' });

  const parsed = updateDeskSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  try {
    const desk = await updateDesk(pool, deskId, parsed.data);
    return res.json({ desk });
  } catch (error) {
    return handleError(res, error, 'Erro ao atualizar guichê.');
  }
};

const patchDeskStatus = async (req, res) => {
  const deskId = parsePositiveId(req.params.id);
  if (!deskId) return res.status(400).json({ erro: 'ID de guichê inválido.' });

  const parsed = statusSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: 'Informe o novo status do guichê.' });
  }

  try {
    const desk = await updateDesk(pool, deskId, { active: parsed.data.active });
    return res.json({ desk });
  } catch (error) {
    return handleError(res, error, 'Erro ao alterar status do guichê.');
  }
};

const getTicketTypes = async (req, res) => {
  try {
    const ticketTypes = await listTicketTypes(pool);
    return res.json({ ticketTypes });
  } catch (error) {
    return handleError(res, error, 'Erro ao listar tipos de senha.');
  }
};

const putTicketType = async (req, res) => {
  const parsed = updateTicketTypeSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  try {
    const ticketType = await updateTicketType(pool, req.params.code, parsed.data);
    return res.json({ ticketType });
  } catch (error) {
    return handleError(res, error, 'Erro ao atualizar tipo de senha.');
  }
};

const postDiscardPending = async (req, res) => {
  try {
    const result = await discardPendingTickets(pool, req.user.id);
    return res.json(result);
  } catch (error) {
    return handleError(res, error, 'Erro ao descartar senhas pendentes.');
  }
};

module.exports = {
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
};
