import { useCallback, useEffect, useMemo, useState } from 'react';
import RestrictedHeader from '../components/RestrictedHeader.jsx';
import StatusMessage from '../components/StatusMessage.jsx';
import { getTicketType, TICKET_TYPES } from '../constants/ticketTypes.js';
import { getSummaryReport } from '../services/reportsApi.js';
import {
  formatDateBr,
  formatDateTime,
  formatDesk,
  formatDuration,
  formatTime,
} from '../utils/formatters.js';
import './RelatoriosPage.css';

const STATUS_META = {
  EMITIDA: { label: 'Emitida', tone: 'muted' },
  AGUARDANDO: { label: 'Aguardando', tone: 'sg' },
  CHAMADA: { label: 'Chamada', tone: 'sp' },
  CHAMADA_NOVAMENTE: { label: '2ª chamada', tone: 'warning' },
  EM_ATENDIMENTO: { label: 'Em atendimento', tone: 'sp' },
  ATENDIDA: { label: 'Atendida', tone: 'se' },
  NAO_COMPARECEU: { label: 'Não compareceu', tone: 'danger' },
  DESCARTADA: { label: 'Descartada', tone: 'muted' },
};

const AUDIT_LABELS = {
  EMISSAO: 'Emissão no totem',
  CHAMADA: '1ª chamada',
  CHAMADA_NOVAMENTE: '2ª chamada (rechamada)',
  INICIO_ATENDIMENTO: 'Início do atendimento',
  FINALIZACAO: 'Finalização',
  NAO_COMPARECEU: 'Não compareceu',
  DESCARTADA: 'Descartada',
};

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  // Neutraliza CSV Formula Injection (DDE / Excel) quando o valor inicia com caracteres de formula.
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function exportTicketsCsv(report) {
  const header = [
    'Senha',
    'Data',
    'Tipo',
    'Estado',
    'Guiche',
    'Atendente',
    'Chamadas',
    'Emissao',
    'Primeira Chamada',
    'Segunda Chamada',
    'Inicio Atendimento',
    'Finalizacao',
    'Espera (s)',
    'Atendimento (s)',
  ];

  const rows = report.tickets.map((t) => [
    t.number,
    formatDateBr(t.referenceDate),
    t.type,
    STATUS_META[t.status]?.label ?? t.status,
    t.desk ? formatDesk(t.desk) : '',
    t.attendantName || '',
    t.callCount,
    t.issuedAt ? formatDateTime(t.issuedAt) : '',
    t.firstCalledAt ? formatTime(t.firstCalledAt) : '',
    t.secondCalledAt ? formatTime(t.secondCalledAt) : '',
    t.startedAt ? formatTime(t.startedAt) : '',
    t.finishedAt ? formatTime(t.finishedAt) : '',
    t.waitSeconds ?? '',
    t.serviceSeconds ?? '',
  ]);

  const csvContent =
    '\uFEFF' +
    [header, ...rows].map((cols) => cols.map(escapeCsvCell).join(';')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nassautickets-relatorio-${report.period.mode}-${report.period.reference}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function RelatoriosPage({ auth, onNavigate }) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [mode, setMode] = useState('daily');
  const [date, setDate] = useState(todayIso);
  const [month, setMonth] = useState(todayIso.slice(0, 7));
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detailTab, setDetailTab] = useState('tickets');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!auth.checking && !auth.user) {
      onNavigate?.('/login');
    }
  }, [auth.checking, auth.user, onNavigate]);

  const fetchReport = useCallback(async () => {
    if (!auth.user) return;
    setLoading(true);
    setError('');

    try {
      const data = await getSummaryReport({
        mode,
        date: mode === 'daily' ? date : undefined,
        month: mode === 'monthly' ? month : undefined,
      });
      setReport(data);
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') {
        auth.logout();
        onNavigate?.('/login');
        return;
      }
      setError(err.message || 'Erro ao carregar relatório.');
    } finally {
      setLoading(false);
    }
  }, [auth, date, mode, month, onNavigate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const filteredTickets = useMemo(() => {
    if (!report?.tickets) return [];
    return report.tickets.filter((ticket) => {
      if (typeFilter && ticket.type !== typeFilter) return false;
      if (statusFilter && ticket.status !== statusFilter) return false;
      return true;
    });
  }, [report, statusFilter, typeFilter]);

  const maxTimelineValue = useMemo(() => {
    if (!report?.timeline?.length) return 1;
    return Math.max(1, ...report.timeline.map((slot) => slot.issued));
  }, [report]);

  if (auth.checking || !auth.user) {
    return (
      <div className="reports-page">
        <main className="reports-page__main">
          <StatusMessage kind="loading" title="Verificando sessão…" />
        </main>
      </div>
    );
  }

  const periodHeading =
    mode === 'daily'
      ? `Relatório Diário · ${formatDateBr(date)}`
      : `Relatório Mensal · ${month.split('-').reverse().join('/')}`;

  return (
    <div className="reports-page">
      <RestrictedHeader
        auth={auth}
        currentPath="/relatorios"
        subtitle="Relatórios Gerenciais e Auditoria"
        onNavigate={onNavigate}
      />

      <main className="reports-page__main">
        <div className="reports-page__container">
          <section className="reports-toolbar" aria-label="Filtros do relatório">
            <div>
              <h1 className="reports-toolbar__title">{periodHeading}</h1>
              <p className="reports-toolbar__lead">
                Acompanhe volume de senhas, taxa de atendimento, tempo médio (TMA/TME) e auditoria.
              </p>
            </div>

            <div className="reports-controls">
              <div className="reports-segmented" role="group" aria-label="Tipo de período">
                <button
                  type="button"
                  className={`reports-segmented__btn ${mode === 'daily' ? 'reports-segmented__btn--active' : ''}`}
                  onClick={() => setMode('daily')}
                >
                  Diário
                </button>
                <button
                  type="button"
                  className={`reports-segmented__btn ${mode === 'monthly' ? 'reports-segmented__btn--active' : ''}`}
                  onClick={() => setMode('monthly')}
                >
                  Mensal
                </button>
              </div>

              {mode === 'daily' ? (
                <label className="reports-date-field">
                  <span className="sr-only">Selecionar data</span>
                  <input
                    type="date"
                    className="reports-input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
              ) : (
                <label className="reports-date-field">
                  <span className="sr-only">Selecionar mês</span>
                  <input
                    type="month"
                    className="reports-input"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                </label>
              )}

              <button type="button" className="reports-action-btn" onClick={fetchReport} disabled={loading}>
                Atualizar
              </button>
              <button
                type="button"
                className="reports-action-btn"
                disabled={!report || report.tickets.length === 0}
                onClick={() => exportTicketsCsv(report)}
              >
                Exportar CSV
              </button>
              <button
                type="button"
                className="reports-action-btn reports-action-btn--primary"
                disabled={!report}
                onClick={() => window.print()}
              >
                Imprimir
              </button>
            </div>
          </section>

          {error && (
            <p className="reports-error" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <StatusMessage kind="loading" title="Consolidando dados do período…" />
          ) : report ? (
            <>
              <section className="reports-kpis" aria-label="Indicadores principais">
                <article className="kpi-card">
                  <span className="kpi-card__label">Senhas emitidas</span>
                  <strong className="kpi-card__value">{report.summary.issued}</strong>
                  <span className="kpi-card__meta">Total no período</span>
                </article>

                <article className="kpi-card kpi-card--se">
                  <span className="kpi-card__label">Atendidas</span>
                  <strong className="kpi-card__value">{report.summary.attended}</strong>
                  <span className="kpi-card__meta">{report.summary.attendanceRate}% das emitidas</span>
                </article>

                <article className="kpi-card kpi-card--danger">
                  <span className="kpi-card__label">Não compareceram</span>
                  <strong className="kpi-card__value">{report.summary.noShow}</strong>
                  <span className="kpi-card__meta">{report.summary.noShowRate}% de abandono</span>
                </article>

                <article className="kpi-card kpi-card--sp">
                  <span className="kpi-card__label">TMA (Atendimento)</span>
                  <strong className="kpi-card__value">
                    {formatDuration(report.summary.avgServiceSeconds)}
                  </strong>
                  <span className="kpi-card__meta">Início até finalização</span>
                </article>

                <article className="kpi-card kpi-card--sg">
                  <span className="kpi-card__label">TME (Espera)</span>
                  <strong className="kpi-card__value">
                    {formatDuration(report.summary.avgWaitSeconds)}
                  </strong>
                  <span className="kpi-card__meta">Emissão até 1ª chamada</span>
                </article>

                <article className="kpi-card">
                  <span className="kpi-card__label">Em fila / Descartadas</span>
                  <strong className="kpi-card__value">
                    {report.summary.inProgress} / {report.summary.discarded}
                  </strong>
                  <span className="kpi-card__meta">Abertas vs. encerradas sem atendimento</span>
                </article>
              </section>

              <section className="reports-grid-two">
                <article className="report-card" aria-labelledby="by-type-title">
                  <h2 id="by-type-title" className="report-card__title">
                    Consolidado por tipo de senha
                  </h2>

                  <div className="type-bars">
                    {report.byType.map((item) => {
                      const info = getTicketType(item.code);
                      return (
                        <div
                          key={item.code}
                          className={`type-bar type-bar--${item.code.toLowerCase()}`}
                        >
                          <div className="type-bar__head">
                            <strong>
                              <span className="report-mono">{item.code}</span> · {info?.label ?? item.code}
                            </strong>
                            <span>
                              {item.issued} emitida(s) ({item.shareRate}%)
                            </span>
                          </div>
                          <div className="type-bar__track" aria-hidden="true">
                            <div
                              className="type-bar__fill"
                              style={{ width: `${Math.max(item.shareRate, item.issued > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                          <div className="type-bar__stats">
                            <span>Atendidas: {item.attended}</span>
                            <span>Não compareceu: {item.noShow}</span>
                            <span>TME: {formatDuration(item.avgWaitSeconds)}</span>
                            <span>TMA: {formatDuration(item.avgServiceSeconds)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>

                <article className="report-card" aria-labelledby="timeline-title">
                  <h2 id="timeline-title" className="report-card__title">
                    {mode === 'daily' ? 'Distribuição por hora do expediente' : 'Movimento por dia do mês'}
                  </h2>

                  {report.timeline.length === 0 ? (
                    <p className="report-empty">Sem movimentação registrada no período selecionado.</p>
                  ) : (
                    <div className="timeline-bars">
                      {report.timeline.map((slot) => {
                        const widthPct = Math.round((slot.issued / maxTimelineValue) * 100);
                        return (
                          <div key={slot.key} className="timeline-row">
                            <span className="timeline-row__label">{slot.label}</span>
                            <div className="timeline-row__track" aria-hidden="true">
                              <div
                                className="timeline-row__fill"
                                style={{ width: `${slot.issued > 0 ? Math.max(widthPct, 5) : 0}%` }}
                              />
                            </div>
                            <span className="timeline-row__value">
                              <strong>{slot.issued}</strong>
                              <small> ({slot.attended} atend.)</small>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              </section>

              <section className="report-card" aria-labelledby="attendant-title">
                <h2 id="attendant-title" className="report-card__title">
                  Desempenho por atendente
                </h2>

                {report.byAttendant.length === 0 ? (
                  <p className="report-empty">
                    Nenhum atendimento finalizado por atendentes neste período.
                  </p>
                ) : (
                  <div className="report-table-wrap">
                    <table className="report-table">
                      <thead>
                        <tr>
                          <th>Atendente</th>
                          <th>Matrícula</th>
                          <th>Atendidas</th>
                          <th>Não compareceu</th>
                          <th>Total operado</th>
                          <th>TMA</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.byAttendant.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <strong>{row.name}</strong>
                            </td>
                            <td className="report-mono">{row.registration || '—'}</td>
                            <td>{row.attended}</td>
                            <td>{row.noShow}</td>
                            <td>{row.totalHandled}</td>
                            <td className="report-mono">{formatDuration(row.avgServiceSeconds)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="report-card" aria-label="Detalhamento e auditoria">
                <div className="report-detail-head">
                  <div className="reports-segmented" role="tablist" aria-label="Visão detalhada">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={detailTab === 'tickets'}
                      className={`reports-segmented__btn ${detailTab === 'tickets' ? 'reports-segmented__btn--active' : ''}`}
                      onClick={() => setDetailTab('tickets')}
                    >
                      Senhas detalhadas ({filteredTickets.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={detailTab === 'audit'}
                      className={`reports-segmented__btn ${detailTab === 'audit' ? 'reports-segmented__btn--active' : ''}`}
                      onClick={() => setDetailTab('audit')}
                    >
                      Auditoria de eventos ({report.audit.length})
                    </button>
                  </div>

                  {detailTab === 'tickets' && (
                    <div className="report-filters">
                      <select
                        aria-label="Filtrar por tipo de senha"
                        className="reports-input"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                      >
                        <option value="">Todos os tipos</option>
                        {TICKET_TYPES.map((t) => (
                          <option key={t.code} value={t.code}>
                            {t.code} · {t.label}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Filtrar por estado"
                        className="reports-input"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="">Todos os estados</option>
                        {Object.entries(STATUS_META).map(([key, meta]) => (
                          <option key={key} value={key}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {detailTab === 'tickets' ? (
                  filteredTickets.length === 0 ? (
                    <p className="report-empty">
                      Nenhuma senha encontrada para os filtros selecionados.
                    </p>
                  ) : (
                    <div className="report-table-wrap">
                      <table className="report-table">
                        <thead>
                          <tr>
                            <th>Senha</th>
                            <th>Tipo</th>
                            <th>Estado</th>
                            <th>Guichê</th>
                            <th>Atendente</th>
                            <th>Emissão</th>
                            <th>Chamadas</th>
                            <th>Espera</th>
                            <th>Atendimento</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTickets.map((ticket) => {
                            const statusInfo = STATUS_META[ticket.status] || {
                              label: ticket.status,
                              tone: 'muted',
                            };
                            return (
                              <tr key={ticket.id}>
                                <td className="report-mono">
                                  <strong>{ticket.number}</strong>
                                </td>
                                <td>
                                  <span
                                    className={`report-pill report-pill--${ticket.type.toLowerCase()}`}
                                  >
                                    {ticket.type}
                                  </span>
                                </td>
                                <td>
                                  <span className={`report-pill report-pill--${statusInfo.tone}`}>
                                    {statusInfo.label}
                                  </span>
                                </td>
                                <td className="report-mono">
                                  {ticket.desk ? formatDesk(ticket.desk) : '—'}
                                </td>
                                <td>{ticket.attendantName || '—'}</td>
                                <td className="report-mono">
                                  {mode === 'monthly'
                                    ? formatDateTime(ticket.issuedAt)
                                    : formatTime(ticket.issuedAt)}
                                </td>
                                <td className="report-mono">{ticket.callCount}</td>
                                <td className="report-mono">{formatDuration(ticket.waitSeconds)}</td>
                                <td className="report-mono">{formatDuration(ticket.serviceSeconds)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : report.audit.length === 0 ? (
                  <p className="report-empty">Nenhum evento de auditoria registrado no período.</p>
                ) : (
                  <div className="report-table-wrap">
                    <table className="report-table">
                      <thead>
                        <tr>
                          <th>Data / Hora</th>
                          <th>Evento</th>
                          <th>Senha</th>
                          <th>Tipo</th>
                          <th>Guichê</th>
                          <th>Responsável</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.audit.map((item) => (
                          <tr key={item.id}>
                            <td className="report-mono">{formatDateTime(item.occurredAt)}</td>
                            <td>
                              <strong>{AUDIT_LABELS[item.event] ?? item.event}</strong>
                            </td>
                            <td className="report-mono">{item.ticketNumber}</td>
                            <td>
                              <span
                                className={`report-pill report-pill--${item.ticketType.toLowerCase()}`}
                              >
                                {item.ticketType}
                              </span>
                            </td>
                            <td className="report-mono">{item.desk ? formatDesk(item.desk) : '—'}</td>
                            <td>{item.attendantName || 'Sistema / Totem'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
