import { ApiError } from './ApiError.js';
import { getStoredAuth } from './httpClient.js';
import {
  getMockActiveTicket,
  getMockQueueSummary,
  loadMockState,
  mockCallNextTicket,
  mockTransitionTicket,
} from './mockStore.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function requireMockUser() {
  const session = getStoredAuth();
  if (!session?.user?.id) {
    throw new ApiError('UNAUTHORIZED', { message: 'Sessão expirada. Faça login novamente.' });
  }
  return session.user;
}

function buildState(attendantId) {
  const state = loadMockState();
  return {
    activeTicket: getMockActiveTicket(state, attendantId),
    queueSummary: getMockQueueSummary(state),
  };
}

export async function getDeskState() {
  await wait(120);
  const user = requireMockUser();
  return buildState(user.id);
}

export async function callNextTicket(deskId) {
  await wait(180);
  const user = requireMockUser();
  const ticket = mockCallNextTicket(user.id, deskId);
  return { ticket, ...buildState(user.id) };
}

function createMockAction(action) {
  return async (ticketId) => {
    await wait(150);
    const user = requireMockUser();
    const ticket = mockTransitionTicket(ticketId, user.id, action);
    return { ticket, ...buildState(user.id) };
  };
}

export const recallTicket = createMockAction('recall');
export const startService = createMockAction('start');
export const finishService = createMockAction('finish');
export const markNoShow = createMockAction('noShow');
