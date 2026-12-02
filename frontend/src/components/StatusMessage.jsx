import './StatusMessage.css';

const ICONS = {
  loading: (
    <svg viewBox="0 0 48 48" className="status-message__spinner" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
      <circle cx="24" cy="24" r="18" opacity="0.2" />
      <path d="M24 6a18 18 0 0 1 18 18" />
    </svg>
  ),
  waiting: (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="8" width="32" height="32" rx="6" />
      <path d="M16 20h16M16 28h10" />
    </svg>
  ),
  closed: (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="24" cy="24" r="19" />
      <path d="M24 13v11l7 5" />
    </svg>
  ),
  error: (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 5 3 42h42L24 5Z" />
      <path d="M24 19v11M24 36.5v.5" />
    </svg>
  ),
};

// Mensagem de estado da tela: carregando, fora do expediente ou erro.
// Props:
//   kind        -> 'loading' | 'closed' | 'error'
//   title       -> frase principal
//   message     -> explicação opcional
//   actionLabel -> texto do botão opcional (só aparece junto com onAction)
//   onAction    -> função chamada ao tocar no botão
export default function StatusMessage({ kind, title, message, actionLabel, onAction }) {
  return (
    <div
      className={`status-message status-message--${kind}`}
      role={kind === 'error' ? 'alert' : undefined}
    >
      <span className="status-message__icon" aria-hidden="true">
        {ICONS[kind]}
      </span>
      <h1 id="view-title" className="status-message__title">
        {title}
      </h1>
      {message && <p className="status-message__text">{message}</p>}
      {actionLabel && onAction && (
        <button type="button" className="btn" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
