'use client';
// Mallow talking: "typing" dots, then the line types out, waits, and the next one starts.
// Respects reduced motion (shows each line whole) and pauses on hover so people can read.
import { useEffect, useRef, useState } from 'react';

// Decorative: the headline beneath says the same thing, so screen readers skip this rotating text.
export default function ChatSpeech({ lines, typeMs = 28, holdMs = 3200 }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const [typing, setTyping] = useState(true);
  const paused = useRef(false);
  const reduce = useRef(false);
  useEffect(() => { reduce.current = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }, []);
  const line = lines[i % lines.length];
  useEffect(() => {
    let t;
    if (typing) t = setTimeout(() => { setTyping(false); setShown(reduce.current ? line.length : 0); }, 700);
    else if (shown < line.length) t = setTimeout(() => setShown((n) => Math.min(line.length, n + 2)), typeMs * 2);
    else t = setTimeout(function next() { if (paused.current) { t = setTimeout(next, 500); return; } setI((x) => x + 1); setTyping(true); }, holdMs);
    return () => clearTimeout(t);
  }, [typing, shown, line, typeMs, holdMs]);
  return (
    <div className="speech chat" aria-hidden="true" onMouseEnter={() => (paused.current = true)} onMouseLeave={() => (paused.current = false)}>
      <span>
        {typing ? <span className="typing"><i /><i /><i /></span> : <>{line.slice(0, shown)}<span className="ghost">{line.slice(shown)}</span></>}
      </span>
    </div>
  );
}
