'use client';
// An example, playable date on the home page (any town would do; real plans use yours).
// It opens like a real envelope, in 3D: the flap swings back, the card rises out, the envelope
// drops away, and the card flips over to show where you're going. It waits, sealed, saying "Try a sample clue", and opens on a press or the first scroll.
// Reduced motion skips straight to the card. Nothing is sent anywhere.
import WaxSeal from './WaxSeal';
import { useEffect, useRef, useState } from 'react';

const ANSWER = 'WHISK';
const norm = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const STOPS = [
  ['10am', 'The Woodlands Farmers Market, Grogan’s Mill', 'Split up for 15 minutes. Each of you buys one mystery ingredient, under $10, and keeps it hidden.'],
  ['11:30am', 'Your kitchen', 'Swap bags. Cook a small plate for each other built around the ingredient you were handed. Loser of the taste test does the dishes.'],
];
// closed → flap (flap swings open) → rise (card slides up) → out (envelope falls away) → card
const STEPS = [['flap', 0], ['rise', 520], ['out', 1200], ['card', 1750]];

export default function HeroEnvelope() {
  const [phase, setPhase] = useState('closed');
  const [flipped, setFlipped] = useState(false);
  const [w, setW] = useState('');
  const [res, setRes] = useState(null);
  const [hint, setHint] = useState(false);
  const box = useRef(null);
  const timers = useRef([]);
  const reduce = useRef(false);

  const open = () => {
    if (phase !== 'closed') return;
    if (reduce.current) { setPhase('card'); return; }
    timers.current.forEach(clearTimeout);
    timers.current = STEPS.map(([ph, ms]) => setTimeout(() => setPhase(ph), ms));
  };
  // Sealed on arrival, asking to be pressed. The first scroll (or swipe, or wheel) opens it early.
  const openRef = useRef(open); openRef.current = open;
  useEffect(() => {
    reduce.current = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce.current) { setPhase('card'); return; }
    const go = () => { if (window.scrollY > 4) { stop(); openRef.current(); } };
    const nudge = () => { stop(); openRef.current(); };
    const stop = () => { window.removeEventListener('scroll', go); window.removeEventListener('wheel', nudge); window.removeEventListener('touchmove', nudge); };
    window.addEventListener('scroll', go, { passive: true });
    window.addEventListener('wheel', nudge, { passive: true });
    window.addEventListener('touchmove', nudge, { passive: true });
    return () => { stop(); timers.current.forEach(clearTimeout); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const guess = (e) => {
    e.preventDefault();
    if (!w.trim()) return;
    if (norm(w) === ANSWER) { setRes({ kind: 'ok', text: 'You got it! Here’s where you’re going.' }); setFlipped(true); }
    else setRes({ kind: 'wrong', text: `“${w.trim()}” isn’t it.` });
  };
  const reseal = () => { setFlipped(false); setW(''); setRes(null); setHint(false); setPhase('closed'); };
  const ready = phase === 'card';

  return (
    <div className="env3d" data-phase={phase} ref={box}>
      <div className="env3d-card" data-flipped={flipped || undefined}>
        <div className="env3d-face front card raised" aria-hidden={flipped || !ready}>
          <p className="eyebrow" style={{ margin: '0 0 8px' }}>Example date · Saturday, 10am · The Woodlands, TX</p>
          <p className="rich serif" style={{ margin: 0, fontSize: '1.08rem', lineHeight: 1.5 }}>{'I spin in a bowl but I’m no dancer.\nI beat eggs but I’m no bully.\nFind me, then find a stall.'}</p>
          {hint && <p className="small" style={{ margin: '10px 0 0' }}><strong>Hint:</strong> a kitchen tool made of wire loops. 5 letters.</p>}
          <form className="stack" style={{ gap: 8, marginTop: 12 }} onSubmit={guess}>
            <div className="letters" role="img" aria-label="5 letters">{Array.from({ length: 5 }, (_, i) => <span key={i} />)}</div>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <label htmlFor="he-a" className="sr-only">Your answer</label>
              <input id="he-a" value={w} onChange={(e) => { setW(e.target.value); setRes(null); }} placeholder="One word" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={20} aria-describedby="he-r" tabIndex={ready && !flipped ? 0 : -1} />
              <button className="btn ghost" tabIndex={ready && !flipped ? 0 : -1}>Unlock</button>
            </div>
            <div id="he-r" role="status" aria-live="polite" className={res ? `guess-res ${res.kind}` : 'guess-res'}>{res && !flipped && <span>{res.text}</span>}</div>
            <div className="row small" style={{ gap: 14 }}>
              {!hint && <button type="button" className="linkish small" onClick={() => setHint(true)} tabIndex={ready && !flipped ? 0 : -1}>Hint</button>}
              <button type="button" className="linkish small" onClick={() => { setRes(null); setFlipped(true); }} tabIndex={ready && !flipped ? 0 : -1}>Just show me</button>
            </div>
          </form>
        </div>
        <div className="env3d-face back card raised" aria-hidden={!flipped}>
          {res?.kind === 'ok' && <p className="guess-res ok" role="status" style={{ margin: 0 }}>{res.text}</p>}
          <p className="eyebrow" style={{ margin: '4px 0 0' }}>Saturday, 10am</p>
          <p className="serif" style={{ margin: '2px 0 8px', fontSize: '1.15rem' }}>The mystery-ingredient cook-off</p>
          <div className="stack" style={{ gap: 10 }}>{STOPS.map(([t, n, d]) => (
            <div className="stop" key={n}><strong>{t} · {n}</strong><div className="small">{d}</div></div>
          ))}</div>
          <p className="small muted" style={{ margin: '10px 0 0' }}>Prep at home: two candles and a cloth for the table. Spend for two: up to $50.</p>
          <div className="row" style={{ gap: 14, marginTop: 12, alignItems: 'center' }}>
            <a className="btn small" href="/start?dates=1" data-track="sample" tabIndex={flipped ? 0 : -1}>Plan our date <span aria-hidden="true">→</span></a>
            <button type="button" className="linkish small" onClick={reseal} tabIndex={flipped ? 0 : -1}>Try it again</button>
          </div>
        </div>
      </div>
      <div className="env3d-env" aria-hidden="true">
        <div className="env3d-back" />
        <div className="env3d-pocket" />
        <div className="env3d-flap" />
      </div>
      {phase === 'closed' && (
        <button type="button" className="env3d-seal" onClick={open} aria-label="Try a sample clue">
          <span className="wax"><WaxSeal size={68} id="hero-wax" /></span><span className="env3d-tap">Try a sample clue</span>
        </button>
      )}
    </div>
  );
}
