import { ApiError } from './ApiError.js';

// Backend simulado: permite desenvolver e testar a tela sem o backend real.
// Ele imita o que o backend vai fazer: numera as senhas no padrão YYMMDD-PPSQ
// e reinicia a sequência a cada dia (guardada no localStorage do navegador).
//
// Para testar situações especiais, acrescente na URL:
//   ?simular=fechado  -> fora do expediente
//   ?simular=erro     -> o backend falha ao emitir a senha
//   ?simular=offline  -> o backend está fora do ar (status e emissão falham)
//   ?simular=lento    -> a emissão demora 3 segundos
// O mock não aplica o horário real (7h às 17h), para você poder testar à noite.

const STORAGE_KEY = 'nassautickets:mock';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const two = (value) => String(value).padStart(2, '0');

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

function readCounters(day) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.day === day) return saved.counters;
  } catch {
    // localStorage indisponível: começa a contagem do zero.
  }
  return { SP: 0, SG: 0, SE: 0 };
}

function saveCounters(day, counters) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ day, counters }));
  } catch {
    // Sem localStorage a sequência só reinicia ao recarregar. Não é grave no mock.
  }
}

export async function emitTicket(type) {
  const mode = simulation();
  await wait(mode === 'lento' ? 3000 : 600);

  if (mode === 'fechado') throw new ApiError('CLOSED');
  if (mode === 'erro' || mode === 'offline') throw new ApiError('UNAVAILABLE');

  const now = new Date();
  const day = formatDay(now);
  const counters = readCounters(day);
  if (!Object.hasOwn(counters, type)) throw new Error(`Tipo de senha inválido: ${type}`);

  counters[type] += 1;
  saveCounters(day, counters);

  return {
    number: formatTicketNumber(now, type, counters[type]),
    type,
    issuedAt: now.toISOString(),
  };
}

export async function getServiceStatus() {
  const mode = simulation();
  await wait(200);

  if (mode === 'offline') throw new ApiError('UNAVAILABLE');
  return mode === 'fechado' ? 'closed' : 'open';
}
