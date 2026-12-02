import { useEffect, useState } from 'react';
import useAuth from './hooks/useAuth.js';
import HomePage from './pages/HomePage.jsx';
import TotemPage from './pages/TotemPage.jsx';
import PainelPage from './pages/PainelPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import GuichePage from './pages/GuichePage.jsx';

const ROUTES = {
  '/': { title: 'nassauTickets | Sistema de Atendimento', Component: HomePage },
  '/totem': { title: 'Totem | nassauTickets', Component: TotemPage },
  '/painel': { title: 'Painel de Chamadas | nassauTickets', Component: PainelPage },
  '/login': { title: 'Login | nassauTickets', Component: LoginPage },
  '/guiche': { title: 'Guichê | nassauTickets', Component: GuichePage },
};

function normalizePath(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/';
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

  function navigate(nextPath) {
    const target = normalizePath(nextPath);
    if (target === path) return;
    window.history.pushState(null, '', target);
    setPath(target);
  }

  const ActivePage = ROUTES[path].Component;
  return <ActivePage auth={auth} onNavigate={navigate} />;
}
