import { ApiError } from './ApiError.js';
import { getStoredAuth } from './httpClient.js';
import {
  formatIsoDate,
  getMockDesks,
  getMockUsers,
  loadMockState,
  mockDiscardPending,
  saveMockState,
} from './mockStore.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function requireManager() {
  const session = getStoredAuth();
  if (!session?.user?.id) {
    throw new ApiError('UNAUTHORIZED', { message: 'Sessão expirada. Faça login novamente.' });
  }
  if (session.user.role !== 'GESTOR') {
    throw new ApiError('FORBIDDEN', { message: 'Acesso restrito ao perfil Gestor.' });
  }
  return session.user;
}

function sanitizeUser(user) {
  const { password: _ignored, ...safe } = user;
  return { ...safe };
}

export async function listUsers() {
  await wait(120);
  requireManager();
  return getMockUsers().sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
}

export async function createUser({ name, registration, email, password, role = 'ATENDENTE' }) {
  await wait(180);
  requireManager();
  const state = loadMockState();

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanReg = String(registration || '').trim();
  const cleanName = String(name || '').trim();

  if (cleanName.length < 2) {
    throw new ApiError('BAD_REQUEST', { message: 'Informe o nome completo.' });
  }
  if (!cleanReg) {
    throw new ApiError('BAD_REQUEST', { message: 'Informe a matrícula.' });
  }
  if (!cleanEmail.includes('@')) {
    throw new ApiError('BAD_REQUEST', { message: 'Informe um e-mail válido.' });
  }
  if (!password || password.length < 6) {
    throw new ApiError('BAD_REQUEST', { message: 'A senha deve ter pelo menos 6 caracteres.' });
  }

  if (state.users.some((u) => u.registration === cleanReg)) {
    throw new ApiError('DUPLICATE_REGISTRATION', {
      message: 'Já existe um usuário cadastrado com esta matrícula.',
    });
  }
  if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new ApiError('DUPLICATE_EMAIL', {
      message: 'Já existe um usuário cadastrado com este e-mail.',
    });
  }

  const created = {
    id: state.nextUserId++,
    name: cleanName,
    registration: cleanReg,
    email: cleanEmail,
    password,
    role: role === 'GESTOR' ? 'GESTOR' : 'ATENDENTE',
    active: true,
    createdAt: new Date().toISOString(),
  };

  state.users.push(created);
  saveMockState(state);
  return sanitizeUser(created);
}

export async function updateUser(userId, payload) {
  await wait(160);
  const actor = requireManager();
  const state = loadMockState();
  const target = state.users.find((u) => u.id === Number(userId));
  if (!target) {
    throw new ApiError('USER_NOT_FOUND', { message: 'Usuário não encontrado.' });
  }

  const nextActive = payload.active !== undefined ? Boolean(payload.active) : target.active;
  const nextRole = payload.role !== undefined ? payload.role : target.role;
  const nextEmail = payload.email !== undefined ? String(payload.email).trim().toLowerCase() : target.email;
  const nextReg = payload.registration !== undefined ? String(payload.registration).trim() : target.registration;
  const nextName = payload.name !== undefined ? String(payload.name).trim() : target.name;

  if (actor.id === target.id && !nextActive) {
    throw new ApiError('SELF_DEACTIVATE', { message: 'Você não pode desativar o próprio usuário.' });
  }

  const losingManager = target.role === 'GESTOR' && (nextRole !== 'GESTOR' || !nextActive);
  if (losingManager) {
    const otherManagers = state.users.filter((u) => u.id !== target.id && u.role === 'GESTOR' && u.active);
    if (otherManagers.length === 0) {
      throw new ApiError('LAST_MANAGER', {
        message: 'O sistema precisa manter pelo menos um gestor ativo.',
      });
    }
  }

  if (state.users.some((u) => u.id !== target.id && u.registration === nextReg)) {
    throw new ApiError('DUPLICATE_REGISTRATION', {
      message: 'Já existe um usuário cadastrado com esta matrícula.',
    });
  }
  if (state.users.some((u) => u.id !== target.id && u.email.toLowerCase() === nextEmail)) {
    throw new ApiError('DUPLICATE_EMAIL', {
      message: 'Já existe um usuário cadastrado com este e-mail.',
    });
  }

  target.name = nextName;
  target.registration = nextReg;
  target.email = nextEmail;
  target.role = nextRole;
  target.active = nextActive;
  if (payload.password) {
    target.password = payload.password;
  }

  saveMockState(state);
  return sanitizeUser(target);
}

export async function setUserStatus(userId, active) {
  return updateUser(userId, { active });
}

export async function listDesks() {
  await wait(120);
  requireManager();
  return getMockDesks({ includeInactive: true });
}

export async function createDesk({ number, label }) {
  await wait(160);
  requireManager();
  const state = loadMockState();
  const numeric = Number(number);
  const cleanLabel = String(label || '').trim();

  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 99) {
    throw new ApiError('BAD_REQUEST', { message: 'Informe um número de guichê entre 1 e 99.' });
  }
  if (cleanLabel.length < 2) {
    throw new ApiError('BAD_REQUEST', { message: 'Informe a descrição do guichê.' });
  }
  if (state.desks.some((d) => d.number === numeric)) {
    throw new ApiError('DUPLICATE_DESK', {
      message: `Já existe um guichê cadastrado com o número ${numeric}.`,
    });
  }

  const created = {
    id: state.nextDeskId++,
    number: numeric,
    label: cleanLabel,
    active: true,
    attendantId: null,
  };
  state.desks.push(created);
  saveMockState(state);
  return { ...created, attendantName: null };
}

export async function updateDesk(deskId, payload) {
  await wait(160);
  requireManager();
  const state = loadMockState();
  const target = state.desks.find((d) => d.id === Number(deskId));
  if (!target) {
    throw new ApiError('DESK_NOT_FOUND', { message: 'Guichê não encontrado.' });
  }

  const nextNumber = payload.number !== undefined ? Number(payload.number) : target.number;
  const nextLabel = payload.label !== undefined ? String(payload.label).trim() : target.label;
  const nextActive = payload.active !== undefined ? Boolean(payload.active) : target.active;

  if (!nextActive) {
    const today = formatIsoDate(new Date());
    const inUse = state.tickets.some(
      (ticket) =>
        ticket.deskId === target.id &&
        ticket.referenceDate === today &&
        ['CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO'].includes(ticket.status)
    );
    if (inUse) {
      throw new ApiError('DESK_IN_USE', {
        message: 'Não é possível desativar um guichê com atendimento em andamento.',
      });
    }
  }

  if (state.desks.some((d) => d.id !== target.id && d.number === nextNumber)) {
    throw new ApiError('DUPLICATE_DESK', {
      message: `Já existe um guichê cadastrado com o número ${nextNumber}.`,
    });
  }

  target.number = nextNumber;
  target.label = nextLabel;
  target.active = nextActive;
  if (!nextActive) {
    target.attendantId = null;
  }

  saveMockState(state);
  const attendant = state.users.find((u) => u.id === target.attendantId);
  return { ...target, attendantName: attendant?.name || null };
}

export async function setDeskStatus(deskId, active) {
  return updateDesk(deskId, { active });
}

export async function listTicketTypes() {
  await wait(100);
  requireManager();
  const state = loadMockState();
  return [...state.ticketTypes].sort((a, b) => b.priorityWeight - a.priorityWeight);
}

export async function updateTicketType(code, { label, description }) {
  await wait(150);
  requireManager();
  const state = loadMockState();
  const target = state.ticketTypes.find((item) => item.code === String(code).toUpperCase());
  if (!target) {
    throw new ApiError('TICKET_TYPE_NOT_FOUND', { message: 'Tipo de senha não encontrado.' });
  }
  target.label = String(label || '').trim();
  target.description = String(description || '').trim();
  saveMockState(state);
  return { ...target };
}

export async function discardPendingTickets() {
  await wait(180);
  const actor = requireManager();
  return mockDiscardPending(actor.id);
}
