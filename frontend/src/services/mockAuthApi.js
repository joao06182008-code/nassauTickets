import { ApiError } from './ApiError.js';
import { getStoredAuth, saveStoredAuth } from './httpClient.js';
import {
  findMockUserById,
  findMockUserForLogin,
  getMockDesks,
} from './mockStore.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function login({ identifier, password }) {
  await wait(250);
  const user = findMockUserForLogin(identifier, password);

  if (!user) {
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
  if (!stored?.token || !stored?.user?.id) return null;

  const user = findMockUserById(stored.user.id);
  if (!user) {
    saveStoredAuth(null);
    return null;
  }

  const next = { ...stored, user, desks: getMockDesks() };
  saveStoredAuth(next);
  return next;
}

export function logout() {
  saveStoredAuth(null);
}
