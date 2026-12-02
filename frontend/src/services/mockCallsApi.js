import { ApiError } from './ApiError.js';
import { getSimulationMode, mockAutoStepPainel } from './mockStore.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getCalls(limit) {
  const mode = getSimulationMode();
  await wait(mode === 'lento' ? 3000 : 120);

  if (mode === 'offline') throw new ApiError('UNAVAILABLE');
  if (mode === 'vazio') return { current: null, history: [] };

  const state = mockAutoStepPainel(mode);
  return {
    current: state.calls[0] ?? null,
    history: state.calls.slice(1, limit + 1),
  };
}

export async function getServiceStatus() {
  const mode = getSimulationMode();
  await wait(120);

  if (mode === 'offline') throw new ApiError('UNAVAILABLE');
  return mode === 'fechado' ? 'closed' : 'open';
}
