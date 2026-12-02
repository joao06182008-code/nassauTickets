import './TicketCard.css';

function formatTime(isoDate) {
  return new Date(isoDate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Mostra a senha emitida, no formato de um comprovante saindo da impressora.
// Props:
//   ticket -> { number, type, issuedAt } devolvido pela API
//   label  -> nome do tipo da senha ("Geral")
export default function TicketCard({ ticket, label }) {
  // O número é YYMMDD-PPSQ. A parte do dia fica mais discreta para o cliente
  // bater o olho no que importa (tipo e sequência, como SG001).
  const [day, rest] = ticket.number.split('-');

  return (
    <div className="printer">
      <div className="printer__slot" aria-hidden="true" />
      <div className="printer__paper">
        <article className={`slip slip--${ticket.type.toLowerCase()}`}>
          <div className="slip__band">
            <span className="slip__code" aria-hidden="true">
              {ticket.type}
            </span>
            <span className="slip__label">{label}</span>
          </div>
          <div className="slip__body">
            <p className="slip__number">
              <span className="slip__day">{day}-</span>
              <span>{rest}</span>
            </p>
            <p className="slip__meta">Emitida às {formatTime(ticket.issuedAt)}</p>
          </div>
        </article>
      </div>
    </div>
  );
}
