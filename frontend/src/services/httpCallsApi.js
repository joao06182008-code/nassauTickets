import { requestJson } from './httpClient.js';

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

export async function getCalls(limit) {
  const payload = await requestJson(`/calls?limit=${limit}`);
  const data = payload?.dados ?? payload ?? {};
  const current = normalizeCall(data.current ?? null);
  const history = Array.isArray(data.history) ? data.history.map(normalizeCall).filter(Boolean) : [];
  return { current, history };
}

export async function getServiceStatus() {
  const { open } = await requestJson('/status');
  return open ? 'open' : 'closed';
}
