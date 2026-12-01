import { ApiError } from './ApiError.js';

// Em desenvolvimento, /api é encaminhado ao backend pelo proxy do vite.config.js.
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
const TIMEOUT_MS = 8000;

// fetch com limite de tempo: se o backend travar, o totem não fica esperando para sempre.
async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${BASE_URL}${path}`, { ...options, signal: controller.signal });
  } catch {
    throw new ApiError('UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }
}

// POST /api/tickets   corpo: { "type": "SG" }
// 201 -> { "number": "261130-SG001", "type": "SG", "issuedAt": "2026-11-30T17:32:10.000Z" }
// 403 -> fora do expediente
// 5xx -> backend ou banco indisponível
export async function emitTicket(type) {
  const response = await request('/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type }),
  });

  if (response.status === 403) throw new ApiError('CLOSED');
  if (!response.ok) throw new ApiError('UNAVAILABLE');

  return response.json();
}

// GET /api/status   200 -> { "open": true }
// Devolve 'open' ou 'closed'. Se o backend não responder, lança UNAVAILABLE.
export async function getServiceStatus() {
  const response = await request('/status');
  if (!response.ok) throw new ApiError('UNAVAILABLE');

  const { open } = await response.json();
  return open ? 'open' : 'closed';
}
