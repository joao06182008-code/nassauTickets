const pool = require('../config/db');
const { DomainError } = require('./queueService');
const { getLocalDateParts, OPENING_HOUR, CLOSING_HOUR } = require('../utils/businessHours');

const TICKET_TYPE_ORDER = ['SP', 'SE', 'SG'];
const ACTIVE_STATUSES = new Set(['EMITIDA', 'AGUARDANDO', 'CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_MONTH_RE = /^\d{4}-\d{2}$/;

function parseTimestampMs(value) {
  if (!value) return null;
  if (value instanceof Date) return value.getTime();

  const text = String(value).trim();
  // Normaliza formato "YYYY-MM-DD HH:mm:ss.SSS" do MySQL para ISO.
  const normalized = text.includes('T') ? text : text.replace(' ', 'T');
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function diffSeconds(startValue, endValue) {
  const startMs = parseTimestampMs(startValue);
  const endMs = parseTimestampMs(endValue);
  if (startMs === null || endMs === null || endMs < startMs) return null;
  return Math.round((endMs - startMs) / 1000);
}

function formatDateKey(value) {
  if (!value) return '';
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

function getLocalHourFromTimestamp(value) {
  const ms = parseTimestampMs(value);
  if (ms === null) return null;
  const { hour } = getLocalDateParts(new Date(ms));
  return hour;
}

function resolvePeriod({ mode, date, month }) {
  const { isoDate: today } = getLocalDateParts();
  const normalizedMode = mode === 'monthly' ? 'monthly' : 'daily';

  if (normalizedMode === 'daily') {
    const targetDate = date || today;
    if (!ISO_DATE_RE.test(targetDate)) {
      throw new DomainError(400, 'INVALID_DATE', 'Data inválida. Use o formato YYYY-MM-DD.');
    }
    const [yearStr, monthStr, dayStr] = targetDate.split('-');
    const parsedDate = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)));
    if (
      parsedDate.getUTCFullYear() !== Number(yearStr) ||
      parsedDate.getUTCMonth() + 1 !== Number(monthStr) ||
      parsedDate.getUTCDate() !== Number(dayStr)
    ) {
      throw new DomainError(400, 'INVALID_DATE', 'Data inexistente no calendário.');
    }
    return {
      mode: 'daily',
      reference: targetDate,
      startDate: targetDate,
      endDate: targetDate,
    };
  }

  const targetMonth = month || today.slice(0, 7);
  if (!ISO_MONTH_RE.test(targetMonth)) {
    throw new DomainError(400, 'INVALID_MONTH', 'Mês inválido. Use o formato YYYY-MM.');
  }

  const [yearStr, monthStr] = targetMonth.split('-');
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  if (monthNum < 1 || monthNum > 12) {
    throw new DomainError(400, 'INVALID_MONTH', 'Mês inválido.');
  }

  const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const startDate = `${yearStr}-${monthStr}-01`;
  const endDate = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`;

  return {
    mode: 'monthly',
    reference: targetMonth,
    startDate,
    endDate,
  };
}

function average(values) {
  if (values.length === 0) return null;
  const total = values.reduce((acc, value) => acc + value, 0);
  return Math.round(total / values.length);
}

function percentage(part, total) {
  if (!total) return 0;
  return Number(((part / total) * 100).toFixed(1));
}

function aggregateReportData(period, rawTickets, rawAudit, { typeFilter, statusFilter } = {}) {
  const tickets = rawTickets.map((row) => {
    const waitSeconds = diffSeconds(row.emitida_em, row.primeira_chamada_em);
    const serviceSeconds =
      row.estado === 'ATENDIDA'
        ? diffSeconds(row.inicio_atendimento_em, row.finalizada_em)
        : null;

    return {
      id: Number(row.id),
      number: row.codigo,
      type: row.tipo_codigo,
      status: row.estado,
      referenceDate: formatDateKey(row.data_referencia),
      desk: row.guiche_numero !== null && row.guiche_numero !== undefined ? Number(row.guiche_numero) : null,
      attendantId: row.atendente_id ? Number(row.atendente_id) : null,
      attendantName: row.atendente_nome || null,
      attendantRegistration: row.atendente_matricula || null,
      callCount: Number(row.chamadas_count ?? 0),
      issuedAt: row.emitida_em,
      firstCalledAt: row.primeira_chamada_em || null,
      secondCalledAt: row.segunda_chamada_em || null,
      startedAt: row.inicio_atendimento_em || null,
      finishedAt: row.finalizada_em || null,
      waitSeconds,
      serviceSeconds,
    };
  });

  const summary = {
    issued: tickets.length,
    attended: 0,
    noShow: 0,
    discarded: 0,
    inProgress: 0,
    attendanceRate: 0,
    noShowRate: 0,
    avgWaitSeconds: null,
    avgServiceSeconds: null,
  };

  const allWaitTimes = [];
  const allServiceTimes = [];

  const typeBuckets = Object.fromEntries(
    TICKET_TYPE_ORDER.map((code) => [
      code,
      {
        code,
        issued: 0,
        attended: 0,
        noShow: 0,
        discarded: 0,
        inProgress: 0,
        waitTimes: [],
        serviceTimes: [],
      },
    ])
  );

  const attendantMap = new Map();
  const timelineMap = new Map();

  if (period.mode === 'daily') {
    for (let hour = OPENING_HOUR; hour <= CLOSING_HOUR; hour += 1) {
      const key = String(hour).padStart(2, '0');
      timelineMap.set(key, {
        key,
        label: `${key}h`,
        issued: 0,
        attended: 0,
        noShow: 0,
        serviceTimes: [],
      });
    }
  }

  for (const ticket of tickets) {
    if (ticket.status === 'ATENDIDA') summary.attended += 1;
    else if (ticket.status === 'NAO_COMPARECEU') summary.noShow += 1;
    else if (ticket.status === 'DESCARTADA') summary.discarded += 1;
    else if (ACTIVE_STATUSES.has(ticket.status)) summary.inProgress += 1;

    if (ticket.waitSeconds !== null) allWaitTimes.push(ticket.waitSeconds);
    if (ticket.serviceSeconds !== null) allServiceTimes.push(ticket.serviceSeconds);

    const typeBucket = typeBuckets[ticket.type];
    if (typeBucket) {
      typeBucket.issued += 1;
      if (ticket.status === 'ATENDIDA') typeBucket.attended += 1;
      else if (ticket.status === 'NAO_COMPARECEU') typeBucket.noShow += 1;
      else if (ticket.status === 'DESCARTADA') typeBucket.discarded += 1;
      else if (ACTIVE_STATUSES.has(ticket.status)) typeBucket.inProgress += 1;

      if (ticket.waitSeconds !== null) typeBucket.waitTimes.push(ticket.waitSeconds);
      if (ticket.serviceSeconds !== null) typeBucket.serviceTimes.push(ticket.serviceSeconds);
    }

    if (ticket.attendantId && (ticket.status === 'ATENDIDA' || ticket.status === 'NAO_COMPARECEU')) {
      if (!attendantMap.has(ticket.attendantId)) {
        attendantMap.set(ticket.attendantId, {
          id: ticket.attendantId,
          name: ticket.attendantName || `Atendente #${ticket.attendantId}`,
          registration: ticket.attendantRegistration || '',
          attended: 0,
          noShow: 0,
          totalHandled: 0,
          serviceTimes: [],
        });
      }
      const entry = attendantMap.get(ticket.attendantId);
      entry.totalHandled += 1;
      if (ticket.status === 'ATENDIDA') entry.attended += 1;
      if (ticket.status === 'NAO_COMPARECEU') entry.noShow += 1;
      if (ticket.serviceSeconds !== null) entry.serviceTimes.push(ticket.serviceSeconds);
    }

    if (period.mode === 'daily') {
      const hour = getLocalHourFromTimestamp(ticket.issuedAt);
      if (hour !== null) {
        const key = String(hour).padStart(2, '0');
        if (!timelineMap.has(key)) {
          timelineMap.set(key, {
            key,
            label: `${key}h`,
            issued: 0,
            attended: 0,
            noShow: 0,
            serviceTimes: [],
          });
        }
        const slot = timelineMap.get(key);
        slot.issued += 1;
        if (ticket.status === 'ATENDIDA') slot.attended += 1;
        if (ticket.status === 'NAO_COMPARECEU') slot.noShow += 1;
        if (ticket.serviceSeconds !== null) slot.serviceTimes.push(ticket.serviceSeconds);
      }
    } else {
      const key = ticket.referenceDate;
      if (!timelineMap.has(key)) {
        const [, mm, dd] = key.split('-');
        timelineMap.set(key, {
          key,
          label: dd && mm ? `${dd}/${mm}` : key,
          issued: 0,
          attended: 0,
          noShow: 0,
          serviceTimes: [],
        });
      }
      const slot = timelineMap.get(key);
      slot.issued += 1;
      if (ticket.status === 'ATENDIDA') slot.attended += 1;
      if (ticket.status === 'NAO_COMPARECEU') slot.noShow += 1;
      if (ticket.serviceSeconds !== null) slot.serviceTimes.push(ticket.serviceSeconds);
    }
  }

  summary.attendanceRate = percentage(summary.attended, summary.issued);
  summary.noShowRate = percentage(summary.noShow, summary.issued);
  summary.avgWaitSeconds = average(allWaitTimes);
  summary.avgServiceSeconds = average(allServiceTimes);

  const byType = TICKET_TYPE_ORDER.map((code) => {
    const bucket = typeBuckets[code];
    return {
      code: bucket.code,
      issued: bucket.issued,
      attended: bucket.attended,
      noShow: bucket.noShow,
      discarded: bucket.discarded,
      inProgress: bucket.inProgress,
      shareRate: percentage(bucket.issued, summary.issued),
      avgWaitSeconds: average(bucket.waitTimes),
      avgServiceSeconds: average(bucket.serviceTimes),
    };
  });

  const byAttendant = Array.from(attendantMap.values())
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      registration: entry.registration,
      attended: entry.attended,
      noShow: entry.noShow,
      totalHandled: entry.totalHandled,
      avgServiceSeconds: average(entry.serviceTimes),
    }))
    .sort((a, b) => b.attended - a.attended || a.name.localeCompare(b.name));

  const timeline = Array.from(timelineMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((slot) => ({
      key: slot.key,
      label: slot.label,
      issued: slot.issued,
      attended: slot.attended,
      noShow: slot.noShow,
      avgServiceSeconds: average(slot.serviceTimes),
    }));

  const filteredTickets = tickets.filter((ticket) => {
    if (typeFilter && ticket.type !== typeFilter) return false;
    if (statusFilter && ticket.status !== statusFilter) return false;
    return true;
  });

  const audit = rawAudit.map((row) => ({
    id: Number(row.id),
    ticketId: Number(row.senha_id),
    ticketNumber: row.senha_codigo,
    ticketType: row.tipo_codigo,
    event: row.evento,
    desk: row.guiche_numero !== null && row.guiche_numero !== undefined ? Number(row.guiche_numero) : null,
    attendantName: row.atendente_nome || null,
    occurredAt: row.ocorrido_em,
  }));

  return {
    period,
    summary,
    byType,
    byAttendant,
    timeline,
    tickets: filteredTickets,
    audit,
  };
}

async function getPeriodReport(db = pool, { mode, date, month, type, status } = {}) {
  const period = resolvePeriod({ mode, date, month });

  const [rawTickets] = await db.query(
    `SELECT
       s.id,
       s.codigo,
       s.tipo_codigo,
       s.data_referencia,
       s.estado,
       s.chamadas_count,
       s.guiche_id,
       s.atendente_id,
       s.emitida_em,
       s.primeira_chamada_em,
       s.segunda_chamada_em,
       s.inicio_atendimento_em,
       s.finalizada_em,
       g.numero AS guiche_numero,
       u.nome AS atendente_nome,
       u.matricula AS atendente_matricula
     FROM senhas s
     LEFT JOIN guiches g ON g.id = s.guiche_id
     LEFT JOIN usuarios u ON u.id = s.atendente_id
     WHERE s.data_referencia >= ? AND s.data_referencia <= ?
     ORDER BY s.id DESC
     LIMIT 5000`,
    [period.startDate, period.endDate]
  );

  const [rawAudit] = await db.query(
    `SELECT
       a.id,
       a.senha_id,
       s.codigo AS senha_codigo,
       s.tipo_codigo,
       a.evento,
       g.numero AS guiche_numero,
       u.nome AS atendente_nome,
       a.ocorrido_em
     FROM auditoria_chamadas a
     INNER JOIN senhas s ON s.id = a.senha_id
     LEFT JOIN guiches g ON g.id = a.guiche_id
     LEFT JOIN usuarios u ON u.id = a.atendente_id
     WHERE s.data_referencia >= ? AND s.data_referencia <= ?
     ORDER BY a.id DESC
     LIMIT 250`,
    [period.startDate, period.endDate]
  );

  return aggregateReportData(period, rawTickets, rawAudit, {
    typeFilter: type || null,
    statusFilter: status || null,
  });
}

module.exports = {
  getPeriodReport,
  aggregateReportData,
  resolvePeriod,
};
