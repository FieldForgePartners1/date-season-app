'use client';
// One photo at a time with a crossfade. Fixed aspect ratio (16:9 desktop, 4:3 phone) so nothing jumps.
// First photo loads eagerly; the rest only once they're next up. Auto-advances every 5s, holding while the
// pointer or keyboard focus is on it; touching any control pauses it for good (Play resumes).
// Keyboard: ← → when the carousel has focus. Swipe on touch. Reduced motion: starts paused, no fade.
import { useEffect, useRef, useState } from 'react';

const DELAY = 5000;
const srcSet = (src) => [800, 1200, 1600].map((w) => `${src.replace(/w=\d+&h=\d+/, `w=${w}&h=${Math.round(w * 2 / 3)}`)} ${w}w`).join(', ');

export default function Carousel({ items, label = 'Photos' }) {
  const n = items.length;
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false); // the user's choice (Pause button or any control)
  const [hold, setHold] = useState(false);     // hover or focus inside: hold without changing the choice
  const [seen, setSeen] = useState(() => new Set([0, 1 % n]));
  const touch = useRef(null);

  useEffect(() => { if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setPaused(true); }, []);
  useEffect(() => { setSeen((s) => (s.has(at) && s.has((at + 1) % n) && s.has((at + n - 1) % n) ? s : new Set([...s, at, (at + 1) % n, (at + n - 1) % n]))); }, [at, n]);
  useEffect(() => {
    if (paused || hold) return;
    const t = setTimeout(() => { if (!document.hidden) setAt((i) => (i + 1) % n); }, DELAY);
    return () => clearTimeout(t);
  }, [at, paused, hold, n]);

  const go = (i) => { setPaused(true); setAt(((i % n) + n) % n); };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
  };
  const live = paused ? 'polite' : 'off';

  return (
    <section className="fade-car" aria-roledescription="carousel" aria-label={label} tabIndex={0} onKeyDown={onKey}
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHold(false); }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const s = touch.current; touch.current = null; if (s == null) return; const dx = e.changedTouches[0].clientX - s; if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1)); }}>
      <div className="fade-stage" aria-live={live} aria-atomic="false">
        {items.map((p, i) => (
          <figure key={p.src} className={`fade-slide${i === at ? ' on' : ''}`} role="group" aria-roledescription="slide"
            aria-label={`${i + 1} of ${n}: ${p.caption}`} aria-hidden={i !== at}>
            {seen.has(i) && (
              <img src={p.src} srcSet={srcSet(p.src)} sizes="(min-width: 1100px) 1040px, 100vw" alt={p.alt}
                width="1600" height="1067" loading={i === 0 || i === at ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} decoding="async" />
            )}
            <figcaption>
              <strong>{p.caption}</strong>
              <a className="credit" href={p.link} target="_blank" rel="noopener noreferrer" tabIndex={i === at ? 0 : -1}>Photo: {p.by} / Unsplash</a>
            </figcaption>
          </figure>
        ))}
        <button type="button" className="fade-btn prev" aria-label="Previous photo" onClick={() => go(at - 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" className="fade-btn next" aria-label="Next photo" onClick={() => go(at + 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
        <div className="fade-bar">
          <button type="button" className="fade-play" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setPaused((v) => !v)}>
            {paused
              ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>}
          </button>
          <div className="fade-dots" role="group" aria-label="Choose a photo">
            {items.map((p, i) => <button key={p.src} type="button" aria-label={`Photo ${i + 1}: ${p.caption}`} aria-current={i === at ? 'true' : undefined} onClick={() => go(i)} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
