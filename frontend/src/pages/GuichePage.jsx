import { useCallback, useEffect, useState } from 'react';
import StatusMessage from '../components/StatusMessage.jsx';
import {
  callNextTicket,
  finishService,
  getDeskState,
  markNoShow,
  recallTicket,
  startService,
} from '../services/deskApi.js';
import { TICKET_TYPES, getTicketType } from '../constants/ticketTypes.js';
import { formatDesk, formatTime, splitTicketNumber } from '../utils/formatters.js';
import './GuichePage.css';

const DESK_STORAGE_KEY = 'nassautickets:selected-desk-id';

const STATUS_LABELS = {
  CHAMADA: 'Chamada (1ª vez)',
  CHAMADA_NOVAMENTE: 'Última chamada (2ª vez)',
  EM_ATENDIMENTO: 'Em atendimento',
};

function readInitialDeskId(desks) {
  try {
    const saved = Number(sessionStorage.getItem(DESK_STORAGE_KEY));
    if (desks.some((desk) => desk.id === saved)) return saved;
  } catch {
    // Ignora caso sessionStorage esteja indisponivel.
  }
  return desks[0]?.id ?? 1;
}

export default function GuichePage({ auth, onNavigate }) {
  const [deskId, setDeskId] = useState(() => readInitialDeskId(auth.desks));
  const [activeTicket, setActiveTicket] = useState(null);
  const [queueSummary, setQueueSummary] = useState({ SP: 0, SE: 0, SG: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Redireciona para o login quando nao ha sessao ativa.
  useEffect(() => {
    if (!auth.checking && !auth.user) {
      onNavigate?.('/login');
    }
  }, [auth.checking, auth.user, onNavigate]);

  useEffect(() => {
    if (auth.desks.length > 0 && !auth.desks.some((desk) => desk.id === deskId)) {
      setDeskId(auth.desks[0].id);
    }
  }, [auth.desks, deskId]);

  const refreshState = useCallback(async () => {
    if (!auth.user) return;
    try {
      const state = await getDeskState();
      setActiveTicket(state.activeTicket);
      setQueueSummary(state.queueSummary);
      if (state.activeTicket?.deskId) {
        setDeskId(state.activeTicket.deskId);
      }
      setFeedback('');
    } catch (error) {
      if (error.code === 'UNAUTHORIZED') {
        auth.logout();
        onNavigate?.('/login');
        return;
      }
      setFeedback(error.message || 'Erro ao atualizar a fila.');
    } finally {
      setLoading(false);
    }
  }, [auth, onNavigate]);

  useEffect(() => {
    if (!auth.user) return undefined;
    refreshState();
    const timer = setInterval(refreshState, 3000);
    return () => clearInterval(timer);
  }, [auth.user, refreshState]);

  function handleDeskChange(event) {
    const nextId = Number(event.target.value);
    setDeskId(nextId);
    try {
      sessionStorage.setItem(DESK_STORAGE_KEY, String(nextId));
    } catch {
      // Ignora erro de storage.
    }
  }

  async function runAction(actionFn) {
    if (busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const result = await actionFn();
      setActiveTicket(result.activeTicket);
      setQueueSummary(result.queueSummary);
    } catch (error) {
      if (error.code === 'UNAUTHORIZED') {
        auth.logout();
        onNavigate?.('/login');
        return;
      }
      setFeedback(error.message || 'Não foi possível concluir a ação.');
    } finally {
      setBusy(false);
    }
  }

  function handleLogout() {
    auth.logout();
    onNavigate?.('/login');
  }

  function handleHomeClick(event) {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate('/');
  }

  if (auth.checking || !auth.user) {
    return (
      <div className="guiche-page">
        <main className="guiche-page__main">
          <StatusMessage kind="loading" title="Verificando sessão…" />
        </main>
      </div>
    );
  }

  const ticketType = activeTicket ? getTicketType(activeTicket.type) : null;
  const split = activeTicket ? splitTicketNumber(activeTicket.number) : null;

  return (
    <div className="guiche-page">
      <header className="guiche-page__header">
        <div>
          <a href="/" className="guiche-page__brand" onClick={handleHomeClick}>
            nassauTickets
          </a>
          <p className="guiche-page__lab">Área do Atendente · Laboratório de Análises Clínicas</p>
        </div>

        <div className="guiche-page__user">
          <div className="guiche-page__user-info">
            <strong>{auth.user.name}</strong>
            <span>
              {auth.user.role === 'GESTOR' ? 'Gestor' : 'Atendente'} · Mat. {auth.user.registration}
            </span>
          </div>
          <button type="button" className="guiche-page__logout" onClick={handleLogout}>
            Sair
          </button>
        </div>
      </header>

      <main className="guiche-page__main">
        <div className="guiche-page__container">
          <section className="guiche-toolbar" aria-label="Configuração do guichê e fila">
            <div className="guiche-toolbar__desk">
              <label htmlFor="desk-select" className="guiche-toolbar__label">
                Guichê de operação
              </label>
              <select
                id="desk-select"
                className="guiche-toolbar__select"
                value={deskId}
                disabled={Boolean(activeTicket) || busy}
                onChange={handleDeskChange}
              >
                {(auth.desks.length > 0 ? auth.desks : [{ id: 1, label: 'Guichê 01' }]).map((desk) => (
                  <option key={desk.id} value={desk.id}>
                    {desk.label}
                  </option>
                ))}
              </select>
            </div>

            <ul className="guiche-queue" aria-label="Senhas aguardando na fila">
              {TICKET_TYPES.map((type) => (
                <li key={type.code} className={`guiche-queue__item guiche-queue__item--${type.code.toLowerCase()}`}>
                  <span className="guiche-queue__code">{type.code}</span>
                  <span className="guiche-queue__count">{queueSummary[type.code] ?? 0}</span>
                  <span className="guiche-queue__label">{type.label}</span>
                </li>
              ))}
            </ul>
          </section>

          {feedback && (
            <p className="guiche-feedback" role="alert">
              {feedback}
            </p>
          )}

          {loading ? (
            <StatusMessage kind="loading" title="Carregando fila…" />
          ) : activeTicket ? (
            <section
              className={`active-ticket active-ticket--${activeTicket.type.toLowerCase()}`}
              aria-labelledby="active-ticket-title"
            >
              <div className="active-ticket__band">
                <span>
                  {activeTicket.type} · {ticketType?.label ?? activeTicket.type}
                </span>
                <span className="active-ticket__state">
                  {STATUS_LABELS[activeTicket.status] ?? activeTicket.status}
                </span>
              </div>

              <div className="active-ticket__body">
                <div>
                  <h1 id="active-ticket-title" className="active-ticket__caption">
                    Senha em operação
                  </h1>
                  <p className="active-ticket__number">{split.code}</p>
                  <p className="active-ticket__meta">
                    Código completo: {activeTicket.number} · Guichê {formatDesk(activeTicket.desk ?? deskId)}
                    {activeTicket.calledAt ? ` · Chamada às ${formatTime(activeTicket.calledAt)}` : ''}
                  </p>
                </div>

                <div className="active-ticket__actions">
                  {(activeTicket.status === 'CHAMADA' || activeTicket.status === 'CHAMADA_NOVAMENTE') && (
                    <button
                      type="button"
                      className="btn guiche-btn--primary"
                      disabled={busy}
                      onClick={() => runAction(() => startService(activeTicket.id))}
                    >
                      Iniciar atendimento
                    </button>
                  )}

                  {activeTicket.status === 'CHAMADA' && (
                    <button
                      type="button"
                      className="btn guiche-btn--warning"
                      disabled={busy}
                      onClick={() => runAction(() => recallTicket(activeTicket.id))}
                    >
                      Chamar novamente
                    </button>
                  )}

                  {activeTicket.status === 'CHAMADA_NOVAMENTE' && (
                    <button
                      type="button"
                      className="btn guiche-btn--danger"
                      disabled={busy}
                      onClick={() => runAction(() => markNoShow(activeTicket.id))}
                    >
                      Não compareceu
                    </button>
                  )}

                  {activeTicket.status === 'EM_ATENDIMENTO' && (
                    <button
                      type="button"
                      className="btn guiche-btn--success"
                      disabled={busy}
                      onClick={() => runAction(() => finishService(activeTicket.id))}
                    >
                      Finalizar atendimento
                    </button>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section className="guiche-idle" aria-labelledby="idle-title">
              <h1 id="idle-title" className="guiche-idle__title">
                Guichê livre
              </h1>
              <p className="guiche-idle__text">
                {queueSummary.total > 0
                  ? `${queueSummary.total} senha(s) aguardando na fila. A prioridade segue [SP] → [SE|SG].`
                  : 'Nenhuma senha aguardando no momento. Emita uma senha no totem para testar.'}
              </p>
              <button
                type="button"
                className="btn"
                disabled={busy || queueSummary.total === 0}
                onClick={() => runAction(() => callNextTicket(deskId))}
              >
                {busy ? 'Chamando…' : 'Chamar próxima senha'}
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
