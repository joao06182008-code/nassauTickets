import { useEffect, useState } from 'react';

// Hora atual, atualizada na virada de cada minuto.
export default function useClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer;

    function schedule() {
      const msToNextMinute = 60000 - (Date.now() % 60000);
      timer = setTimeout(() => {
        setNow(new Date());
        schedule();
      }, msToNextMinute + 50);
    }

    schedule();
    return () => clearTimeout(timer);
  }, []);

  return now;
}
