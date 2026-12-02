const OPENING_HOUR = 7;
const CLOSING_HOUR = 17;
const TIME_ZONE = 'America/Sao_Paulo';

// Extrai data e hora no fuso de Brasilia para evitar virada de dia antecipada em servidores UTC.
function getLocalDateParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value])
  );

  const isoDate = `${parts.year}-${parts.month}-${parts.day}`;
  const shortDate = `${parts.year.slice(2)}${parts.month}${parts.day}`;
  const hour = Number(parts.hour === '24' ? 0 : parts.hour);

  return { isoDate, shortDate, hour };
}

function isWithinBusinessHours(date = new Date()) {
  if (process.env.BYPASS_BUSINESS_HOURS === 'true') return true;
  const { hour } = getLocalDateParts(date);
  return hour >= OPENING_HOUR && hour < CLOSING_HOUR;
}

module.exports = {
  OPENING_HOUR,
  CLOSING_HOUR,
  getLocalDateParts,
  isWithinBusinessHours,
};
