import { useEffect, useRef, useState } from 'react';
import { getCalls, getServiceStatus } from '../services/callsApi.js';
import {
  HISTORY_SIZE,
  CALLS_POLL_MS,
  STATUS_POLL_MS,
  OFFLINE_AFTER_FAILURES,
} from '../constants/ticketTypes.js';

// Busca as chamadas no backend de tempos em tempos.
// Devolve:
//   connection -> 'connecting' (ainda não respondeu) | 'online' | 'offline'
//   service    -> 'open' | 'closed'
//   current    -> a senha chamada agora (ou null)
//   history    -> as chamadas anteriores, da mais nova para a mais antiga
export default function useCalls() {
  const [connection, setConnection] = useState('connecting');
  const [service, setService] = useState('open');
  const [calls, setCalls] = useState({ current: null, history: [] });

  const failures = useRef(0);
  const loaded = useRef(false);

  useEffect(() => {
    let active = true;
    let inFlight = false;

    async function pollCalls() {
      // Se o backend estiver lento, não empilha uma pergunta em cima da outra.
      if (inFlight) return;
      inFlight = true;

      try {
        const result = await getCalls(HISTORY_SIZE);
        if (!active) return;
        failures.current = 0;
        loaded.current = true;
        setCalls(result);
        setConnection('online');
      } catch {
        if (!active) return;
        failures.current += 1;
        // Sem nada na tela, avisa logo. Com dados na tela, tolera algumas falhas
        // (uma rede instável não deve apagar a senha que as pessoas estão lendo).
        if (!loaded.current || failures.current >= OFFLINE_AFTER_FAILURES) {
          setConnection('offline');
        }
      } finally {
        inFlight = false;
      }
    }

    async function checkService() {
      try {
        const result = await getServiceStatus();
        if (active) setService(result);
      } catch {
        // Quem decide se está offline é a busca de chamadas.
      }
    }

    pollCalls();
    checkService();
    const callsTimer = setInterval(pollCalls, CALLS_POLL_MS);
    const statusTimer = setInterval(checkService, STATUS_POLL_MS);

    return () => {
      active = false;
      clearInterval(callsTimer);
      clearInterval(statusTimer);
    };
  }, []);

  return { connection, service, current: calls.current, history: calls.history };
}
