'use client';
// Speak instead of typing. Uses the browser's own speech recognition (Chrome, Edge, Safari 14.5+).
// Where it isn't available, `supported` is false and the typing box is all you get.
import { useEffect, useRef, useState } from 'react';

export default function useSpeech({ onText, lang = 'en-US' } = {}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const rec = useRef(null);
  const cb = useRef(onText); cb.current = onText;

  useEffect(() => { setSupported(!!(window.SpeechRecognition || window.webkitSpeechRecognition)); }, []);

  function start() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    setError('');
    const r = new SR();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      let fin = ''; let mid = '';
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (mid += e.results[i][0].transcript));
      if (fin) cb.current?.(fin.trim());
      setInterim(mid);
    };
    r.onerror = (e) => setError(e.error === 'not-allowed' ? 'Microphone is blocked. Allow it in your browser settings, or type instead.' : e.error === 'no-speech' ? 'I didn’t catch that. Try again?' : 'The microphone stopped. Try again or type.');
    r.onend = () => { setListening(false); setInterim(''); };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setListening(false); }
  }
  const stop = () => rec.current?.stop();
  useEffect(() => () => rec.current?.abort?.(), []);
  return { supported, listening, interim, error, start, stop, toggle: () => (listening ? stop() : start()) };
}

export function MicButton({ speech, label = 'Speak your answer' }) {
  if (!speech.supported) return null;
  return (
    <button type="button" className={`btn ghost small mic ${speech.listening ? 'on' : ''}`} onClick={speech.toggle} aria-pressed={speech.listening}>
      <span className="mic-dot" aria-hidden="true" />{speech.listening ? 'Listening… tap to stop' : label}
    </button>
  );
}
