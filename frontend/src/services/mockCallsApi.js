import { ApiError } from './ApiError.js';

// Backend simulado: permite desenvolver e testar o painel sem o backend real.
// Ele imita a recepção chamando senhas: a cada 10 segundos um guichê chama
// a próxima senha. Os números seguem o padrão YYMMDD-PPSQ e a sequência
// reinicia a cada dia (guardada no localStorage do navegador).
//
// Para testar situações especiais, acrescente na URL:
//   ?simular=fechado    -> fora do expediente
//   ?simular=vazio      -> nenhuma senha chamada ainda no dia
//   ?simular=offline    -> o backend está fora do ar
//   ?simular=lento      -> cada resposta demora 3 segundos
//   ?simular=rapido     -> uma chamada nova a cada 4 segundos (bom para testar o som)
//   ?simular=rechamada  -> de vez em quando o guichê chama a mesma senha de novo
// O mock não aplica o horário real (7h às 17h), para você poder testar à noite.

const STORAGE_KEY = 'nassautickets-painel:mock';
const DESKS = [1, 2, 3];
const KEEP_CALLS = 20;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const two = (value) => String(value).padStart(2, '0');

// Se o localStorage não estiver disponível, o estado fica só na memória.
let memory = null;

function simulation() {
  return new URLSearchParams(window.location.search).get('simular');
}

// Dia no formato YYMMDD: 261130
function formatDay(date) {
  return `${two(date.getFullYear() % 100)}${two(date.getMonth() + 1)}${two(date.getDate())}`;
}

// Monta o número da senha: 261130-SG001
export function formatTicketNumber(date, type, sequence) {
  return `${formatDay(date)}-${type}${String(sequence).padStart(3, '0')}`;
}

// Sorteia o tipo da próxima senha. A geral aparece mais vezes, como na vida real.
function pickType() {
  const roll = Math.random();
  if (roll < 0.25) return 'SP';
  if (roll < 0.75) return 'SG';
  return 'SE';
}

function pickDesk() {
  return DESKS[Math.floor(Math.random() * DESKS.length)];
}

function emptyState(day) {
  return { day, nextId: 1, counters: { SP: 0, SG: 0, SE: 0 }, calls: [], lastCallAt: 0 };
}

function load(day) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.day === day) return saved;
  } catch {
    // localStorage indisponível: usa a memória.
  }
  if (memory && memory.day === day) return memory;
  return emptyState(day);
}

function save(state) {
  memory = state;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Sem localStorage a sequência só reinicia ao recarregar. Não é grave no mock.
  }
}

// Registra uma chamada nova (ou uma rechamada da senha atual) no estado.
// Conforme a regra de negócio, uma senha é chamada no máximo duas vezes
// (CHAMADA -> CHAMADA_NOVAMENTE -> NÃO_COMPARECEU).
function addCall(state, date, recall) {
  const current = state.calls[0];
  let call;

  if (recall && current && !current.isRecall) {
    call = {
      ...current,
      id: state.nextId,
      calledAt: date.toISOString(),
      status: 'CHAMADA_NOVAMENTE',
      isRecall: true,
    };
  } else {
    const type = pickType();
    state.counters[type] += 1;
    call = {
      id: state.nextId,
      number: formatTicketNumber(date, type, state.counters[type]),
      type,
      desk: pickDesk(),
      calledAt: date.toISOString(),
      status: 'CHAMADA',
      isRecall: false,
    };
  }

  state.nextId += 1;
  state.lastCallAt = date.getTime();
  state.calls = [call, ...state.calls].slice(0, KEEP_CALLS);
}

// Na primeira vez do dia, já deixa 5 chamadas para o painel abrir preenchido.
function seed(state, now) {
  for (let minutesAgo = 15; minutesAgo > 0; minutesAgo -= 3) {
    addCall(state, new Date(now.getTime() - minutesAgo * 60000), false);
  }
  // A próxima chamada "de verdade" conta a partir de agora.
  state.lastCallAt = now.getTime();
}

export async function getCalls(limit) {
  const mode = simulation();
  await wait(mode === 'lento' ? 3000 : 150);

  if (mode === 'offline') throw new ApiError('UNAVAILABLE');
  if (mode === 'vazio') return { current: null, history: [] };

  const now = new Date();
  const state = load(formatDay(now));
  const interval = mode === 'rapido' ? 4000 : 10000;

  if (state.calls.length === 0) {
    seed(state, now);
  } else if (now.getTime() - state.lastCallAt >= interval) {
    const recallChance = mode === 'rechamada' ? 0.55 : 0.2;
    addCall(state, now, Math.random() < recallChance);
  }
  save(state);

  return {
    current: state.calls[0] ?? null,
    history: state.calls.slice(1, limit + 1),
  };
}

export async function getServiceStatus() {
  const mode = simulation();
  await wait(200);

  if (mode === 'offline') throw new ApiError('UNAVAILABLE');
  return mode === 'fechado' ? 'closed' : 'open';
}
