'use client';
// Sliding photo strip: 3 across on desktop, 2 on tablets and phones. Slides one card every
// 3.5s and jumps back to the start at the end. Holds while hovered or focused; using any control pauses it
// (Play resumes). Arrows, dots, ← → keys, swipe. Fixed card shape so nothing shifts as photos load.
import { useEffect, useRef, useState } from 'react';

const DELAY = 3500;
const perView = () => (typeof window === 'undefined' ? 3 : window.innerWidth < 960 ? 2 : 3);

export default function Carousel({ items, label = 'Photos' }) {
  const n = items.length;
  const [per, setPer] = useState(3);
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(false);
  const touch = useRef(null);
  const last = Math.max(0, n - per); // last start position that still fills the row

  useEffect(() => {
    const fit = () => setPer(perView());
    fit(); window.addEventListener('resize', fit);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setPaused(true);
    return () => window.removeEventListener('resize', fit);
  }, []);
  useEffect(() => { if (at > last) setAt(last); }, [at, last]);
  useEffect(() => {
    if (paused || hold) return;
    const t = setTimeout(() => { if (!document.hidden) setAt((i) => (i >= last ? 0 : i + 1)); }, DELAY);
    return () => clearTimeout(t);
  }, [at, paused, hold, last]);

  const go = (i) => { setPaused(true); setAt(i < 0 ? last : i > last ? 0 : i); };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
  };

  return (
    <section className="slide-car" style={{ '--per': per }} aria-roledescription="carousel" aria-label={label} tabIndex={0} onKeyDown={onKey}
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHold(false); }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const s = touch.current; touch.current = null; if (s == null) return; const dx = e.changedTouches[0].clientX - s; if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1)); }}>
      <div className="slide-window" aria-live={paused ? 'polite' : 'off'}>
        <ul className="slide-track" style={{ '--at': at }}>
          {items.map((p, i) => {
            const shown = i >= at && i < at + per;
            return (
              <li key={p.src} className="slide-card" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}: ${p.caption}`} aria-hidden={!shown}>
                <img src={p.src} alt={p.alt} width="720" height="900" loading={i >= at - 1 && i <= at + per ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} decoding="async" />
                <div className="slide-cap">
                  <strong>{p.caption}</strong>
                  <a className="credit" href={p.link} target="_blank" rel="noopener noreferrer" tabIndex={shown ? 0 : -1}>Photo: {p.by} / Unsplash</a>
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" className="fade-btn prev" aria-label="Previous photos" onClick={() => go(at - 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" className="fade-btn next" aria-label="Next photos" onClick={() => go(at + 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="slide-bar">
        <button type="button" className="bar-arrow" aria-label="Previous photos" onClick={() => go(at - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <button type="button" className="fade-play" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setPaused((v) => !v)}>
          {paused ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>}
        </button>
        <div className="fade-dots" role="group" aria-label="Choose a photo">
          {Array.from({ length: last + 1 }, (_, i) => (
            <button key={i} type="button" aria-label={`Show from photo ${i + 1}: ${items[i].caption}`} aria-current={i === at ? 'true' : undefined} onClick={() => go(i)} />
          ))}
        </div>
        <button type="button" className="bar-arrow" aria-label="Next photos" onClick={() => go(at + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
      </div>
    </section>
  );
}
