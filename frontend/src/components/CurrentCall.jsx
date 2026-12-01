import { formatDesk, isRecallCall, splitTicketNumber } from '../utils/formatters.js';
import './CurrentCall.css';

// A senha que está sendo chamada agora, em destaque.
// Quem usa este componente deve passar key={getCallKey(call)}: assim, a cada
// chamada ou rechamada ele é montado de novo e a animação de destaque roda outra vez.
// Props:
//   call  -> { id, number, type, desk, calledAt, isRecall?, status? } devolvido pela API
//   label -> nome do tipo da senha ("Geral")
export default function CurrentCall({ call, label }) {
  const { day, code } = splitTicketNumber(call.number);
  const recall = isRecallCall(call);

  return (
    <article
      className={`current current--${call.type.toLowerCase()}${recall ? ' current--recall' : ''}`}
      aria-labelledby="current-title"
    >
      <div className="current__band">
        <span className="current__code" aria-hidden="true">
          {call.type}
        </span>
        <span>{label}</span>
        {recall && <span className="current__recall">Última chamada</span>}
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
