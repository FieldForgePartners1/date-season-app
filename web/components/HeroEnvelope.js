'use client';
// An example, playable date on the home page (any town would do; real plans use yours): guess, ask for a hint, or reveal. One prebuilt outing in
// The Woodlands, TX (the farmers market is real: Grogan's Mill, Saturdays 9am to 1pm, Oct to June;
// recheck before reusing in another season). Nothing is sent anywhere: it all runs in the browser.
import { useState } from 'react';

const ANSWER = 'WHISK';
const norm = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');

const STOPS = [
  ['10am', 'The Woodlands Farmers Market, Grogan’s Mill', 'Split up for 15 minutes. Each of you buys one mystery ingredient, under $10, and keeps it hidden.'],
  ['11:30am', 'Your kitchen', 'Swap bags. Cook a small plate for each other built around the ingredient you were handed. Loser of the taste test does the dishes.'],
];

export default function HeroEnvelope() {
  const [w, setW] = useState('');
  const [res, setRes] = useState(null);
  const [hint, setHint] = useState(false);
  const [open, setOpen] = useState(false);
  const guess = (e) => {
    e.preventDefault();
    if (!w.trim()) return;
    if (norm(w) === ANSWER) { setOpen(true); setRes({ kind: 'ok', text: 'You got it! Here’s where you’re going.' }); }
    else setRes({ kind: 'wrong', text: `“${w.trim()}” isn’t it.` });
  };
  return (
    <div className={`card raised envelope hero-env ${open ? 'reveal' : 'locked'}`} aria-labelledby="he-h">
      <span className="wax" aria-hidden="true">M</span>
      <p className="eyebrow" id="he-h" style={{ margin: '0 0 8px' }}>Example date · Saturday, 10am · The Woodlands, TX</p>
      {!open ? <>
        <p className="rich serif" style={{ margin: 0, fontSize: '1.08rem', lineHeight: 1.5 }}>{'I spin in a bowl but I’m no dancer.\nI beat eggs but I’m no bully.\nFind me, then find a stall.'}</p>
        {hint && <p className="small" style={{ margin: '10px 0 0' }}><strong>Hint:</strong> a kitchen tool made of wire loops. 5 letters.</p>}
        <form className="stack" style={{ gap: 8, marginTop: 12 }} onSubmit={guess}>
          <div className="letters" aria-label="5 letters">{Array.from({ length: 5 }, (_, i) => <span key={i} />)}</div>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <label htmlFor="he-a" className="sr-only">Your answer</label>
            <input id="he-a" value={w} onChange={(e) => { setW(e.target.value); setRes(null); }} placeholder="One word" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={20} aria-describedby="he-r" />
            <button className="btn">Unlock</button>
          </div>
          <div id="he-r" role="status" aria-live="polite" className={res ? `guess-res ${res.kind}` : 'guess-res'}>
            {res && <span>{res.text}</span>}
          </div>
          <div className="row small" style={{ gap: 14 }}>
            {!hint && <button type="button" className="linkish small" onClick={() => setHint(true)}>Hint</button>}
            <button type="button" className="linkish small" onClick={() => { setOpen(true); setRes(null); }}>Just show me</button>
          </div>
        </form>
      </> : <>
        {res && <p className="guess-res ok" role="status" style={{ margin: 0 }}>{res.text}</p>}
        <p className="serif" style={{ margin: '4px 0 8px', fontSize: '1.15rem' }}>The mystery-ingredient cook-off</p>
        <div className="stack" style={{ gap: 10 }}>{STOPS.map(([t, n, d]) => (
          <div className="stop" key={n}><strong>{t} · {n}</strong><div className="small">{d}</div></div>
        ))}</div>
        <p className="small muted" style={{ margin: '10px 0 0' }}>Prep at home: two candles and a cloth for the table. Spend for two: up to $50.</p>
        <button type="button" className="linkish small" style={{ marginTop: 8 }} onClick={() => { setOpen(false); setW(''); setRes(null); setHint(false); }}>Seal it again</button>
      </>}
    </div>
  );
}
