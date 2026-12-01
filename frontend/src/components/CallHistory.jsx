import { getTicketType } from '../constants/ticketTypes.js';
import { formatDesk, formatTime, splitTicketNumber } from '../utils/formatters.js';
import './CallHistory.css';

// Lista das últimas senhas chamadas, da mais nova para a mais antiga.
// Props:
//   calls -> lista de { id, number, type, desk, calledAt }
export default function CallHistory({ calls }) {
  return (
    <section className="history" aria-labelledby="history-title">
      <h2 id="history-title" className="history__title">
        Últimas chamadas
      </h2>

      {calls.length === 0 ? (
        <p className="history__empty">Nenhuma chamada anterior.</p>
      ) : (
        <ol className="history__list">
          {calls.map((call) => (
            <li key={call.id} className={`history__item history__item--${call.type.toLowerCase()}`}>
              {/* A tampa colorida lembra os tubos de coleta, como no totem. */}
              <span className="history__cap" aria-hidden="true" />
              <span className="history__number">
                {splitTicketNumber(call.number).code}
                <span className="sr-only">, {getTicketType(call.type)?.label ?? call.type}</span>
              </span>
              <span className="history__desk">
                <span className="history__desk-label">Guichê </span>
                {formatDesk(call.desk)}
              </span>
              <span className="history__time">{formatTime(call.calledAt)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
