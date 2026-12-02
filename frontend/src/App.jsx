import { useEffect, useState } from 'react';
import useAuth from './hooks/useAuth.js';
import HomePage from './pages/HomePage.jsx';
import TotemPage from './pages/TotemPage.jsx';
import PainelPage from './pages/PainelPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import GuichePage from './pages/GuichePage.jsx';
import CadastrosPage from './pages/CadastrosPage.jsx';
import RelatoriosPage from './pages/RelatoriosPage.jsx';

const ROUTES = {
  '/': { title: 'nassauTickets | Sistema de Atendimento', Component: HomePage },
  '/totem': { title: 'Totem | nassauTickets', Component: TotemPage },
  '/painel': { title: 'Painel de Chamadas | nassauTickets', Component: PainelPage },
  '/login': { title: 'Login | nassauTickets', Component: LoginPage },
  '/guiche': { title: 'Guichê | nassauTickets', Component: GuichePage },
  '/cadastros': { title: 'Cadastros | nassauTickets', Component: CadastrosPage },
  '/relatorios': { title: 'Relatórios | nassauTickets', Component: RelatoriosPage },
};

function normalizePath(pathname) {
  const onlyPath = String(pathname || '/').split('?')[0];
  const clean = onlyPath.replace(/\/+$/, '') || '/';
  return ROUTES[clean] ? clean : '/';
}

export default function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));
  const auth = useAuth();

  useEffect(() => {
    const handlePopState = () => {
      setPath(normalizePath(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = ROUTES[path].title;
  }, [path]);

  function navigate(nextUrl) {
    const [rawPath, query] = String(nextUrl || '/').split('?');
    const targetPath = normalizePath(rawPath);
    const fullUrl = query ? `${targetPath}?${query}` : targetPath;
    if (fullUrl === `${window.location.pathname}${window.location.search}`) return;
    window.history.pushState(null, '', fullUrl);
    setPath(targetPath);
  }

  const ActivePage = ROUTES[path].Component;
  return <ActivePage auth={auth} onNavigate={navigate} />;
}
