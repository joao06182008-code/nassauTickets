// Funções pequenas de formatação usadas por mais de um componente.

// O número da senha é YYMMDD-PPSQ (ex.: 261130-SG001).
// Separa a parte do dia, que fica discreta, do código que o cliente procura.
export function splitTicketNumber(number) {
  const [day, code] = number.split('-');
  return code ? { day, code } : { day: '', code: number };
}

// Guichê sempre com dois dígitos: 2 -> "02".
export function formatDesk(desk) {
  return String(desk).padStart(2, '0');
}

// Hora no formato 14:05.
export function formatTime(isoDate) {
  return new Date(isoDate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Texto falado pelo painel: "Senha S G 1, guichê 2".
// As letras vão separadas para a voz não tentar ler "SG" como palavra.
export function spokenCall(call) {
  const { code } = splitTicketNumber(call.number);
  const letters = code.replace(/\d+$/, '').split('').join(' ');
  const sequence = Number(code.match(/\d+$/)?.[0] ?? 0);
  return `Senha ${letters} ${sequence}, guichê ${call.desk}`;
}
