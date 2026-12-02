import { ApiError } from './ApiError.js';
import { getStoredAuth } from './httpClient.js';
import { OPENING_HOUR, CLOSING_HOUR } from '../constants/ticketTypes.js';
import { formatIsoDate, loadMockState } from './mockStore.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const TYPE_ORDER = ['SP', 'SE', 'SG'];
const ACTIVE_STATUSES = new Set(['EMITIDA', 'AGUARDANDO', 'CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO']);

function requireAuthUser() {
  const session = getStoredAuth();
  if (!session?.user?.id) {
    throw new ApiError('UNAUTHORIZED', { message: 'Sessão expirada. Faça login novamente.' });
  }
  return session.user;
}

function diffSeconds(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return null;
  return Math.round((endMs - startMs) / 1000);
}

function average(values) {
  if (values.length === 0) return null;
  return Math.round(values.reduce((acc, value) => acc + value, 0) / values.length);
}

function percentage(part, total) {
  if (!total) return 0;
  return Number(((part / total) * 100).toFixed(1));
}

function resolvePeriod({ mode = 'daily', date, month }) {
  const today = formatIsoDate(new Date());
  if (mode === 'monthly') {
    const ref = month || today.slice(0, 7);
    const [yearStr, monthStr] = ref.split('-');
    const lastDay = new Date(Number(yearStr), Number(monthStr), 0).getDate();
    return {
      mode: 'monthly',
      reference: ref,
      startDate: `${yearStr}-${monthStr}-01`,
      endDate: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  const ref = date || today;
  return {
    mode: 'daily',
    reference: ref,
    startDate: ref,
    endDate: ref,
  };
}

export async function getSummaryReport({ mode = 'daily', date, month, type, status } = {}) {
  await wait(160);
  requireAuthUser();

  const state = loadMockState();
  const period = resolvePeriod({ mode, date, month });
  const usersById = new Map(state.users.map((u) => [u.id, u]));

  const periodTickets = state.tickets
    .filter((ticket) => ticket.referenceDate >= period.startDate && ticket.referenceDate <= period.endDate)
    .sort((a, b) => b.id - a.id)
    .map((ticket) => {
      const attendant = ticket.attendantId ? usersById.get(ticket.attendantId) : null;
      const firstCalledAt = ticket.firstCalledAt || ticket.calledAt || null;
      const waitSeconds = diffSeconds(ticket.issuedAt, firstCalledAt);
      const serviceSeconds =
        ticket.status === 'ATENDIDA' ? diffSeconds(ticket.startedAt, ticket.finishedAt) : null;

      return {
        id: ticket.id,
        number: ticket.number,
        type: ticket.type,
        status: ticket.status,
        referenceDate: ticket.referenceDate,
        desk: ticket.desk ?? null,
        attendantId: ticket.attendantId ?? null,
        attendantName: attendant?.name || null,
        attendantRegistration: attendant?.registration || null,
        callCount: ticket.callCount ?? 0,
        issuedAt: ticket.issuedAt,
        firstCalledAt,
        secondCalledAt: ticket.secondCalledAt || null,
        startedAt: ticket.startedAt || null,
        finishedAt: ticket.finishedAt || null,
        waitSeconds,
        serviceSeconds,
      };
    });

  const summary = {
    issued: periodTickets.length,
    attended: 0,
    noShow: 0,
    discarded: 0,
    inProgress: 0,
    attendanceRate: 0,
    noShowRate: 0,
    avgWaitSeconds: null,
    avgServiceSeconds: null,
  };

  const allWait = [];
  const allService = [];
  const typeBuckets = Object.fromEntries(
    TYPE_ORDER.map((code) => [
      code,
      { code, issued: 0, attended: 0, noShow: 0, discarded: 0, inProgress: 0, wait: [], service: [] },
    ])
  );
  const attendantMap = new Map();
  const timelineMap = new Map();

  if (period.mode === 'daily') {
    for (let hour = OPENING_HOUR; hour <= CLOSING_HOUR; hour += 1) {
      const key = String(hour).padStart(2, '0');
      timelineMap.set(key, { key, label: `${key}h`, issued: 0, attended: 0, noShow: 0, service: [] });
    }
  }

  for (const ticket of periodTickets) {
    if (ticket.status === 'ATENDIDA') summary.attended += 1;
    else if (ticket.status === 'NAO_COMPARECEU') summary.noShow += 1;
    else if (ticket.status === 'DESCARTADA') summary.discarded += 1;
    else if (ACTIVE_STATUSES.has(ticket.status)) summary.inProgress += 1;

    if (ticket.waitSeconds !== null) allWait.push(ticket.waitSeconds);
    if (ticket.serviceSeconds !== null) allService.push(ticket.serviceSeconds);

    const bucket = typeBuckets[ticket.type];
    if (bucket) {
      bucket.issued += 1;
      if (ticket.status === 'ATENDIDA') bucket.attended += 1;
      else if (ticket.status === 'NAO_COMPARECEU') bucket.noShow += 1;
      else if (ticket.status === 'DESCARTADA') bucket.discarded += 1;
      else if (ACTIVE_STATUSES.has(ticket.status)) bucket.inProgress += 1;
      if (ticket.waitSeconds !== null) bucket.wait.push(ticket.waitSeconds);
      if (ticket.serviceSeconds !== null) bucket.service.push(ticket.serviceSeconds);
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
          service: [],
        });
      }
      const entry = attendantMap.get(ticket.attendantId);
      entry.totalHandled += 1;
      if (ticket.status === 'ATENDIDA') entry.attended += 1;
      if (ticket.status === 'NAO_COMPARECEU') entry.noShow += 1;
      if (ticket.serviceSeconds !== null) entry.service.push(ticket.serviceSeconds);
    }

    if (period.mode === 'daily') {
      const hourKey = String(new Date(ticket.issuedAt).getHours()).padStart(2, '0');
      if (!timelineMap.has(hourKey)) {
        timelineMap.set(hourKey, {
          key: hourKey,
          label: `${hourKey}h`,
          issued: 0,
          attended: 0,
          noShow: 0,
          service: [],
        });
      }
      const slot = timelineMap.get(hourKey);
      slot.issued += 1;
      if (ticket.status === 'ATENDIDA') slot.attended += 1;
      if (ticket.status === 'NAO_COMPARECEU') slot.noShow += 1;
      if (ticket.serviceSeconds !== null) slot.service.push(ticket.serviceSeconds);
    } else {
      const key = ticket.referenceDate;
      if (!timelineMap.has(key)) {
        const [, mm, dd] = key.split('-');
        timelineMap.set(key, {
          key,
          label: `${dd}/${mm}`,
          issued: 0,
          attended: 0,
          noShow: 0,
          service: [],
        });
      }
      const slot = timelineMap.get(key);
      slot.issued += 1;
      if (ticket.status === 'ATENDIDA') slot.attended += 1;
      if (ticket.status === 'NAO_COMPARECEU') slot.noShow += 1;
      if (ticket.serviceSeconds !== null) slot.service.push(ticket.serviceSeconds);
    }
  }

  summary.attendanceRate = percentage(summary.attended, summary.issued);
  summary.noShowRate = percentage(summary.noShow, summary.issued);
  summary.avgWaitSeconds = average(allWait);
  summary.avgServiceSeconds = average(allService);

  const byType = TYPE_ORDER.map((code) => {
    const b = typeBuckets[code];
    return {
      code: b.code,
      issued: b.issued,
      attended: b.attended,
      noShow: b.noShow,
      discarded: b.discarded,
      inProgress: b.inProgress,
      shareRate: percentage(b.issued, summary.issued),
      avgWaitSeconds: average(b.wait),
      avgServiceSeconds: average(b.service),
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
      avgServiceSeconds: average(entry.service),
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
      avgServiceSeconds: average(slot.service),
    }));

  const ticketIdsInPeriod = new Set(periodTickets.map((t) => t.id));
  const audit = state.audit
    .filter((event) => ticketIdsInPeriod.has(event.ticketId))
    .slice(0, 250)
    .map((event) => ({
      id: event.id,
      ticketId: event.ticketId,
      ticketNumber: event.ticketNumber,
      ticketType: event.ticketType,
      event: event.event,
      desk: event.desk,
      attendantName: event.attendantId ? usersById.get(event.attendantId)?.name || null : null,
      occurredAt: event.occurredAt,
    }));

  const filteredTickets = periodTickets.filter((ticket) => {
    if (type && ticket.type !== type) return false;
    if (status && ticket.status !== status) return false;
    return true;
  });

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
