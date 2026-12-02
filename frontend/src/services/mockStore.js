import { ApiError } from './ApiError.js';
import { EMIT_COOLDOWN_SECONDS, TICKET_TYPES } from '../constants/ticketTypes.js';

// Store compartilhado entre Totem, Guiche, Painel, Cadastros e Relatorios no modo mock (localStorage).
// Permite testar todo o ciclo de vida da senha, cadastros e relatorios mesmo sem backend rodando.
const STORAGE_KEY = 'nassautickets:mock-store:v2';
const KEEP_CALLS = 20;

const INITIAL_USERS = [
  {
    id: 1,
    name: 'Atendente Guichê',
    registration: '1001',
    email: 'atendente@nassautickets.com',
    password: '123456',
    role: 'ATENDENTE',
    active: true,
    createdAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 2,
    name: 'Gestor Laboratório',
    registration: '1000',
    email: 'gestor@nassautickets.com',
    password: '123456',
    role: 'GESTOR',
    active: true,
    createdAt: '2026-11-01T10:00:00.000Z',
  },
];

const INITIAL_DESKS = [
  { id: 1, number: 1, label: 'Guichê 01', active: true, attendantId: null },
  { id: 2, number: 2, label: 'Guichê 02', active: true, attendantId: null },
  { id: 3, number: 3, label: 'Guichê 03', active: true, attendantId: null },
  { id: 4, number: 4, label: 'Guichê 04', active: true, attendantId: null },
];

const INITIAL_TICKET_TYPES = TICKET_TYPES.map((item, idx) => ({
  code: item.code,
  label: item.label,
  description: item.description,
  priorityWeight: item.code === 'SP' ? 3 : item.code === 'SE' ? 2 : 1 - idx * 0,
}));

const two = (value) => String(value).padStart(2, '0');
let memoryStore = null;

export function getSimulationMode() {
  return new URLSearchParams(window.location.search).get('simular');
}

export function formatIsoDate(date) {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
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
    nextAuditId: 1,
    nextUserId: 3,
    nextDeskId: 5,
    counters: { SP: 0, SG: 0, SE: 0 },
    users: INITIAL_USERS.map((item) => ({ ...item })),
    desks: INITIAL_DESKS.map((item) => ({ ...item })),
    ticketTypes: INITIAL_TICKET_TYPES.map((item) => ({ ...item })),
    tickets: [],
    calls: [],
    audit: [],
    lastCalledType: null,
    lastCallAt: 0,
    lastEmitAt: 0,
    manualDeskActive: false,
  };
}

function pushAudit(state, { ticketId, ticketNumber, ticketType, event, desk = null, attendantId = null, occurredAt }) {
  state.audit.unshift({
    id: state.nextAuditId++,
    ticketId,
    ticketNumber,
    ticketType,
    event,
    desk,
    attendantId,
    occurredAt: occurredAt || new Date().toISOString(),
  });
}

function seedHistoricalDays(state, now) {
  // Popula alguns dias anteriores do mesmo mes para que o relatorio mensal tenha dados realistas.
  const currentDayOfMonth = now.getDate();
  const daysToSeed = Math.min(4, currentDayOfMonth - 1);

  for (let offset = daysToSeed; offset >= 1; offset -= 1) {
    const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 8, 30, 0, 0);
    const refDate = formatIsoDate(baseDate);
    const dayCounters = { SP: 0, SE: 0, SG: 0 };
    const pattern = ['SP', 'SG', 'SE', 'SP', 'SG', 'SG', 'SE', 'SP'];

    pattern.forEach((type, idx) => {
      dayCounters[type] += 1;
      const issued = new Date(baseDate.getTime() + idx * 35 * 60000);
      const waitSec = 95 + idx * 25;
      const called = new Date(issued.getTime() + waitSec * 1000);
      const isNoShow = idx === 5 && offset % 2 === 0;
      const number = formatTicketNumber(issued, type, dayCounters[type]);
      const deskNumber = (idx % 3) + 1;
      const attendantId = idx % 3 === 0 ? 2 : 1;
      const ticketId = state.nextTicketId++;

      if (isNoShow) {
        const secondCall = new Date(called.getTime() + 60 * 1000);
        const finished = new Date(secondCall.getTime() + 45 * 1000);
        state.tickets.push({
          id: ticketId,
          number,
          type,
          referenceDate: refDate,
          status: 'NAO_COMPARECEU',
          desk: deskNumber,
          deskId: deskNumber,
          attendantId,
          callCount: 2,
          isRecall: true,
          issuedAt: issued.toISOString(),
          firstCalledAt: called.toISOString(),
          secondCalledAt: secondCall.toISOString(),
          calledAt: secondCall.toISOString(),
          startedAt: null,
          finishedAt: finished.toISOString(),
        });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'EMISSAO', occurredAt: issued.toISOString() });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'CHAMADA', desk: deskNumber, attendantId, occurredAt: called.toISOString() });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'CHAMADA_NOVAMENTE', desk: deskNumber, attendantId, occurredAt: secondCall.toISOString() });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'NAO_COMPARECEU', desk: deskNumber, attendantId, occurredAt: finished.toISOString() });
      } else {
        const started = new Date(called.getTime() + 20 * 1000);
        const serviceSec = type === 'SE' ? 110 : type === 'SP' ? 240 : 185;
        const finished = new Date(started.getTime() + (serviceSec + idx * 15) * 1000);
        state.tickets.push({
          id: ticketId,
          number,
          type,
          referenceDate: refDate,
          status: 'ATENDIDA',
          desk: deskNumber,
          deskId: deskNumber,
          attendantId,
          callCount: 1,
          isRecall: false,
          issuedAt: issued.toISOString(),
          firstCalledAt: called.toISOString(),
          secondCalledAt: null,
          calledAt: called.toISOString(),
          startedAt: started.toISOString(),
          finishedAt: finished.toISOString(),
        });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'EMISSAO', occurredAt: issued.toISOString() });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'CHAMADA', desk: deskNumber, attendantId, occurredAt: called.toISOString() });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'INICIO_ATENDIMENTO', desk: deskNumber, attendantId, occurredAt: started.toISOString() });
        pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'FINALIZACAO', desk: deskNumber, attendantId, occurredAt: finished.toISOString() });
      }
    });
  }
}

function seedInitialState(state, now) {
  seedHistoricalDays(state, now);

  const todayRef = formatIsoDate(now);
  // Cria algumas chamadas anteriores do dia para o painel e o relatorio diario nao abrirem vazios.
  const pastTypes = ['SG', 'SP', 'SE', 'SG', 'SP'];
  pastTypes.forEach((type, index) => {
    const minutesAgo = (pastTypes.length - index) * 4;
    const at = new Date(now.getTime() - minutesAgo * 60000);
    state.counters[type] += 1;
    const number = formatTicketNumber(at, type, state.counters[type]);
    const desk = (index % 3) + 1;
    const attendantId = index % 2 === 0 ? 1 : 2;
    const issuedAt = new Date(at.getTime() - 120000).toISOString();
    const calledAt = at.toISOString();
    const startedAt = new Date(at.getTime() + 18000).toISOString();
    const finishedAt = new Date(at.getTime() + (type === 'SE' ? 95000 : 165000)).toISOString();
    const ticketId = state.nextTicketId++;

    const ticket = {
      id: ticketId,
      number,
      type,
      referenceDate: todayRef,
      status: 'ATENDIDA',
      desk,
      deskId: desk,
      attendantId,
      callCount: 1,
      isRecall: false,
      issuedAt,
      firstCalledAt: calledAt,
      secondCalledAt: null,
      calledAt,
      startedAt,
      finishedAt,
    };
    state.tickets.push(ticket);
    state.calls.unshift({
      id: state.nextCallId++,
      number,
      type,
      desk,
      calledAt,
      status: 'CHAMADA',
      isRecall: false,
    });
    pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'EMISSAO', occurredAt: issuedAt });
    pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'CHAMADA', desk, attendantId, occurredAt: calledAt });
    pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'INICIO_ATENDIMENTO', desk, attendantId, occurredAt: startedAt });
    pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'FINALIZACAO', desk, attendantId, occurredAt: finishedAt });
    state.lastCalledType = type;
  });

  // Registra 1 abandono no dia para ilustrar taxa de nao comparecimento (~5%-10%).
  state.counters.SG += 1;
  const noShowBase = new Date(now.getTime() - 3 * 60000);
  const noShowNumber = formatTicketNumber(noShowBase, 'SG', state.counters.SG);
  const noShowId = state.nextTicketId++;
  const nsIssued = new Date(noShowBase.getTime() - 150000).toISOString();
  const nsFirst = new Date(noShowBase.getTime() - 60000).toISOString();
  const nsSecond = new Date(noShowBase.getTime() - 20000).toISOString();
  const nsEnd = noShowBase.toISOString();
  state.tickets.push({
    id: noShowId,
    number: noShowNumber,
    type: 'SG',
    referenceDate: todayRef,
    status: 'NAO_COMPARECEU',
    desk: 2,
    deskId: 2,
    attendantId: 1,
    callCount: 2,
    isRecall: true,
    issuedAt: nsIssued,
    firstCalledAt: nsFirst,
    secondCalledAt: nsSecond,
    calledAt: nsSecond,
    startedAt: null,
    finishedAt: nsEnd,
  });
  pushAudit(state, { ticketId: noShowId, ticketNumber: noShowNumber, ticketType: 'SG', event: 'EMISSAO', occurredAt: nsIssued });
  pushAudit(state, { ticketId: noShowId, ticketNumber: noShowNumber, ticketType: 'SG', event: 'CHAMADA', desk: 2, attendantId: 1, occurredAt: nsFirst });
  pushAudit(state, { ticketId: noShowId, ticketNumber: noShowNumber, ticketType: 'SG', event: 'CHAMADA_NOVAMENTE', desk: 2, attendantId: 1, occurredAt: nsSecond });
  pushAudit(state, { ticketId: noShowId, ticketNumber: noShowNumber, ticketType: 'SG', event: 'NAO_COMPARECEU', desk: 2, attendantId: 1, occurredAt: nsEnd });

  // Deixa tambem senhas iniciais na fila aguardando atendimento no guiche.
  const waitingTypes = ['SP', 'SE', 'SG', 'SG'];
  waitingTypes.forEach((type, index) => {
    const at = new Date(now.getTime() - (waitingTypes.length - index) * 20000);
    state.counters[type] += 1;
    const number = formatTicketNumber(at, type, state.counters[type]);
    const ticketId = state.nextTicketId++;
    state.tickets.push({
      id: ticketId,
      number,
      type,
      referenceDate: todayRef,
      status: 'AGUARDANDO',
      desk: null,
      deskId: null,
      attendantId: null,
      callCount: 0,
      isRecall: false,
      issuedAt: at.toISOString(),
      firstCalledAt: null,
      secondCalledAt: null,
      calledAt: null,
      startedAt: null,
      finishedAt: null,
    });
    pushAudit(state, { ticketId, ticketNumber: number, ticketType: type, event: 'EMISSAO', occurredAt: at.toISOString() });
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

export function getMockDesks({ includeInactive = false } = {}) {
  const state = loadMockState();
  const list = includeInactive ? state.desks : state.desks.filter((desk) => desk.active);
  return list
    .map((desk) => {
      const attendant = state.users.find((u) => u.id === desk.attendantId);
      return {
        ...desk,
        attendantName: attendant?.name || null,
      };
    })
    .sort((a, b) => a.number - b.number);
}

export function getMockUsers() {
  const state = loadMockState();
  return state.users.map(({ password: _ignored, ...safe }) => safe);
}

export function findMockUserForLogin(identifier, password) {
  const state = loadMockState();
  const cleanId = String(identifier ?? '').trim().toLowerCase();
  const user = state.users.find(
    (item) =>
      item.active &&
      (item.email.toLowerCase() === cleanId || String(item.registration).toLowerCase() === cleanId)
  );
  if (!user || user.password !== password) return null;
  const { password: _ignored, ...safe } = user;
  return safe;
}

export function findMockUserById(userId) {
  const state = loadMockState();
  const user = state.users.find((item) => item.id === Number(userId) && item.active);
  if (!user) return null;
  const { password: _ignored, ...safe } = user;
  return safe;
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
  const nowIso = now.toISOString();

  const ticket = {
    id: state.nextTicketId++,
    number: formatTicketNumber(now, type, state.counters[type]),
    type,
    referenceDate: formatIsoDate(now),
    status: 'AGUARDANDO',
    desk: null,
    deskId: null,
    attendantId: null,
    callCount: 0,
    isRecall: false,
    issuedAt: nowIso,
    firstCalledAt: null,
    secondCalledAt: null,
    calledAt: null,
    startedAt: null,
    finishedAt: null,
  };

  state.tickets.push(ticket);
  pushAudit(state, {
    ticketId: ticket.id,
    ticketNumber: ticket.number,
    ticketType: ticket.type,
    event: 'EMISSAO',
    occurredAt: nowIso,
  });
  saveMockState(state);
  return ticket;
}

export function getMockQueueSummary(state) {
  const todayRef = formatIsoDate(new Date());
  const summary = { SP: 0, SE: 0, SG: 0, total: 0 };
  for (const ticket of state.tickets) {
    if (
      ticket.referenceDate === todayRef &&
      (ticket.status === 'AGUARDANDO' || ticket.status === 'EMITIDA')
    ) {
      summary[ticket.type] += 1;
      summary.total += 1;
    }
  }
  return summary;
}

export function getMockActiveTicket(state, attendantId) {
  const todayRef = formatIsoDate(new Date());
  return (
    state.tickets.find(
      (ticket) =>
        ticket.referenceDate === todayRef &&
        ticket.attendantId === attendantId &&
        ['CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO'].includes(ticket.status)
    ) ?? null
  );
}

export function mockCallNextTicket(attendantId, deskId) {
  const state = loadMockState();
  const todayRef = formatIsoDate(new Date());
  const desk = state.desks.find((item) => item.id === Number(deskId) && item.active);
  if (!desk) {
    throw new ApiError('BAD_REQUEST', { message: 'Guichê inválido ou inativo.' });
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
        ticket.referenceDate === todayRef &&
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
  chosen.firstCalledAt = nowIso;
  chosen.calledAt = nowIso;
  desk.attendantId = attendantId;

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

  pushAudit(state, {
    ticketId: chosen.id,
    ticketNumber: chosen.number,
    ticketType: chosen.type,
    event: 'CHAMADA',
    desk: desk.number,
    attendantId,
    occurredAt: nowIso,
  });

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
    ticket.secondCalledAt = nowIso;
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
    pushAudit(state, {
      ticketId: ticket.id,
      ticketNumber: ticket.number,
      ticketType: ticket.type,
      event: 'CHAMADA_NOVAMENTE',
      desk: ticket.desk,
      attendantId,
      occurredAt: nowIso,
    });
  } else if (action === 'start') {
    if (!['CHAMADA', 'CHAMADA_NOVAMENTE'].includes(ticket.status)) {
      throw new ApiError('CONFLICT', { message: 'Estado inválido para iniciar atendimento.' });
    }
    ticket.status = 'EM_ATENDIMENTO';
    ticket.startedAt = nowIso;
    pushAudit(state, {
      ticketId: ticket.id,
      ticketNumber: ticket.number,
      ticketType: ticket.type,
      event: 'INICIO_ATENDIMENTO',
      desk: ticket.desk,
      attendantId,
      occurredAt: nowIso,
    });
  } else if (action === 'finish') {
    if (ticket.status !== 'EM_ATENDIMENTO') {
      throw new ApiError('CONFLICT', { message: 'Inicie o atendimento antes de finalizar.' });
    }
    ticket.status = 'ATENDIDA';
    ticket.finishedAt = nowIso;
    pushAudit(state, {
      ticketId: ticket.id,
      ticketNumber: ticket.number,
      ticketType: ticket.type,
      event: 'FINALIZACAO',
      desk: ticket.desk,
      attendantId,
      occurredAt: nowIso,
    });
  } else if (action === 'noShow') {
    if (ticket.status !== 'CHAMADA_NOVAMENTE') {
      throw new ApiError('CONFLICT', {
        message: 'A senha só pode ser marcada como não compareceu após a segunda chamada.',
      });
    }
    ticket.status = 'NAO_COMPARECEU';
    ticket.finishedAt = nowIso;
    pushAudit(state, {
      ticketId: ticket.id,
      ticketNumber: ticket.number,
      ticketType: ticket.type,
      event: 'NAO_COMPARECEU',
      desk: ticket.desk,
      attendantId,
      occurredAt: nowIso,
    });
  }

  saveMockState(state);
  return ticket;
}

export function mockDiscardPending(actorId) {
  const state = loadMockState();
  const nowIso = new Date().toISOString();
  let discardedCount = 0;

  for (const ticket of state.tickets) {
    if (ticket.status === 'EMITIDA' || ticket.status === 'AGUARDANDO') {
      ticket.status = 'DESCARTADA';
      ticket.finishedAt = nowIso;
      discardedCount += 1;
      pushAudit(state, {
        ticketId: ticket.id,
        ticketNumber: ticket.number,
        ticketType: ticket.type,
        event: 'DESCARTADA',
        attendantId: actorId,
        occurredAt: nowIso,
      });
    }
  }

  saveMockState(state);
  return { discardedCount };
}

export function mockAutoStepPainel(mode) {
  const state = loadMockState();
  const interval = mode === 'rapido' ? 4000 : 10000;

  // Se o atendente ja operou o guiche manualmente recentemente, o painel segue o guiche real.
  if (state.manualDeskActive) return state;

  if (Date.now() - state.lastCallAt < interval) return state;

  const activeDesks = state.desks.filter((desk) => desk.active);
  const fallbackDesk = activeDesks[0]?.number ?? 1;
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
    const desk = activeDesks.length > 0
      ? activeDesks[Math.floor(Math.random() * activeDesks.length)].number
      : fallbackDesk;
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
