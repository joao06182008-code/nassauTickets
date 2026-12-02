import { useEffect, useRef, useState } from 'react';
import { getCallKey, spokenCall } from '../utils/formatters.js';

// Toca um aviso sonoro e fala a senha quando chega uma chamada nova.
//
// Os navegadores só deixam uma página tocar som depois que alguém interage
// com ela. Por isso o som começa desligado e é ativado pelo botão "Ativar som"
// (basta tocar uma vez quando o painel é ligado na TV).
//
// Parâmetros:
//   call  -> a senha chamada agora (ou null)
//   ready -> true depois que o backend respondeu pela primeira vez
export default function useAnnouncer(call, ready) {
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef(null);
  // undefined = ainda não sabemos qual era a chamada ao abrir o painel.
  const lastKeyRef = useRef(undefined);
  const speakTimer = useRef(null);

  // Ao sair da página, não deixa uma fala agendada para depois.
  useEffect(() => () => clearTimeout(speakTimer.current), []);

  useEffect(() => {
    if (!ready) return;

    const callKey = getCallKey(call);
    if (callKey === lastKeyRef.current) return;

    // A chamada que já estava na tela quando o painel abriu não é anunciada.
    const isFirstLoad = lastKeyRef.current === undefined;
    lastKeyRef.current = callKey;

    if (isFirstLoad || !call || !soundOn) return;

    // A voz entra logo depois do "plim-plom".
    playChime(audioRef.current);
    clearTimeout(speakTimer.current);
    speakTimer.current = setTimeout(() => speak(spokenCall(call)), 900);
  }, [call, ready, soundOn]);

  function toggleSound() {
    if (soundOn) {
      window.speechSynthesis?.cancel();
      setSoundOn(false);
      return;
    }

    // Criado aqui, dentro do toque no botão, para o navegador liberar o áudio.
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext && !audioRef.current) audioRef.current = new AudioContext();
    audioRef.current?.resume();

    playChime(audioRef.current);
    speak('Som ativado');
    setSoundOn(true);
  }

  return { soundOn, toggleSound };
}

// "Plim-plom" de duas notas, gerado pelo próprio navegador (sem arquivo de áudio).
function playChime(context) {
  if (!context) return;

  const notes = [
    { frequency: 880, start: 0 },
    { frequency: 660, start: 0.35 },
  ];

  for (const note of notes) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime + note.start;

    oscillator.type = 'sine';
    oscillator.frequency.value = note.frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);

    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.55);
  }
}

// Fala o texto em português, se o navegador tiver voz disponível.
function speak(text) {
  const synth = window.speechSynthesis;
  if (!synth) return;

  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'pt-BR';
  utterance.rate = 0.9;
  const voice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith('pt'));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}
