import { formatDesk, splitTicketNumber } from '../utils/formatters.js';
import './CurrentCall.css';

// A senha que está sendo chamada agora, em destaque.
// Quem usa este componente deve passar key={call.id}: assim, a cada chamada
// nova ele é montado de novo e a animação de destaque roda outra vez.
// Props:
//   call  -> { id, number, type, desk, calledAt } devolvido pela API
//   label -> nome do tipo da senha ("Geral")
export default function CurrentCall({ call, label }) {
  const { day, code } = splitTicketNumber(call.number);

  return (
    <article className={`current current--${call.type.toLowerCase()}`} aria-labelledby="current-title">
      <div className="current__band">
        <span className="current__code" aria-hidden="true">
          {call.type}
        </span>
        <span>{label}</span>
      </div>

      <div className="current__body">
        <div className="current__ticket">
          <h2 id="current-title" className="current__caption">
            Senha
          </h2>
          <p className="current__number">{code}</p>
          {day && <p className="current__day">{day}</p>}
        </div>

        <div className="current__desk">
          <p className="current__caption current__caption--desk">Guichê</p>
          <p className="current__desk-number">{formatDesk(call.desk)}</p>
        </div>
      </div>
    </article>
  );
}
