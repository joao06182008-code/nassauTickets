import { getTicketType } from '../constants/ticketTypes.js';
import { formatDesk, formatTime, getCallKey, isRecallCall, splitTicketNumber } from '../utils/formatters.js';
import './CallHistory.css';

// Lista das últimas senhas chamadas, da mais nova para a mais antiga.
// Props:
//   calls -> lista de { id, number, type, desk, calledAt, isRecall?, status? }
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
          {calls.map((call) => {
            const recall = isRecallCall(call);
            return (
              <li key={getCallKey(call)} className={`history__item history__item--${call.type.toLowerCase()}`}>
                {/* A tampa colorida lembra os tubos de coleta, como no totem. */}
                <span className="history__cap" aria-hidden="true" />
                <span className="history__number">
                  {splitTicketNumber(call.number).code}
                  {recall && <span className="history__recall">Última chamada</span>}
                  <span className="sr-only">, {getTicketType(call.type)?.label ?? call.type}</span>
                </span>
                <span className="history__desk">
                  <span className="history__desk-label">Guichê </span>
                  {formatDesk(call.desk)}
                </span>
                <span className="history__time">{formatTime(call.calledAt)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
