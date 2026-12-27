'use client';
// Homepage quotes, one at a time with a crossfade. Real words only (see data/testimonials.js): with one quote it
// simply shows it; controls appear from two. Advances every 6s, holds on hover or focus, stops for reduced motion.
import { useEffect, useState } from 'react';

const DELAY = 6000;

export default function QuoteCarousel({ items }) {
  const n = items.length;
  const [at, setAt] = useState(0);
  const [hold, setHold] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => { if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setStill(true); }, []);
  useEffect(() => {
    if (n < 2 || hold || still) return;
    const t = setTimeout(() => { if (!document.hidden) setAt((i) => (i + 1) % n); }, DELAY);
    return () => clearTimeout(t);
  }, [at, hold, still, n]);
  if (!n) return null;
  const go = (i) => { setStill(true); setAt((i + n) % n); };

  return (
    <div className="quote-car card raised" role="group" aria-roledescription="carousel" aria-label="What people said"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHold(false); }}>
      <span className="quote-mark" aria-hidden="true">“</span>
      <div className="quote-stage" aria-live={still ? 'polite' : 'off'}>
        {items.map((q, i) => (
          <div key={q.quote} className="quote-slide" data-on={i === at || undefined} aria-hidden={i !== at} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`}>
            <figure>
              {q.theme && <p className="eyebrow accent" style={{ margin: 0 }}>{q.theme}</p>}
              <blockquote className="serif">{q.quote}</blockquote>
              {q.who && <figcaption className="small muted">— {q.who}{q.where ? `, ${q.where}` : ''}{q.month ? ` · ${q.month}` : ''}</figcaption>}
            </figure>
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="quote-nav">
          <button type="button" className="bar-arrow" aria-label="Previous quote" onClick={() => go(at - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <div className="fade-dots" role="group" aria-label="Choose a quote">
            {items.map((q, i) => <button key={q.quote} type="button" aria-label={`Quote ${i + 1}`} aria-current={i === at ? 'true' : undefined} onClick={() => go(i)} />)}
          </div>
          <button type="button" className="bar-arrow" aria-label="Next quote" onClick={() => go(at + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
          <span className="quote-count small muted" aria-hidden="true">{at + 1} / {n}</span>
        </div>
      )}
    </div>
  );
}

// One real quote on its own, for the page where its point matters most.
export function PullQuote({ q }) {
  if (!q) return null;
  return (
    <figure className="pull-quote">
      <blockquote className="serif">“{q.quote}”</blockquote>
      <figcaption className="small muted">— {q.who}</figcaption>
    </figure>
  );
}
