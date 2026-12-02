import { useEffect, useState } from 'react';
import { isMockAuth } from '../services/authApi.js';
import './LoginPage.css';

const ALLOWED_REDIRECTS = new Set(['/guiche', '/relatorios', '/cadastros']);

function resolveNextPath(user) {
  const rawNext = new URLSearchParams(window.location.search).get('next');
  if (!rawNext || !ALLOWED_REDIRECTS.has(rawNext)) return '/guiche';
  if (rawNext === '/cadastros' && user?.role !== 'GESTOR') return '/guiche';
  return rawNext;
}

export default function LoginPage({ auth, onNavigate }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!auth.checking && auth.user) {
      onNavigate?.(resolveNextPath(auth.user));
    }
  }, [auth.checking, auth.user, onNavigate]);

  function handleHomeClick(event) {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate('/');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setError('');
    setSubmitting(true);
    try {
      const session = await auth.login({ identifier, password });
      onNavigate?.(resolveNextPath(session?.user));
    } catch (err) {
      setError(err.message || 'Não foi possível entrar. Verifique seus dados.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <header className="login-page__header">
        <div>
          <a href="/" className="login-page__brand" onClick={handleHomeClick}>
            nassauTickets
          </a>
          <p className="login-page__lab">Laboratório de Análises Clínicas</p>
        </div>
        <a href="/" className="login-page__back" onClick={handleHomeClick}>
          Voltar ao início
        </a>
      </header>

      <main className="login-page__main">
        <section className="login-card" aria-labelledby="login-title">
          <h1 id="login-title" className="login-card__title">
            Acesso Restrito
          </h1>
          <p className="login-card__lead">
            Entre com sua matrícula ou e-mail para acessar o guichê, relatórios ou cadastros.
          </p>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-form__field">
              <label htmlFor="login-identifier" className="login-form__label">
                Matrícula ou e-mail
              </label>
              <input
                id="login-identifier"
                type="text"
                className="login-form__input"
                autoComplete="username"
                placeholder="Ex.: 1001 ou atendente@nassautickets.com"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
              />
            </div>

            <div className="login-form__field">
              <label htmlFor="login-password" className="login-form__label">
                Senha
              </label>
              <input
                id="login-password"
                type="password"
                className="login-form__input"
                autoComplete="current-password"
                placeholder="Digite sua senha"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            {error && (
              <p className="login-form__error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn login-form__submit" disabled={submitting}>
              {submitting ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          {isMockAuth && (
            <aside className="login-demo" aria-label="Contas de teste">
              <p className="login-demo__title">Contas de teste (modo local):</p>
              <p className="login-demo__item">
                Atendente: <code>1001</code> ou <code>atendente@nassautickets.com</code> · senha <code>123456</code>
              </p>
              <p className="login-demo__item">
                Gestor: <code>1000</code> ou <code>gestor@nassautickets.com</code> · senha <code>123456</code>
              </p>
            </aside>
          )}
        </section>
      </main>
    </div>
  );
}
