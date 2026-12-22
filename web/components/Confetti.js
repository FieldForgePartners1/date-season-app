'use client';
import { useEffect, useState } from 'react';

const SHAPES = { valentines: ['♥', '❦', '♥'], snow: ['❄', '❅', '❆'], leprechaun: ['●', '☘', '●'], jester: ['◆', '●', '✦'] };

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
        <span key={p.id} style={{ left: `${p.left}%`, color: p.color, fontSize: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, '--dx': p.dx, '--rot': p.rot }}>{p.ch}</span>
      ))}
    </div>
  );
}
