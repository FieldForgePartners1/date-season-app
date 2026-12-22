'use client';
import { useEffect, useState } from 'react';

// Drawn shapes, coloured from the theme (emoji render as black blobs on some devices).
const heart = <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.2 1.7-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="currentColor" />;
const flake = <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" /><path d="M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" /></g>;
const dot = <circle cx="12" cy="12" r="7" fill="currentColor" />;
const clover = <g fill="currentColor"><circle cx="8.5" cy="8.5" r="4.5" /><circle cx="15.5" cy="8.5" r="4.5" /><circle cx="12" cy="15" r="4.5" /></g>;
const diamond = <path d="M12 2 21 12 12 22 3 12z" fill="currentColor" />;
const strip = <rect x="9" y="2" width="6" height="20" rx="2" fill="currentColor" />;
const SHAPES = { valentines: [heart, strip, heart], snow: [flake, dot, flake], leprechaun: [dot, clover, dot], jester: [diamond, strip, dot] };

// Fire by changing `burst` (a counter). Respects reduced-motion by drawing nothing.
export default function Confetti({ burst, theme, palette }) {
  const [pieces, setPieces] = useState([]);
  useEffect(() => {
    if (!burst) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const shapes = SHAPES[theme] ?? SHAPES.valentines;
    const colors = [palette?.accent, palette?.soft, palette?.ink].filter(Boolean);
    setPieces(Array.from({ length: 46 }, (_, i) => ({
      id: `${burst}-${i}`, ch: shapes[i % shapes.length], left: Math.random() * 100,
      color: colors[i % colors.length], dur: 2.2 + Math.random() * 1.8, delay: Math.random() * 0.4,
      dx: `${(Math.random() - 0.5) * 160}px`, rot: `${(Math.random() - 0.5) * 720}deg`, size: 14 + Math.random() * 16,
    })));
    const t = setTimeout(() => setPieces([]), 4500);
    return () => clearTimeout(t);
  }, [burst, theme, palette]);
  if (!pieces.length) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p) => (
        <span key={p.id} style={{ left: `${p.left}%`, color: p.color, width: p.size, height: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, '--dx': p.dx, '--rot': p.rot }}><svg viewBox="0 0 24 24">{p.ch}</svg></span>
      ))}
    </div>
  );
}
