import { ApiError } from './ApiError.js';
import { getStoredAuth, saveStoredAuth } from './httpClient.js';
import { getMockDesks } from './mockStore.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const DEMO_USERS = [
  {
    id: 1,
    name: 'Atendente Guichê',
    registration: '1001',
    email: 'atendente@nassautickets.com',
    role: 'ATENDENTE',
  },
  {
    id: 2,
    name: 'Gestor Laboratório',
    registration: '1000',
    email: 'gestor@nassautickets.com',
    role: 'GESTOR',
  },
];

export async function login({ identifier, password }) {
  await wait(250);
  const cleanId = String(identifier ?? '').trim().toLowerCase();
  const user = DEMO_USERS.find(
    (item) => item.email === cleanId || item.registration === cleanId
  );

  if (!user || password !== '123456') {
    throw new ApiError('INVALID_CREDENTIALS', {
      message: 'E-mail/matrícula ou senha inválidos.',
    });
  }

  const session = {
    token: `mock-token-${user.id}`,
    user,
    desks: getMockDesks(),
  };
  saveStoredAuth(session);
  return session;
}

export async function getSession() {
  const stored = getStoredAuth();
  if (!stored?.token || !stored?.user) return null;
  return { ...stored, desks: getMockDesks() };
}

export function logout() {
  saveStoredAuth(null);
}
