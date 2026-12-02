import { ApiError } from './ApiError.js';
import { EMIT_COOLDOWN_SECONDS } from '../constants/ticketTypes.js';

// Store compartilhado entre Totem, Guiche e Painel no modo mock (localStorage).
// Permite testar todo o ciclo de vida da senha mesmo sem MySQL rodando.
const STORAGE_KEY = 'nassautickets:mock-store:v1';
const DESKS = [
  { id: 1, number: 1, label: 'Guichê 01', attendantId: null },
  { id: 2, number: 2, label: 'Guichê 02', attendantId: null },
  { id: 3, number: 3, label: 'Guichê 03', attendantId: null },
  { id: 4, number: 4, label: 'Guichê 04', attendantId: null },
];
const KEEP_CALLS = 20;

const two = (value) => String(value).padStart(2, '0');
let memoryStore = null;

export function getSimulationMode() {
  return new URLSearchParams(window.location.search).get('simular');
}

export function formatDay(date) {
  return `${two(date.getFullYear() % 100)}${two(date.getMonth() + 1)}${two(date.getDate())}`;
}

export function formatTicketNumber(date, type, sequence) {
  return `${formatDay(date)}-${type}${String(sequence).padStart(3, '0')}`;
}

function createEmptyState(day) {
  return {
    day,
    nextTicketId: 1,
    nextCallId: 1,
    counters: { SP: 0, SG: 0, SE: 0 },
    tickets: [],
    calls: [],
    lastCalledType: null,
    lastCallAt: 0,
    lastEmitAt: 0,
    manualDeskActive: false,
  };
}

function seedInitialState(state, now) {
  // Cria algumas chamadas anteriores para o painel nao abrir vazio.
  const pastTypes = ['SG', 'SP', 'SE', 'SG', 'SP'];
  pastTypes.forEach((type, index) => {
    const minutesAgo = (pastTypes.length - index) * 3;
    const at = new Date(now.getTime() - minutesAgo * 60000);
    state.counters[type] += 1;
    const number = formatTicketNumber(at, type, state.counters[type]);
    const desk = ((index % 3) + 1);
    const ticket = {
      id: state.nextTicketId++,
      number,
      type,
      status: 'ATENDIDA',
      desk,
      deskId: desk,
      attendantId: 1,
      callCount: 1,
      isRecall: false,
      issuedAt: new Date(at.getTime() - 120000).toISOString(),
      calledAt: at.toISOString(),
      startedAt: new Date(at.getTime() + 15000).toISOString(),
      finishedAt: new Date(at.getTime() + 90000).toISOString(),
    };
    state.tickets.push(ticket);
    state.calls.unshift({
      id: state.nextCallId++,
      number,
      type,
      desk,
      calledAt: at.toISOString(),
      status: 'CHAMADA',
      isRecall: false,
    });
    state.lastCalledType = type;
  });

  // Deixa tambem senhas iniciais na fila aguardando atendimento no guiche.
  const waitingTypes = ['SP', 'SE', 'SG', 'SG'];
  waitingTypes.forEach((type, index) => {
    const at = new Date(now.getTime() - (waitingTypes.length - index) * 20000);
    state.counters[type] += 1;
    state.tickets.push({
      id: state.nextTicketId++,
      number: formatTicketNumber(at, type, state.counters[type]),
      type,
      status: 'AGUARDANDO',
      desk: null,
      deskId: null,
      attendantId: null,
      callCount: 0,
      isRecall: false,
      issuedAt: at.toISOString(),
      calledAt: null,
      startedAt: null,
      finishedAt: null,
    });
  });

  state.calls = state.calls.slice(0, KEEP_CALLS);
  state.lastCallAt = now.getTime();
}

export function loadMockState() {
  const now = new Date();
  const day = formatDay(now);

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.day === day) {
      memoryStore = saved;
      return saved;
    }
  } catch {
    // Segue com memoria caso o localStorage esteja bloqueado.
  }

  if (memoryStore && memoryStore.day === day) return memoryStore;

  const fresh = createEmptyState(day);
  seedInitialState(fresh, now);
  saveMockState(fresh);
  return fresh;
}

export function saveMockState(state) {
  memoryStore = state;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Sem localStorage a persistencia fica em memoria.
  }
}

export function getMockDesks() {
  return DESKS;
}

export function mockEmitTicket(type) {
  const state = loadMockState();
  const now = new Date();
  const elapsedMs = now.getTime() - (state.lastEmitAt || 0);
  const cooldownMs = EMIT_COOLDOWN_SECONDS * 1000;

  if (state.lastEmitAt && elapsedMs < cooldownMs) {
    const retryAfter = Math.ceil((cooldownMs - elapsedMs) / 1000);
    throw new ApiError('RATE_LIMITED', {
      message: `Aguarde ${retryAfter}s antes de emitir outra senha.`,
      retryAfter,
    });
  }

  if (!Object.hasOwn(state.counters, type)) {
    throw new Error(`Tipo de senha inválido: ${type}`);
  }

  state.counters[type] += 1;
  state.lastEmitAt = now.getTime();

  const ticket = {
    id: state.nextTicketId++,
    number: formatTicketNumber(now, type, state.counters[type]),
    type,
    status: 'AGUARDANDO',
    desk: null,
    deskId: null,
    attendantId: null,
    callCount: 0,
    isRecall: false,
    issuedAt: now.toISOString(),
    calledAt: null,
    startedAt: null,
    finishedAt: null,
  };

  state.tickets.push(ticket);
  saveMockState(state);
  return ticket;
}

export function getMockQueueSummary(state) {
  const summary = { SP: 0, SE: 0, SG: 0, total: 0 };
  for (const ticket of state.tickets) {
    if (ticket.status === 'AGUARDANDO' || ticket.status === 'EMITIDA') {
      summary[ticket.type] += 1;
      summary.total += 1;
    }
  }
  return summary;
}

export function getMockActiveTicket(state, attendantId) {
  return (
    state.tickets.find(
      (ticket) =>
        ticket.attendantId === attendantId &&
        ['CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO'].includes(ticket.status)
    ) ?? null
  );
}

export function mockCallNextTicket(attendantId, deskId) {
  const state = loadMockState();
  const desk = DESKS.find((item) => item.id === Number(deskId));
  if (!desk) {
    throw new ApiError('BAD_REQUEST', { message: 'Guichê inválido.' });
  }

  if (getMockActiveTicket(state, attendantId)) {
    throw new ApiError('ACTIVE_TICKET_EXISTS', {
      message: 'Conclua ou marque como não compareceu a senha atual antes de chamar a próxima.',
    });
  }

  // Regra [SP] -> [SE|SG] -> [SP] -> [SE|SG]
  const order = state.lastCalledType === 'SP' ? ['SE', 'SG', 'SP'] : ['SP', 'SE', 'SG'];
  let chosen = null;

  for (const typeCode of order) {
    chosen = state.tickets.find(
      (ticket) =>
        (ticket.status === 'AGUARDANDO' || ticket.status === 'EMITIDA') &&
        ticket.type === typeCode
    );
    if (chosen) break;
  }

  if (!chosen) {
    throw new ApiError('QUEUE_EMPTY', { message: 'Não há senhas aguardando na fila.' });
  }

  const nowIso = new Date().toISOString();
  chosen.status = 'CHAMADA';
  chosen.desk = desk.number;
  chosen.deskId = desk.id;
  chosen.attendantId = attendantId;
  chosen.callCount = 1;
  chosen.isRecall = false;
  chosen.calledAt = nowIso;

  state.lastCalledType = chosen.type;
  state.lastCallAt = Date.now();
  state.manualDeskActive = true;
  state.calls = [
    {
      id: state.nextCallId++,
      number: chosen.number,
      type: chosen.type,
      desk: desk.number,
      calledAt: nowIso,
      status: 'CHAMADA',
      isRecall: false,
    },
    ...state.calls,
  ].slice(0, KEEP_CALLS);

  saveMockState(state);
  return chosen;
}

export function mockTransitionTicket(ticketId, attendantId, action) {
  const state = loadMockState();
  const ticket = state.tickets.find((item) => item.id === Number(ticketId));
  if (!ticket) throw new ApiError('BAD_REQUEST', { message: 'Senha não encontrada.' });
  if (ticket.attendantId !== attendantId) {
    throw new ApiError('FORBIDDEN', { message: 'Esta senha pertence a outro atendente.' });
  }

  const nowIso = new Date().toISOString();

  if (action === 'recall') {
    if (ticket.status !== 'CHAMADA') {
      throw new ApiError('CONFLICT', { message: 'Só é possível rechamar uma senha na primeira chamada.' });
    }
    ticket.status = 'CHAMADA_NOVAMENTE';
    ticket.callCount = 2;
    ticket.isRecall = true;
    ticket.calledAt = nowIso;

    state.lastCallAt = Date.now();
    state.manualDeskActive = true;
    state.calls = [
      {
        id: state.nextCallId++,
        number: ticket.number,
        type: ticket.type,
        desk: ticket.desk,
        calledAt: nowIso,
        status: 'CHAMADA_NOVAMENTE',
        isRecall: true,
      },
      ...state.calls,
    ].slice(0, KEEP_CALLS);
  } else if (action === 'start') {
    if (!['CHAMADA', 'CHAMADA_NOVAMENTE'].includes(ticket.status)) {
      throw new ApiError('CONFLICT', { message: 'Estado inválido para iniciar atendimento.' });
    }
    ticket.status = 'EM_ATENDIMENTO';
    ticket.startedAt = nowIso;
  } else if (action === 'finish') {
    if (ticket.status !== 'EM_ATENDIMENTO') {
      throw new ApiError('CONFLICT', { message: 'Inicie o atendimento antes de finalizar.' });
    }
    ticket.status = 'ATENDIDA';
    ticket.finishedAt = nowIso;
  } else if (action === 'noShow') {
    if (ticket.status !== 'CHAMADA_NOVAMENTE') {
      throw new ApiError('CONFLICT', {
        message: 'A senha só pode ser marcada como não compareceu após a segunda chamada.',
      });
    }
    ticket.status = 'NAO_COMPARECEU';
    ticket.finishedAt = nowIso;
  }

  saveMockState(state);
  return ticket;
}

export function mockAutoStepPainel(mode) {
  const state = loadMockState();
  const interval = mode === 'rapido' ? 4000 : 10000;

  // Se o atendente ja operou o guiche manualmente recentemente, o painel segue o guiche real.
  if (state.manualDeskActive) return state;

  if (Date.now() - state.lastCallAt < interval) return state;

  const current = state.calls[0];
  const recallChance = mode === 'rechamada' ? 0.55 : 0.2;
  const shouldRecall = Boolean(current && !current.isRecall && Math.random() < recallChance);
  const now = new Date();

  if (shouldRecall) {
    state.calls = [
      {
        ...current,
        id: state.nextCallId++,
        calledAt: now.toISOString(),
        status: 'CHAMADA_NOVAMENTE',
        isRecall: true,
      },
      ...state.calls,
    ].slice(0, KEEP_CALLS);
  } else {
    const roll = Math.random();
    const type = roll < 0.25 ? 'SP' : roll < 0.75 ? 'SG' : 'SE';
    state.counters[type] += 1;
    const desk = DESKS[Math.floor(Math.random() * 3)].number;
    state.calls = [
      {
        id: state.nextCallId++,
        number: formatTicketNumber(now, type, state.counters[type]),
        type,
        desk,
        calledAt: now.toISOString(),
        status: 'CHAMADA',
        isRecall: false,
      },
      ...state.calls,
    ].slice(0, KEEP_CALLS);
  }

  state.lastCallAt = now.getTime();
  saveMockState(state);
  return state;
}
