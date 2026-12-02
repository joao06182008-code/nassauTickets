import { useCallback, useEffect, useState } from 'react';
import { getSession, login as apiLogin, logout as apiLogout } from '../services/authApi.js';

// Mantem o estado de autenticacao da area restrita (atendente e gestor).
export default function useAuth() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const current = await getSession();
      setSession(current);
      return current;
    } catch {
      setSession(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const current = await getSession();
        if (active) setSession(current);
      } catch {
        if (active) setSession(null);
      } finally {
        if (active) setChecking(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const nextSession = await apiLogin(credentials);
    setSession(nextSession);
    return nextSession;
  }, []);

  const logout = useCallback(() => {
    apiLogout();
    setSession(null);
  }, []);

  return {
    session,
    user: session?.user ?? null,
    desks: session?.desks ?? [],
    checking,
    login,
    logout,
    refreshSession,
  };
}
