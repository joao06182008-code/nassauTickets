import { useEffect, useState } from 'react';
import HomePage from './pages/HomePage.jsx';
import TotemPage from './pages/TotemPage.jsx';
import PainelPage from './pages/PainelPage.jsx';

const ROUTES = {
  '/': { title: 'nassauTickets | Sistema de Atendimento', Component: HomePage },
  '/totem': { title: 'Totem | nassauTickets', Component: TotemPage },
  '/painel': { title: 'Painel de Chamadas | nassauTickets', Component: PainelPage },
};

function normalizePath(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return ROUTES[clean] ? clean : '/';
}

export default function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));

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
  return <ActivePage onNavigate={navigate} />;
}
