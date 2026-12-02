import { requestJson } from './httpClient.js';

export async function getSummaryReport({ mode = 'daily', date, month, type, status } = {}) {
  const params = new URLSearchParams();
  params.set('mode', mode);
  if (mode === 'daily' && date) params.set('date', date);
  if (mode === 'monthly' && month) params.set('month', month);
  if (type) params.set('type', type);
  if (status) params.set('status', status);

  return requestJson(`/reports/summary?${params.toString()}`, { auth: true });
}
