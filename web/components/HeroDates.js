'use client';
// The home page hero: a row of example dates. One card is open and wide, the rest are narrow; press a card or an
// arrow to open the next. On a phone every card is open and you swipe. It never moves by itself: Mallow's chat above is
// already the one moving thing. One card is sealed, to show that the place stays a surprise until the day.
import { useRef, useState } from 'react';
import { HERO_DATES } from '../data/heroDates';

const Arrow = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

export default function HeroDates() {
  const [at, setAt] = useState(0);
  const [told, setTold] = useState(false);
  const row = useRef(null);
  const n = HERO_DATES.length;
  // Phones show equal cards (see .hd-card in globals.css), so there the swipe position decides which one is open.
  const swiping = () => window.matchMedia('(max-width: 759px)').matches;
  // How far apart two neighbours start when neither is the wide one: a narrow card plus the gap.
  const step = () => {
    const [a, b] = [...row.current.children].filter((_, i) => i !== at);
    return Math.min(a.offsetWidth, b.offsetWidth) + parseFloat(getComputedStyle(row.current).columnGap);
  };

  const go = (i) => {
    const to = (i + n) % n;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    row.current.scrollTo({ left: to * step(), behavior });
    if (!swiping()) setAt(to); // on a phone, onScroll sets it when the card arrives
  };
  const onScroll = () => {
    if (!swiping()) return;
    const el = row.current;
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
    setAt(end ? n - 1 : Math.min(n - 1, Math.round(el.scrollLeft / step())));
  };

  return (
    <section className="hd" aria-labelledby="hd-h">
      <div className="hd-top">
        <p className="eyebrow" id="hd-h">Dates Mallow plans</p>
        <div className="hd-nav">
          <button type="button" aria-label="Previous date" onClick={() => go(at - 1)}><Arrow d="M15 5l-7 7 7 7" /></button>
          <span className="small muted" role="status"><span className="sr-only">{HERO_DATES[at].title}, </span>{at + 1} of {n}</span>
          <button type="button" aria-label="Next date" onClick={() => go(at + 1)}><Arrow d="M9 5l7 7-7 7" /></button>
        </div>
      </div>
      <ul className="hd-row" ref={row} onScroll={onScroll}>
        {HERO_DATES.map((d, i) => (
          <li key={d.title} className="hd-card" data-on={i === at || undefined} data-sealed={d.sealed || undefined}>
            {d.pic && <img src={`/hero/${d.pic}-960.webp`} srcSet={`/hero/${d.pic}-640.webp 640w, /hero/${d.pic}-960.webp 960w`} sizes="(min-width: 760px) 460px, 86vw"
              alt={d.alt} width="960" height="640" style={{ objectPosition: d.focus }} loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} decoding="async" />}
            {d.sealed && <span className="hd-q serif" aria-hidden="true">?</span>}
            <button type="button" className="hd-open" aria-label={`Show ${d.title}`} aria-pressed={i === at} onClick={() => go(i)} />
            <span className="hd-when">{d.when}</span>
            <div className="hd-body">
              <strong className="hd-title serif">{d.title}</strong>
              <div className="hd-more">
                {d.sealed ? (
                  <>
                    <p>“{d.clue}”</p>
                    <p role="status">{told && d.answer}</p>
                    {!told && <button type="button" className="hd-tell" onClick={() => setTold(true)}>Show the answer</button>}
                  </>
                ) : (
                  <>
                    <p>{d.text}</p>
                    <p className="hd-where">Where? Solve the clue on the day.</p>
                  </>
                )}
              </div>
            </div>
            {d.by && <a className="hd-credit" href={d.link} target="_blank" rel="noopener noreferrer">Photo: {d.by} / Unsplash</a>}
          </li>
        ))}
      </ul>
    </section>
  );
}
