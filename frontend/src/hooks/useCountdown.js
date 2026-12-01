import { useEffect, useRef, useState } from 'react';

// Contagem regressiva em segundos.
// Enquanto `running` for true, diminui 1 por segundo; ao chegar a zero chama `onFinish`.
// Quando `running` volta a false, a contagem reinicia.
export default function useCountdown(running, seconds, onFinish) {
  const [remaining, setRemaining] = useState(seconds);
  const onFinishRef = useRef(onFinish);

  // Guarda sempre a versão mais recente da função, sem reiniciar o relógio.
  useEffect(() => {
    onFinishRef.current = onFinish;
  });

  useEffect(() => {
    setRemaining(seconds);
    if (!running) return undefined;

    const id = setInterval(() => {
      setRemaining((current) => current - 1);
    }, 1000);

    return () => clearInterval(id);
  }, [running, seconds]);

  useEffect(() => {
    if (running && remaining <= 0) onFinishRef.current();
  }, [running, remaining]);

  return remaining;
}
