import { getTicketType } from '../constants/ticketTypes.js';

// Funções pequenas de formatação usadas por mais de um componente.

// O número da senha é YYMMDD-PPSQ (ex.: 261130-SG001).
// Separa a parte do dia, que fica discreta, do código que o cliente procura.
export function splitTicketNumber(number) {
  const [day, code] = String(number ?? '').split('-');
  return code ? { day, code } : { day: '', code: String(number ?? '') };
}

// Guichê sempre com dois dígitos: 2 -> "02".
export function formatDesk(desk) {
  return String(desk).padStart(2, '0');
}

// Hora no formato 14:05.
export function formatTime(isoDate) {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Data ISO (YYYY-MM-DD) em formato brasileiro (DD/MM/YYYY).
export function formatDateBr(isoDate) {
  if (!isoDate) return '—';
  const [year, month, day] = String(isoDate).slice(0, 10).split('-');
  if (!year || !month || !day) return String(isoDate);
  return `${day}/${month}/${year}`;
}

// Data e hora resumidas: 01/12 14:05.
export function formatDateTime(isoTimestamp) {
  if (!isoTimestamp) return '—';
  const date = new Date(isoTimestamp);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Duração em segundos para exibição legível (ex.: 145 -> "2 min 25s").
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) {
    return '—';
  }
  const total = Math.max(0, Math.round(Number(seconds)));
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}min`;
  }
  return secs > 0 ? `${minutes} min ${String(secs).padStart(2, '0')}s` : `${minutes} min`;
}

// Indica se a chamada atual é uma rechamada ("Chamar Novamente" / Última chamada).
export function isRecallCall(call) {
  if (!call) return false;
  return Boolean(
    call.isRecall ||
    call.recall ||
    call.status === 'CHAMADA_NOVAMENTE' ||
    (typeof call.attempt === 'number' && call.attempt >= 2)
  );
}

// Identificador único de cada evento de chamada (inclui horário para suportar rechamadas com o mesmo id).
export function getCallKey(call) {
  if (!call) return null;
  return `${call.id}-${call.calledAt ?? ''}`;
}

// Texto falado pelo painel informando prioridade, senha e guichê.
// As letras vão separadas para a voz não tentar ler "SG" como palavra.
export function spokenCall(call) {
  const { code } = splitTicketNumber(call.number);
  const letters = code.replace(/\d+$/, '').split('').join(' ');
  const sequence = Number(code.match(/\d+$/)?.[0] ?? 0);
  const typeLabel = getTicketType(call.type)?.label ?? call.type;
  const prefix = isRecallCall(call) ? 'Última chamada! ' : '';

  return `${prefix}Senha ${typeLabel}, ${letters} ${sequence}, guichê ${call.desk}`;
}
