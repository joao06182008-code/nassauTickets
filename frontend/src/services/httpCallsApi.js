import { ApiError } from './ApiError.js';

// Em desenvolvimento, /api é encaminhado ao backend pelo proxy do vite.config.js.
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
const TIMEOUT_MS = 8000;

// fetch com limite de tempo: se o backend travar, o painel não fica esperando para sempre.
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

// Normaliza o objeto de chamada para aceitar tanto o contrato em inglês
// quanto possíveis chaves em português vindas do backend MySQL/Express.
function normalizeCall(raw) {
  if (!raw) return null;

  const status = raw.status ?? raw.estado;
  const attempt = raw.attempt ?? raw.tentativa ?? raw.chamadas;

  return {
    id: raw.id,
    number: raw.number ?? raw.codigo ?? raw.numero,
    type: raw.type ?? raw.tipo ?? raw.tipo_codigo,
    desk: raw.desk ?? raw.guiche ?? raw.guiche_numero,
    calledAt: raw.calledAt ?? raw.chamadoEm ?? raw.chamado_em,
    status,
    isRecall: Boolean(
      raw.isRecall ?? raw.recall ?? (status === 'CHAMADA_NOVAMENTE') ?? (attempt >= 2)
    ),
  };
}

// GET /api/calls?limit=5
// 200 -> {
//   "current": { "id": 42, "number": "261130-SG004", "type": "SG", "desk": 2, "calledAt": "2026-11-30T17:32:10.000Z", "isRecall": false },
//   "history": [ ...as chamadas anteriores, da mais nova para a mais antiga ]
// }
// "current" é null quando ainda não houve chamada no dia.
// Uma rechamada ("Chamar Novamente") traz isRecall: true ou status: 'CHAMADA_NOVAMENTE'.
// 5xx -> backend ou banco indisponível
export async function getCalls(limit) {
  const response = await request(`/calls?limit=${limit}`);
  if (!response.ok) throw new ApiError('UNAVAILABLE');

  const payload = await response.json();
  const data = payload?.dados ?? payload ?? {};
  const current = normalizeCall(data.current ?? null);
  const history = Array.isArray(data.history) ? data.history.map(normalizeCall).filter(Boolean) : [];
  return { current, history };
}

// GET /api/status   200 -> { "open": true }
// Devolve 'open' ou 'closed'. Se o backend não responder, lança UNAVAILABLE.
export async function getServiceStatus() {
  const response = await request('/status');
  if (!response.ok) throw new ApiError('UNAVAILABLE');

  const { open } = await response.json();
  return open ? 'open' : 'closed';
}
