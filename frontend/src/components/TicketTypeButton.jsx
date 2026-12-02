import './TicketTypeButton.css';

// Botão grande para escolher um tipo de senha.
// Props:
//   code        -> 'SP' | 'SG' | 'SE'
//   label       -> nome do atendimento ("Prioritária")
//   description -> explicação curta
//   onSelect    -> função chamada com o código quando o cliente toca no botão
export default function TicketTypeButton({ code, label, description, disabled = false, onSelect }) {
  return (
    <button
      type="button"
      className={`type-btn type-btn--${code.toLowerCase()}`}
      disabled={disabled}
      onClick={() => onSelect(code)}
    >
      <span className="type-btn__cap" aria-hidden="true">
        {code}
      </span>
      <span>
        <span className="type-btn__label">{label}</span>
        <span className="type-btn__desc">{description}</span>
      </span>
    </button>
  );
}
