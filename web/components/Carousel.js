'use client';
// Swipeable photo carousel: arrows, dots, and a gentle auto-advance that stops on hover, focus, touch or reduced motion.
import { useEffect, useRef, useState } from 'react';

export default function Carousel({ items, label = 'Photos' }) {
  const track = useRef(null);
  const [at, setAt] = useState(0);
  const hold = useRef(false);
  const go = (i) => {
    const el = track.current; if (!el) return;
    const n = items.length, k = (i + n) % n;
    el.scrollTo({ left: el.children[k].offsetLeft - el.offsetLeft, behavior: 'smooth' });
  };
  useEffect(() => {
    const el = track.current; if (!el) return;
    const onScroll = () => {
      const w = el.children[0]?.offsetWidth || 1;
      setAt(Math.round(el.scrollLeft / (w + 12)));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => { if (!hold.current && !document.hidden) go(at + 1); }, 4500);
    return () => clearInterval(t);
  });
  return (
    <div className="carousel" role="region" aria-roledescription="carousel" aria-label={label}
      onMouseEnter={() => (hold.current = true)} onMouseLeave={() => (hold.current = false)}
      onFocus={() => (hold.current = true)} onBlur={() => (hold.current = false)} onTouchStart={() => (hold.current = true)}>
      <div className="carousel-track" ref={track}>
        {items.map((p, i) => (
          <figure key={p.src} aria-roledescription="slide" aria-label={`${i + 1} of ${items.length}`}>
            <img src={p.src} alt={p.alt} loading={i < 3 ? 'eager' : 'lazy'} width="360" height="450" />
            <figcaption><span>{p.caption}</span><a className="credit" href={p.link} target="_blank" rel="noopener noreferrer">Photo: {p.by} / Unsplash</a></figcaption>
          </figure>
        ))}
      </div>
      <button type="button" className="car-btn prev" aria-label="Previous photo" onClick={() => go(at - 1)}>‹</button>
      <button type="button" className="car-btn next" aria-label="Next photo" onClick={() => go(at + 1)}>›</button>
      <div className="car-dots">{items.map((p, i) => <button key={p.src} type="button" aria-label={`Show photo ${i + 1}`} aria-current={i === at} onClick={() => go(i)} />)}</div>
    </div>
  );
}
