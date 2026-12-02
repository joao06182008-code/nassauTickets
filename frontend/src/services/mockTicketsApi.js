import { ApiError } from './ApiError.js';
import { getSimulationMode, mockEmitTicket } from './mockStore.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function emitTicket(type) {
  const mode = getSimulationMode();
  await wait(mode === 'lento' ? 3000 : 450);

  if (mode === 'fechado') throw new ApiError('CLOSED');
  if (mode === 'erro' || mode === 'offline') throw new ApiError('UNAVAILABLE');
  if (mode === 'limite') {
    throw new ApiError('RATE_LIMITED', {
      message: 'Aguarde alguns segundos antes de emitir outra senha.',
      retryAfter: 8,
    });
  }

  return mockEmitTicket(type);
}

export async function getServiceStatus() {
  const mode = getSimulationMode();
  await wait(150);

  if (mode === 'offline') throw new ApiError('UNAVAILABLE');
  return mode === 'fechado' ? 'closed' : 'open';
}
