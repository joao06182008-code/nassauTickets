import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'nassautickets:totem-cooldown-until';

function readCooldownUntil() {
  try {
    const value = Number(sessionStorage.getItem(STORAGE_KEY) || 0);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function computeSecondsLeft(until) {
  const diff = until - Date.now();
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

// Controla o intervalo minimo entre emissoes no totem (persiste mesmo se a aba recarregar).
export default function useEmitCooldown() {
  const [until, setUntil] = useState(() => readCooldownUntil());
  const [secondsLeft, setSecondsLeft] = useState(() => computeSecondsLeft(readCooldownUntil()));

  useEffect(() => {
    const initial = computeSecondsLeft(until);
    setSecondsLeft(initial);
    if (initial <= 0) return undefined;

    const timer = setInterval(() => {
      const next = computeSecondsLeft(until);
      setSecondsLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        try {
          sessionStorage.removeItem(STORAGE_KEY);
        } catch {
          // Ignora se sessionStorage nao estiver disponivel.
        }
      }
    }, 500);

    return () => clearInterval(timer);
  }, [until]);

  const startCooldown = useCallback((seconds) => {
    const nextUntil = Date.now() + Math.max(1, seconds) * 1000;
    try {
      sessionStorage.setItem(STORAGE_KEY, String(nextUntil));
    } catch {
      // Segue apenas em estado local.
    }
    setUntil(nextUntil);
    setSecondsLeft(Math.max(1, seconds));
  }, []);

  return { secondsLeft, isCoolingDown: secondsLeft > 0, startCooldown };
}
