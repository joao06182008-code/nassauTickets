// Tipos de senha previstos na especificação do projeto.
// Para mudar um texto da tela do totem, basta editar aqui.
export const TICKET_TYPES = [
  {
    code: 'SP',
    label: 'Prioritária',
    description: 'Idosos, gestantes, pessoas com deficiência e outros casos previstos em lei',
  },
  {
    code: 'SG',
    label: 'Geral',
    description: 'Atendimento geral',
  },
  {
    code: 'SE',
    label: 'Retirada de exames',
    description: 'Para buscar resultados de exames já realizados',
  },
];

// Expediente do laboratório (7h às 17h).
// Quem decide se está aberto é o backend; estes valores só aparecem nos textos.
export const OPENING_HOUR = 7;
export const CLOSING_HOUR = 17;

// Quanto tempo a senha fica na tela antes do totem voltar ao início.
export const SUCCESS_SCREEN_SECONDS = 20;

// De quanto em quanto tempo o totem pergunta ao backend se o serviço está de pé.
export const STATUS_POLL_MS = 30000;

export function getTicketType(code) {
  return TICKET_TYPES.find((type) => type.code === code);
}
