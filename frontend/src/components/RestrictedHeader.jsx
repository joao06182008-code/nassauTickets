import './RestrictedHeader.css';

const NAV_ITEMS = [
  { path: '/guiche', label: 'Guichê', managerOnly: false },
  { path: '/relatorios', label: 'Relatórios', managerOnly: false },
  { path: '/cadastros', label: 'Cadastros', managerOnly: true },
];

export default function RestrictedHeader({ auth, currentPath, subtitle, onNavigate }) {
  const isManager = auth?.user?.role === 'GESTOR';
  const visibleItems = NAV_ITEMS.filter((item) => !item.managerOnly || isManager);

  function handleNavClick(event, path) {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(path);
  }

  function handleLogout() {
    auth?.logout();
    onNavigate?.('/login');
  }

  return (
    <header className="restricted-header">
      <div className="restricted-header__brand-group">
        <a
          href="/"
          className="restricted-header__brand"
          onClick={(event) => handleNavClick(event, '/')}
        >
          nassauTickets
        </a>
        <p className="restricted-header__lab">{subtitle}</p>
      </div>

      <nav className="restricted-header__nav" aria-label="Navegação da área restrita">
        {visibleItems.map((item) => {
          const isCurrent = currentPath === item.path;
          return (
            <a
              key={item.path}
              href={item.path}
              aria-current={isCurrent ? 'page' : undefined}
              className={`restricted-header__link ${isCurrent ? 'restricted-header__link--active' : ''}`}
              onClick={(event) => handleNavClick(event, item.path)}
            >
              {item.label}
            </a>
          );
        })}
      </nav>

      {auth?.user && (
        <div className="restricted-header__user">
          <div className="restricted-header__user-info">
            <strong>{auth.user.name}</strong>
            <span>
              {isManager ? 'Gestor' : 'Atendente'} · Mat. {auth.user.registration}
            </span>
          </div>
          <button type="button" className="restricted-header__logout" onClick={handleLogout}>
            Sair
          </button>
        </div>
      )}
    </header>
  );
}
