import CurrentCall from '../components/CurrentCall.jsx';
import CallHistory from '../components/CallHistory.jsx';
import Clock from '../components/Clock.jsx';
import SoundToggle from '../components/SoundToggle.jsx';
import StatusMessage from '../components/StatusMessage.jsx';
import useCalls from '../hooks/useCalls.js';
import useAnnouncer from '../hooks/useAnnouncer.js';
import { OPENING_HOUR, CLOSING_HOUR, getTicketType } from '../constants/ticketTypes.js';
import { getCallKey, spokenCall } from '../utils/formatters.js';
import './PainelPage.css';

// O painel mostra uma "visão" por vez, escolhida a partir de três informações:
//   connection -> 'connecting' | 'online' | 'offline'
//   service    -> 'open' | 'closed'
//   current    -> a senha chamada agora (ou null)
// Se a conexão cai mas já havia uma senha na tela, ela continua visível com um aviso.
function getView(connection, service, current) {
  if (connection === 'connecting') return 'loading';
  if (service === 'closed') return 'closed';
  if (connection === 'offline' && !current) return 'offline';
  if (!current) return 'waiting';
  return 'board';
}

export default function PainelPage({ onNavigate }) {
  const { connection, service, current, history } = useCalls();
  const { soundOn, toggleSound } = useAnnouncer(current, connection !== 'connecting');

  const view = getView(connection, service, current);
  const staleData = view === 'board' && connection === 'offline';

  function handleHomeClick(event) {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate('/');
  }

  return (
    <div className="painel">
      <header className="painel__header">
        <div>
          <a href="/" className="painel__brand-link" onClick={handleHomeClick}>
            nassauTickets
          </a>
          <p className="painel__lab">Laboratório de Análises Clínicas</p>
        </div>
        <Clock />
      </header>

      {staleData && (
        <p className="painel__warning" role="status">
          Sem conexão com o sistema. As informações podem estar desatualizadas.
        </p>
      )}

      <main className="painel__main">
        {view === 'board' && (
          <div className="painel__board">
            <h1 className="sr-only">Painel de chamadas</h1>
            <CurrentCall
              key={getCallKey(current)}
              call={current}
              label={getTicketType(current.type)?.label ?? current.type}
            />
            <CallHistory calls={history} />
          </div>
        )}

        {view === 'loading' && (
          <StatusMessage kind="loading" title="Conectando ao sistema…" message="Aguarde um instante." />
        )}

        {view === 'waiting' && (
          <StatusMessage
            kind="waiting"
            title="Aguardando a primeira chamada"
            message="Retire sua senha no totem e fique de olho neste painel."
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
            title="Painel indisponível"
            message="Não conseguimos falar com o sistema agora. Fique atento à chamada da recepção."
          />
        )}
      </main>

      {/* Leitores de tela anunciam cada chamada nova, mesmo com o som desligado. */}
      <p className="sr-only" aria-live="polite">
        {current && view === 'board' ? spokenCall(current) : ''}
      </p>

      <footer className="painel__footer">
        <p className="painel__note">Senhas prioritárias são chamadas com preferência, conforme a lei.</p>
        <SoundToggle on={soundOn} onToggle={toggleSound} />
      </footer>
    </div>
  );
}
