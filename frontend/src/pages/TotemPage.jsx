import { useEffect, useRef, useState } from 'react';
import TicketTypeButton from '../components/TicketTypeButton.jsx';
import TicketCard from '../components/TicketCard.jsx';
import StatusMessage from '../components/StatusMessage.jsx';
import useCountdown from '../hooks/useCountdown.js';
import useEmitCooldown from '../hooks/useEmitCooldown.js';
import { emitTicket, getServiceStatus } from '../services/ticketsApi.js';
import {
  TICKET_TYPES,
  OPENING_HOUR,
  CLOSING_HOUR,
  SUCCESS_SCREEN_SECONDS,
  EMIT_COOLDOWN_SECONDS,
  STATUS_POLL_MS,
  getTicketType,
} from '../constants/ticketTypes.js';
import './TotemPage.css';

// A tela mostra uma "visão" por vez, escolhida a partir de dois estados:
//   service -> como está o laboratório: 'open' | 'closed' | 'offline'
//   status  -> o que o cliente está fazendo: 'idle' | 'loading' | 'success' | 'error'
function getView(service, status) {
  if (status !== 'idle') return status;
  if (service === 'closed') return 'closed';
  if (service === 'offline') return 'offline';
  return 'idle';
}

export default function TotemPage({ onNavigate }) {
  const [service, setService] = useState('open');
  const [status, setStatus] = useState('idle');
  const [ticket, setTicket] = useState(null);

  const viewRef = useRef(null);
  const isFirstRender = useRef(true);
  const submitting = useRef(false);

  const view = getView(service, status);

  // Pergunta ao backend se o serviço está de pé, ao abrir a tela e de tempos em tempos.
  useEffect(() => {
    let active = true;

    async function checkService() {
      try {
        const result = await getServiceStatus();
        if (active) setService(result);
      } catch {
        if (active) setService('offline');
      }
    }

    checkService();
    const timer = setInterval(checkService, STATUS_POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // Quando a tela muda, leva o foco para ela (ajuda quem usa teclado ou leitor de tela).
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    viewRef.current?.focus({ preventScroll: true });
  }, [view]);

  function backToStart() {
    setTicket(null);
    setStatus('idle');
  }

  // Depois de alguns segundos, a senha some e o totem fica pronto para o próximo cliente.
  const secondsLeft = useCountdown(status === 'success', SUCCESS_SCREEN_SECONDS, backToStart);
  const { secondsLeft: cooldownLeft, isCoolingDown, startCooldown } = useEmitCooldown();

  async function handleSelect(code) {
    // Evita duas senhas por causa de um toque duplo ou spam durante o cooldown.
    if (submitting.current || isCoolingDown) return;
    submitting.current = true;
    setStatus('loading');

    try {
      const issued = await emitTicket(code);
      startCooldown(EMIT_COOLDOWN_SECONDS);
      setTicket(issued);
      setStatus('success');
    } catch (error) {
      if (error.code === 'CLOSED') {
        setService('closed');
        setStatus('idle');
      } else if (error.code === 'RATE_LIMITED') {
        startCooldown(error.retryAfter ?? EMIT_COOLDOWN_SECONDS);
        setStatus('idle');
      } else {
        setStatus('error');
      }
    } finally {
      submitting.current = false;
    }
  }

  function handleHomeClick(event) {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate('/');
  }

  return (
    <div className="totem">
      <header className="totem__header">
        <div>
          <a href="/" className="totem__brand-link" onClick={handleHomeClick}>
            nassauTickets
          </a>
          <p className="totem__lab">Laboratório de Análises Clínicas</p>
        </div>
        <p className="totem__hours">
          Atendimento das {OPENING_HOUR}h às {CLOSING_HOUR}h
        </p>
      </header>

      <main className="totem__main">
        <section
          key={view}
          ref={viewRef}
          tabIndex={-1}
          className="totem__view"
          aria-labelledby="view-title"
        >
          {view === 'idle' && (
            <>
              <h1 id="view-title" className="totem__title">
                Retire sua senha
              </h1>
              <p className="totem__lead">Toque no tipo de atendimento que você precisa.</p>
              {isCoolingDown && (
                <p className="totem__cooldown" role="status">
                  Nova senha liberada em {cooldownLeft} s. Aguarde um instante para evitar duplicidade.
                </p>
              )}
              <ul className="totem__types">
                {TICKET_TYPES.map((type) => (
                  <li key={type.code}>
                    <TicketTypeButton
                      code={type.code}
                      label={type.label}
                      description={type.description}
                      disabled={isCoolingDown}
                      onSelect={handleSelect}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}

          {view === 'loading' && (
            <StatusMessage kind="loading" title="Emitindo sua senha…" message="Aguarde um instante." />
          )}

          {view === 'success' && ticket && (
            <>
              <h1 id="view-title" className="totem__title">
                Sua senha
              </h1>
              <TicketCard ticket={ticket} label={getTicketType(ticket.type)?.label ?? ticket.type} />
              <p className="totem__lead totem__lead--after">
                Acompanhe a chamada no painel. Esta tela volta ao início em {secondsLeft} s.
              </p>
              <button type="button" className="btn" disabled={isCoolingDown} onClick={backToStart}>
                {isCoolingDown ? `Nova senha em ${cooldownLeft} s` : 'Retirar outra senha'}
              </button>
            </>
          )}

          {view === 'error' && (
            <StatusMessage
              kind="error"
              title="Não foi possível emitir sua senha"
              message="O sistema não respondeu. Tente de novo ou procure a recepção."
              actionLabel="Tentar de novo"
              onAction={backToStart}
            />
          )}

          {view === 'closed' && (
            <StatusMessage
              kind="closed"
              title="Atendimento encerrado"
              message={`Atendemos das ${OPENING_HOUR}h às ${CLOSING_HOUR}h. Volte no próximo horário de atendimento.`}
            />
          )}

          {view === 'offline' && (
            <StatusMessage
              kind="error"
              title="Totem indisponível"
              message="Não conseguimos falar com o sistema agora. Procure a recepção para retirar sua senha."
            />
          )}
        </section>
      </main>

      <footer className="totem__footer">
        Você não precisa informar nome nem documento para retirar a senha.
      </footer>
    </div>
  );
}
