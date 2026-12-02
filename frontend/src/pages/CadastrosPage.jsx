import { useCallback, useEffect, useState } from 'react';
import RestrictedHeader from '../components/RestrictedHeader.jsx';
import StatusMessage from '../components/StatusMessage.jsx';
import {
  createDesk,
  createUser,
  discardPendingTickets,
  listDesks,
  listTicketTypes,
  listUsers,
  setDeskStatus,
  setUserStatus,
  updateDesk,
  updateTicketType,
  updateUser,
} from '../services/adminApi.js';
import { formatDesk } from '../utils/formatters.js';
import './CadastrosPage.css';

const TABS = [
  { id: 'users', label: 'Atendentes e Gestores' },
  { id: 'desks', label: 'Guichês' },
  { id: 'types', label: 'Tipos de Senha' },
];

const EMPTY_USER_FORM = {
  id: null,
  name: '',
  registration: '',
  email: '',
  role: 'ATENDENTE',
  password: '',
};

const EMPTY_DESK_FORM = {
  id: null,
  number: '',
  label: '',
};

export default function CadastrosPage({ auth, onNavigate }) {
  const [activeTab, setActiveTab] = useState('users');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ kind: '', text: '' });

  const [users, setUsers] = useState([]);
  const [desks, setDesks] = useState([]);
  const [ticketTypes, setTicketTypes] = useState([]);

  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);
  const [deskForm, setDeskForm] = useState(EMPTY_DESK_FORM);
  const [typeDrafts, setTypeDrafts] = useState({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isManager = auth?.user?.role === 'GESTOR';

  useEffect(() => {
    if (!auth.checking && !auth.user) {
      onNavigate?.('/login');
    }
  }, [auth.checking, auth.user, onNavigate]);

  const loadAll = useCallback(async () => {
    if (!auth.user || !isManager) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [usersData, desksData, typesData] = await Promise.all([
        listUsers(),
        listDesks(),
        listTicketTypes(),
      ]);
      setUsers(usersData);
      setDesks(desksData);
      setTicketTypes(typesData);
      setTypeDrafts(
        Object.fromEntries(
          typesData.map((item) => [item.code, { label: item.label, description: item.description }])
        )
      );
    } catch (error) {
      if (error.code === 'UNAUTHORIZED') {
        auth.logout();
        onNavigate?.('/login');
        return;
      }
      setFeedback({ kind: 'error', text: error.message || 'Não foi possível carregar os cadastros.' });
    } finally {
      setLoading(false);
    }
  }, [auth, isManager, onNavigate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function notify(kind, text) {
    setFeedback({ kind, text });
  }

  async function handleUserSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback({ kind: '', text: '' });

    try {
      if (userForm.id) {
        const payload = {
          name: userForm.name,
          registration: userForm.registration,
          email: userForm.email,
          role: userForm.role,
        };
        if (userForm.password.trim()) {
          payload.password = userForm.password;
        }
        const updated = await updateUser(userForm.id, payload);
        setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setUserForm(EMPTY_USER_FORM);
        notify('success', `Usuário "${updated.name}" atualizado com sucesso.`);
      } else {
        const created = await createUser({
          name: userForm.name,
          registration: userForm.registration,
          email: userForm.email,
          role: userForm.role,
          password: userForm.password,
        });
        setUsers((prev) => [...prev, created]);
        setUserForm(EMPTY_USER_FORM);
        notify('success', `Usuário "${created.name}" cadastrado com sucesso.`);
      }
    } catch (error) {
      notify('error', error.message || 'Erro ao salvar usuário.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleUser(user) {
    if (busy) return;
    setBusy(true);
    setFeedback({ kind: '', text: '' });
    try {
      const updated = await setUserStatus(user.id, !user.active);
      setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      notify(
        'success',
        `Usuário "${updated.name}" ${updated.active ? 'reativado' : 'desativado'} com sucesso.`
      );
    } catch (error) {
      notify('error', error.message || 'Não foi possível alterar o status do usuário.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeskSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback({ kind: '', text: '' });

    try {
      if (deskForm.id) {
        const updated = await updateDesk(deskForm.id, {
          number: Number(deskForm.number),
          label: deskForm.label,
        });
        setDesks((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)).sort((a, b) => a.number - b.number)
        );
        setDeskForm(EMPTY_DESK_FORM);
        notify('success', `${updated.label} atualizado com sucesso.`);
      } else {
        const created = await createDesk({
          number: Number(deskForm.number),
          label: deskForm.label,
        });
        setDesks((prev) => [...prev, created].sort((a, b) => a.number - b.number));
        setDeskForm(EMPTY_DESK_FORM);
        notify('success', `${created.label} cadastrado com sucesso.`);
      }
      await auth.refreshSession?.();
    } catch (error) {
      notify('error', error.message || 'Erro ao salvar guichê.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDesk(desk) {
    if (busy) return;
    setBusy(true);
    setFeedback({ kind: '', text: '' });
    try {
      const updated = await setDeskStatus(desk.id, !desk.active);
      setDesks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      await auth.refreshSession?.();
      notify(
        'success',
        `${updated.label} ${updated.active ? 'ativado' : 'desativado'} com sucesso.`
      );
    } catch (error) {
      notify('error', error.message || 'Não foi possível alterar o status do guichê.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTicketType(code) {
    if (busy) return;
    const draft = typeDrafts[code];
    if (!draft) return;

    setBusy(true);
    setFeedback({ kind: '', text: '' });
    try {
      const updated = await updateTicketType(code, draft);
      setTicketTypes((prev) => prev.map((item) => (item.code === updated.code ? updated : item)));
      notify('success', `Tipo de senha ${updated.code} atualizado com sucesso.`);
    } catch (error) {
      notify('error', error.message || 'Erro ao atualizar tipo de senha.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscardPending() {
    if (busy) return;
    setBusy(true);
    setFeedback({ kind: '', text: '' });
    try {
      const result = await discardPendingTickets();
      setConfirmDiscard(false);
      notify(
        'success',
        result.discardedCount > 0
          ? `${result.discardedCount} senha(s) aguardando na fila foram descartadas com registro em auditoria.`
          : 'Não há senhas pendentes na fila para descartar.'
      );
    } catch (error) {
      notify('error', error.message || 'Erro ao descartar senhas pendentes.');
    } finally {
      setBusy(false);
    }
  }

  if (auth.checking || !auth.user) {
    return (
      <div className="admin-page">
        <main className="admin-page__main">
          <StatusMessage kind="loading" title="Verificando sessão…" />
        </main>
      </div>
    );
  }

  if (!isManager) {
    return (
      <div className="admin-page">
        <RestrictedHeader
          auth={auth}
          currentPath="/cadastros"
          subtitle="Cadastros · Acesso Restrito"
          onNavigate={onNavigate}
        />
        <main className="admin-page__main">
          <div className="admin-page__container">
            <StatusMessage
              kind="error"
              title="Acesso exclusivo do gestor"
              detail="A gestão de atendentes, guichês e tipos de senha é permitida apenas para usuários com perfil Gestor."
              action={
                <button type="button" className="btn" onClick={() => onNavigate?.('/guiche')}>
                  Voltar ao guichê
                </button>
              }
            />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <RestrictedHeader
        auth={auth}
        currentPath="/cadastros"
        subtitle="Cadastros do Sistema · Perfil Gestor"
        onNavigate={onNavigate}
      />

      <main className="admin-page__main">
        <div className="admin-page__container">
          <div className="admin-head">
            <div>
              <h1 className="admin-head__title">Cadastros</h1>
              <p className="admin-head__lead">
                Gerencie atendentes, guichês ativos, descrições de senhas e encerramento de expediente.
              </p>
            </div>

            <div className="admin-tabs" role="tablist" aria-label="Seções de cadastro">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`admin-tab ${activeTab === tab.id ? 'admin-tab--active' : ''}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setFeedback({ kind: '', text: '' });
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {feedback.text && (
            <p
              className={`admin-feedback admin-feedback--${feedback.kind || 'info'}`}
              role={feedback.kind === 'error' ? 'alert' : 'status'}
            >
              {feedback.text}
            </p>
          )}

          {loading ? (
            <StatusMessage kind="loading" title="Carregando cadastros…" />
          ) : (
            <>
              {activeTab === 'users' && (
                <section className="admin-split" aria-label="Cadastro de usuários">
                  <form className="admin-card admin-form" onSubmit={handleUserSubmit}>
                    <div className="admin-card__head">
                      <h2 className="admin-card__title">
                        {userForm.id ? 'Editar usuário' : 'Novo usuário'}
                      </h2>
                      {userForm.id && (
                        <button
                          type="button"
                          className="admin-link-btn"
                          onClick={() => setUserForm(EMPTY_USER_FORM)}
                        >
                          Cancelar edição
                        </button>
                      )}
                    </div>

                    <div className="admin-field">
                      <label htmlFor="user-name" className="admin-field__label">
                        Nome completo
                      </label>
                      <input
                        id="user-name"
                        type="text"
                        className="admin-field__input"
                        placeholder="Ex.: Maria Clara Silva"
                        value={userForm.name}
                        onChange={(e) => setUserForm((prev) => ({ ...prev, name: e.target.value }))}
                        required
                      />
                    </div>

                    <div className="admin-form__row">
                      <div className="admin-field">
                        <label htmlFor="user-reg" className="admin-field__label">
                          Matrícula
                        </label>
                        <input
                          id="user-reg"
                          type="text"
                          className="admin-field__input"
                          placeholder="Ex.: 1002"
                          value={userForm.registration}
                          onChange={(e) =>
                            setUserForm((prev) => ({ ...prev, registration: e.target.value }))
                          }
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="user-role" className="admin-field__label">
                          Perfil
                        </label>
                        <select
                          id="user-role"
                          className="admin-field__input"
                          value={userForm.role}
                          onChange={(e) => setUserForm((prev) => ({ ...prev, role: e.target.value }))}
                        >
                          <option value="ATENDENTE">Atendente</option>
                          <option value="GESTOR">Gestor</option>
                        </select>
                      </div>
                    </div>

                    <div className="admin-field">
                      <label htmlFor="user-email" className="admin-field__label">
                        E-mail
                      </label>
                      <input
                        id="user-email"
                        type="email"
                        className="admin-field__input"
                        placeholder="Ex.: maria@nassautickets.com"
                        value={userForm.email}
                        onChange={(e) => setUserForm((prev) => ({ ...prev, email: e.target.value }))}
                        required
                      />
                    </div>

                    <div className="admin-field">
                      <label htmlFor="user-password" className="admin-field__label">
                        {userForm.id ? 'Nova senha (opcional)' : 'Senha inicial'}
                      </label>
                      <input
                        id="user-password"
                        type="password"
                        className="admin-field__input"
                        placeholder={userForm.id ? 'Deixe em branco para manter' : 'Mínimo 6 caracteres'}
                        value={userForm.password}
                        onChange={(e) =>
                          setUserForm((prev) => ({ ...prev, password: e.target.value }))
                        }
                        minLength={userForm.id && !userForm.password ? undefined : 6}
                        required={!userForm.id}
                      />
                    </div>

                    <button type="submit" className="btn admin-submit" disabled={busy}>
                      {busy ? 'Salvando…' : userForm.id ? 'Salvar alterações' : 'Cadastrar usuário'}
                    </button>
                  </form>

                  <div className="admin-card">
                    <div className="admin-card__head">
                      <h2 className="admin-card__title">Equipe cadastrada ({users.length})</h2>
                    </div>

                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Nome / E-mail</th>
                            <th>Matrícula</th>
                            <th>Perfil</th>
                            <th>Status</th>
                            <th className="admin-table__actions-col">Ações</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.map((user) => (
                            <tr key={user.id} className={!user.active ? 'admin-row--inactive' : ''}>
                              <td>
                                <strong>{user.name}</strong>
                                <div className="admin-subtext">{user.email}</div>
                              </td>
                              <td className="admin-mono">{user.registration}</td>
                              <td>
                                <span
                                  className={`admin-pill ${
                                    user.role === 'GESTOR' ? 'admin-pill--sp' : 'admin-pill--sg'
                                  }`}
                                >
                                  {user.role === 'GESTOR' ? 'Gestor' : 'Atendente'}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`admin-pill ${
                                    user.active ? 'admin-pill--se' : 'admin-pill--muted'
                                  }`}
                                >
                                  {user.active ? 'Ativo' : 'Inativo'}
                                </span>
                              </td>
                              <td className="admin-table__actions">
                                <button
                                  type="button"
                                  className="admin-small-btn"
                                  disabled={busy}
                                  onClick={() =>
                                    setUserForm({
                                      id: user.id,
                                      name: user.name,
                                      registration: user.registration,
                                      email: user.email,
                                      role: user.role,
                                      password: '',
                                    })
                                  }
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className={`admin-small-btn ${
                                    user.active ? 'admin-small-btn--danger' : 'admin-small-btn--success'
                                  }`}
                                  disabled={busy || user.id === auth.user.id}
                                  title={
                                    user.id === auth.user.id
                                      ? 'Você não pode desativar o próprio usuário'
                                      : undefined
                                  }
                                  onClick={() => handleToggleUser(user)}
                                >
                                  {user.active ? 'Desativar' : 'Reativar'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {activeTab === 'desks' && (
                <section className="admin-split" aria-label="Cadastro de guichês">
                  <form className="admin-card admin-form" onSubmit={handleDeskSubmit}>
                    <div className="admin-card__head">
                      <h2 className="admin-card__title">
                        {deskForm.id ? 'Editar guichê' : 'Novo guichê'}
                      </h2>
                      {deskForm.id && (
                        <button
                          type="button"
                          className="admin-link-btn"
                          onClick={() => setDeskForm(EMPTY_DESK_FORM)}
                        >
                          Cancelar edição
                        </button>
                      )}
                    </div>

                    <div className="admin-field">
                      <label htmlFor="desk-number" className="admin-field__label">
                        Número do guichê
                      </label>
                      <input
                        id="desk-number"
                        type="number"
                        min="1"
                        max="99"
                        className="admin-field__input"
                        placeholder="Ex.: 5"
                        value={deskForm.number}
                        onChange={(e) => {
                          const num = e.target.value;
                          setDeskForm((prev) => ({
                            ...prev,
                            number: num,
                            label:
                              !prev.id && (!prev.label || /^Guichê \d{2}$/.test(prev.label))
                                ? num
                                  ? `Guichê ${formatDesk(num)}`
                                  : ''
                                : prev.label,
                          }));
                        }}
                        required
                      />
                    </div>

                    <div className="admin-field">
                      <label htmlFor="desk-label" className="admin-field__label">
                        Descrição
                      </label>
                      <input
                        id="desk-label"
                        type="text"
                        className="admin-field__input"
                        placeholder="Ex.: Guichê 05"
                        value={deskForm.label}
                        onChange={(e) => setDeskForm((prev) => ({ ...prev, label: e.target.value }))}
                        required
                      />
                    </div>

                    <button type="submit" className="btn admin-submit" disabled={busy}>
                      {busy ? 'Salvando…' : deskForm.id ? 'Salvar alterações' : 'Cadastrar guichê'}
                    </button>
                  </form>

                  <div className="admin-card">
                    <div className="admin-card__head">
                      <h2 className="admin-card__title">Guichês cadastrados ({desks.length})</h2>
                    </div>

                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Nº</th>
                            <th>Descrição</th>
                            <th>Último atendente</th>
                            <th>Status</th>
                            <th className="admin-table__actions-col">Ações</th>
                          </tr>
                        </thead>
                        <tbody>
                          {desks.map((desk) => (
                            <tr key={desk.id} className={!desk.active ? 'admin-row--inactive' : ''}>
                              <td className="admin-mono">
                                <strong>{formatDesk(desk.number)}</strong>
                              </td>
                              <td>{desk.label}</td>
                              <td>{desk.attendantName || 'Livre'}</td>
                              <td>
                                <span
                                  className={`admin-pill ${
                                    desk.active ? 'admin-pill--se' : 'admin-pill--muted'
                                  }`}
                                >
                                  {desk.active ? 'Ativo' : 'Inativo'}
                                </span>
                              </td>
                              <td className="admin-table__actions">
                                <button
                                  type="button"
                                  className="admin-small-btn"
                                  disabled={busy}
                                  onClick={() =>
                                    setDeskForm({
                                      id: desk.id,
                                      number: String(desk.number),
                                      label: desk.label,
                                    })
                                  }
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className={`admin-small-btn ${
                                    desk.active ? 'admin-small-btn--danger' : 'admin-small-btn--success'
                                  }`}
                                  disabled={busy}
                                  onClick={() => handleToggleDesk(desk)}
                                >
                                  {desk.active ? 'Desativar' : 'Ativar'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {activeTab === 'types' && (
                <section className="admin-types-section" aria-label="Tipos de senha e expediente">
                  <div className="admin-types-grid">
                    {ticketTypes.map((type) => {
                      const draft = typeDrafts[type.code] || {
                        label: type.label,
                        description: type.description,
                      };
                      return (
                        <div
                          key={type.code}
                          className={`admin-card admin-type-card admin-type-card--${type.code.toLowerCase()}`}
                        >
                          <div className="admin-type-card__head">
                            <span className="admin-type-card__code">{type.code}</span>
                            <span className="admin-type-card__weight">
                              Prioridade peso {type.priorityWeight}
                            </span>
                          </div>

                          <div className="admin-field">
                            <label htmlFor={`type-label-${type.code}`} className="admin-field__label">
                              Nome exibido
                            </label>
                            <input
                              id={`type-label-${type.code}`}
                              type="text"
                              className="admin-field__input"
                              value={draft.label}
                              onChange={(e) =>
                                setTypeDrafts((prev) => ({
                                  ...prev,
                                  [type.code]: { ...draft, label: e.target.value },
                                }))
                              }
                            />
                          </div>

                          <div className="admin-field">
                            <label htmlFor={`type-desc-${type.code}`} className="admin-field__label">
                              Descrição
                            </label>
                            <textarea
                              id={`type-desc-${type.code}`}
                              rows="2"
                              className="admin-field__input admin-field__textarea"
                              value={draft.description}
                              onChange={(e) =>
                                setTypeDrafts((prev) => ({
                                  ...prev,
                                  [type.code]: { ...draft, description: e.target.value },
                                }))
                              }
                            />
                          </div>

                          <button
                            type="button"
                            className="btn admin-submit"
                            disabled={busy}
                            onClick={() => handleSaveTicketType(type.code)}
                          >
                            Salvar {type.code}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="admin-card admin-danger-zone">
                    <div>
                      <h2 className="admin-card__title">Encerramento de expediente</h2>
                      <p className="admin-subtext">
                        Conforme a regra do laboratório, ao final do expediente (17h) as senhas que
                        permanecerem aguardando na fila podem ser descartadas em lote com registro na
                        auditoria.
                      </p>
                    </div>

                    {!confirmDiscard ? (
                      <button
                        type="button"
                        className="btn admin-btn--danger"
                        disabled={busy}
                        onClick={() => setConfirmDiscard(true)}
                      >
                        Descartar senhas pendentes
                      </button>
                    ) : (
                      <div className="admin-confirm">
                        <span className="admin-confirm__text">
                          Confirmar descarte de todas as senhas aguardando?
                        </span>
                        <div className="admin-confirm__actions">
                          <button
                            type="button"
                            className="admin-small-btn admin-small-btn--danger"
                            disabled={busy}
                            onClick={handleDiscardPending}
                          >
                            Sim, descartar
                          </button>
                          <button
                            type="button"
                            className="admin-small-btn"
                            disabled={busy}
                            onClick={() => setConfirmDiscard(false)}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
