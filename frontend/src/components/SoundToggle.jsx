import './SoundToggle.css';

// Botão para ligar e desligar o aviso sonoro das chamadas.
// Props:
//   on       -> true quando o som está ligado
//   onToggle -> função chamada ao tocar no botão
export default function SoundToggle({ on, onToggle }) {
  return (
    <button
      type="button"
      className={`sound-toggle${on ? ' sound-toggle--on' : ''}`}
      aria-pressed={on}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" />
        {on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="m17 9 5 6m0-6-5 6" />}
      </svg>
      {on ? 'Som ligado' : 'Ativar som'}
    </button>
  );
}
