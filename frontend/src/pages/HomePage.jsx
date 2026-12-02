import { OPENING_HOUR, CLOSING_HOUR } from '../constants/ticketTypes.js';
import './HomePage.css';

const PUBLIC_AREAS = [
  {
    path: '/totem',
    title: 'Totem do cliente',
    description: 'Emitir senha SP, SG ou SE sem login (com trava anti-duplicidade).',
    badge: 'AC · Cliente',
    tone: 'se',
  },
  {
    path: '/painel',
    title: 'Painel de chamadas',
    description: 'Últimas 5 senhas chamadas com aviso sonoro.',
    badge: 'AS · TV / Recepção',
    tone: 'sg',
  },
];

const UPCOMING_AREAS = [
  {
    title: 'Cadastros e relatórios',
    description: 'Gestão de atendentes, guichês, relatórios diários/mensais e auditoria.',
    badge: 'Gestor (em breve)',
  },
];

export default function HomePage({ auth, onNavigate }) {
  function handleLinkClick(event, path) {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(path);
  }

  const restrictedPath = auth?.user ? '/guiche' : '/login';

  return (
    <div className="home">
      <header className="home__header">
        <div>
          <p className="home__brand">nassauTickets</p>
          <p className="home__lab">Laboratório de Análises Clínicas</p>
        </div>
        <p className="home__hours">
          Expediente das {OPENING_HOUR}h às {CLOSING_HOUR}h
        </p>
      </header>

      <main className="home__main">
        <div className="home__container">
          <h1 className="home__title">Central de Acesso</h1>
          <p className="home__lead">
            Escolha qual interface deseja abrir ou testar.
          </p>

          <section className="home__section" aria-labelledby="public-title">
            <h2 id="public-title" className="home__section-title">
              Acesso público, sem login
            </h2>
            <ul className="home__grid">
              {PUBLIC_AREAS.map((area) => (
                <li key={area.path}>
                  <a
                    href={area.path}
                    className={`home-card home-card--${area.tone}`}
                    onClick={(event) => handleLinkClick(event, area.path)}
                  >
                    <span className="home-card__badge">{area.badge}</span>
                    <strong className="home-card__title">{area.title}</strong>
                    <span className="home-card__desc">{area.description}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section className="home__section" aria-labelledby="restricted-title">
            <h2 id="restricted-title" className="home__section-title">
              Área restrita, com login
            </h2>
            <ul className="home__grid">
              <li>
                <a
                  href={restrictedPath}
                  className="home-card home-card--sp"
                  onClick={(event) => handleLinkClick(event, restrictedPath)}
                >
                  <span className="home-card__badge">AA · Atendente e Gestor</span>
                  <strong className="home-card__title">
                    {auth?.user ? 'Tela do guichê' : 'Login e guichê'}
                  </strong>
                  <span className="home-card__desc">
                    {auth?.user
                      ? `Conectado como ${auth.user.name}. Abrir operação do guichê.`
                      : 'Chamar próxima senha, rechamar e atender no guichê.'}
                  </span>
                </a>
              </li>
              {UPCOMING_AREAS.map((area) => (
                <li key={area.title}>
                  <div className="home-card home-card--disabled" aria-disabled="true">
                    <span className="home-card__badge">{area.badge}</span>
                    <strong className="home-card__title">{area.title}</strong>
                    <span className="home-card__desc">{area.description}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
