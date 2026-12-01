import useClock from '../hooks/useClock.js';
import './Clock.css';

// Relógio do cabeçalho: hora grande e data por extenso.
export default function Clock() {
  const now = useClock();

  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <p className="clock">
      <time className="clock__time" dateTime={now.toISOString()}>
        {time}
      </time>
      <span className="clock__date">{date}</span>
    </p>
  );
}
