import { ApiError } from './ApiError.js';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
const TIMEOUT_MS = 8000;
const AUTH_STORAGE_KEY = 'nassautickets:auth';

export function getStoredAuth() {
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth) {
  try {
    if (!auth) {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    }
  } catch {
    // sessionStorage indisponivel: segue apenas em memoria na sessao atual.
  }
}

function mapHttpError(status, payload) {
  const message = payload?.erro || payload?.message || 'Erro ao comunicar com o servidor.';
  const code = payload?.code;

  if (status === 429 || code === 'RATE_LIMITED') {
    return new ApiError('RATE_LIMITED', {
      message,
      retryAfter: Number(payload?.retryAfter || 8),
      status,
    });
  }
  if (status === 401) {
    return new ApiError(code === 'INVALID_CREDENTIALS' ? 'INVALID_CREDENTIALS' : 'UNAUTHORIZED', {
      message,
      status,
    });
  }
  if (status === 403) {
    return new ApiError(code === 'CLOSED' ? 'CLOSED' : 'FORBIDDEN', { message, status });
  }
  if (status === 404 && code === 'QUEUE_EMPTY') {
    return new ApiError('QUEUE_EMPTY', { message, status });
  }
  if (status === 409) {
    return new ApiError(code || 'CONFLICT', { message, status });
  }
  if (status >= 400 && status < 500) {
    return new ApiError(code || 'BAD_REQUEST', { message, status });
  }
  return new ApiError('UNAVAILABLE', { message, status });
}

export async function requestJson(path, { method = 'GET', body, headers = {}, auth = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  const requestHeaders = { ...headers };
  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }
  if (auth) {
    const session = getStoredAuth();
    if (session?.token) {
      requestHeaders.Authorization = `Bearer ${session.token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timer);
    throw new ApiError('UNAVAILABLE', { message: 'Servidor indisponível.' });
  } finally {
    clearTimeout(timer);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw mapHttpError(response.status, payload);
  }

  return payload;
}
