import { getStoredAuth, requestJson, saveStoredAuth } from './httpClient.js';

export async function login(credentials) {
  const session = await requestJson('/auth/login', {
    method: 'POST',
    body: credentials,
  });
  saveStoredAuth(session);
  return session;
}

export async function getSession() {
  const stored = getStoredAuth();
  if (!stored?.token) return null;

  try {
    const profile = await requestJson('/auth/me', { auth: true });
    const next = { ...stored, ...profile };
    saveStoredAuth(next);
    return next;
  } catch (error) {
    if (error.code === 'UNAUTHORIZED') {
      saveStoredAuth(null);
      return null;
    }
    throw error;
  }
}

export function logout() {
  const stored = getStoredAuth();
  if (stored?.token) {
    // Revoga o token no servidor (best-effort) antes de limpar a sessao local.
    requestJson('/auth/logout', { method: 'POST', auth: true }).catch(() => {});
  }
  saveStoredAuth(null);
}
