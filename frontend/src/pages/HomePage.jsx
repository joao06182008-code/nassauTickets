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

export default function HomePage({ auth, onNavigate }) {
  function handleLinkClick(event, path) {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(path);
  }

  const isLoggedIn = Boolean(auth?.user);
  const isManager = auth?.user?.role === 'GESTOR';

  const guichePath = isLoggedIn ? '/guiche' : '/login?next=/guiche';
  const relatoriosPath = isLoggedIn ? '/relatorios' : '/login?next=/relatorios';
  const cadastrosPath = isLoggedIn ? '/cadastros' : '/login?next=/cadastros';
  const cadastrosLocked = isLoggedIn && !isManager;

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
                  href={guichePath}
                  className="home-card home-card--sp"
                  onClick={(event) => handleLinkClick(event, guichePath)}
                >
                  <span className="home-card__badge">AA · Atendente e Gestor</span>
                  <strong className="home-card__title">
                    {isLoggedIn ? 'Tela do guichê' : 'Login e guichê'}
                  </strong>
                  <span className="home-card__desc">
                    {isLoggedIn
                      ? `Conectado como ${auth.user.name}. Abrir operação do guichê.`
                      : 'Chamar próxima senha, rechamar e atender no guichê.'}
                  </span>
                </a>
              </li>

              <li>
                {cadastrosLocked ? (
                  <div className="home-card home-card--disabled" aria-disabled="true">
                    <span className="home-card__badge">Somente gestor</span>
                    <strong className="home-card__title">Cadastros</strong>
                    <span className="home-card__desc">
                      Disponível apenas para contas com perfil Gestor (você entrou como Atendente).
                    </span>
                  </div>
                ) : (
                  <a
                    href={cadastrosPath}
                    className="home-card home-card--sp"
                    onClick={(event) => handleLinkClick(event, cadastrosPath)}
                  >
                    <span className="home-card__badge">Somente gestor</span>
                    <strong className="home-card__title">Cadastros</strong>
                    <span className="home-card__desc">
                      Gerenciar atendentes, guichês, tipos de senha e encerramento do expediente.
                    </span>
                  </a>
                )}
              </li>

              <li>
                <a
                  href={relatoriosPath}
                  className="home-card home-card--sp"
                  onClick={(event) => handleLinkClick(event, relatoriosPath)}
                >
                  <span className="home-card__badge">Diário e mensal</span>
                  <strong className="home-card__title">Relatórios</strong>
                  <span className="home-card__desc">
                    Consolidado por tipo, tempo médio (TMA/TME), detalhamento de senhas e auditoria.
                  </span>
                </a>
              </li>
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
