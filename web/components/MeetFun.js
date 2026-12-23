'use client';
// "While you're there": something light to do at the spot. A wheel of easy prompts (spin again or skip it),
// and one short riddle so they get a taste of what Mallow dates are like. Nothing is saved but "not for us".
import { useEffect, useState } from 'react';

const PROMPTS = [
  'Each order something the other picks.',
  'Best trip you’ve ever taken, in one minute.',
  'Two truths and a lie. Guess theirs.',
  'Show the last photo on your phone you’re happy to share.',
  'Rate this place out of 10. Compare notes at the end.',
  'Favourite meal from when you were a kid.',
  'One thing you’re looking forward to this month.',
  'Guess each other’s go-to coffee order.',
];
const RIDDLES = [
  { q: 'I have keys but open no locks. I have space but no room. You can enter, but not go inside.', a: ['keyboard'] },
  { q: 'The more of me you take, the more you leave behind.', a: ['footsteps', 'footstep', 'steps'] },
  { q: 'I get wetter the more I dry.', a: ['towel', 'a towel'] },
  { q: 'I’m tall when I’m young and short when I’m old.', a: ['candle', 'a candle'] },
  { q: 'I have to be broken before you can use me.', a: ['egg', 'an egg'] },
  { q: 'What can you catch but never throw?', a: ['cold', 'a cold'] },
];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const norm = (s) => s.toLowerCase().replace(/[^a-z ]/g, '').trim();

export default function MeetFun({ seed }) {
  const key = `mallow:meetfun:${seed}`;
  const [off, setOff] = useState(false);
  const [spin, setSpin] = useState(null);
  const [turn, setTurn] = useState(0);
  const [guess, setGuess] = useState('');
  const [res, setRes] = useState(null);
  useEffect(() => { try { setOff(localStorage.getItem(key) === 'off'); } catch {} }, [key]);
  const riddle = RIDDLES[hash(seed) % RIDDLES.length];

  if (off) return <button type="button" className="linkish small" onClick={() => { setOff(false); try { localStorage.removeItem(key); } catch {} }}>Show something to do while you’re there</button>;

  const doSpin = () => {
    let i; do { i = Math.floor(Math.random() * PROMPTS.length); } while (i === spin && PROMPTS.length > 1);
    setTurn((t) => t + 720 + i * (360 / PROMPTS.length)); setSpin(i);
  };
  const check = (e) => {
    e.preventDefault();
    setRes(riddle.a.includes(norm(guess)) ? 'right' : 'wrong');
  };

  return (
    <section className="card stack meet-fun" aria-labelledby="fun-h">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 id="fun-h" style={{ margin: 0 }}>While you’re there</h2>
        <button type="button" className="linkish small" onClick={() => { setOff(true); try { localStorage.setItem(key, 'off'); } catch {} }}>Not for us</button>
      </div>
      <div className="fun-wheel-row">
        <button type="button" className="fun-wheel" onClick={doSpin} aria-label={spin == null ? 'Spin the wheel' : 'Spin again'}>
          <span className="fun-disc" style={{ transform: `rotate(${turn}deg)` }} aria-hidden="true" />
          <span className="fun-hub" aria-hidden="true">{spin == null ? 'Spin' : 'Again'}</span>
        </button>
        <p className="fun-prompt" role="status">{spin == null ? 'Spin for an easy thing to try. Skip any you don’t like.' : PROMPTS[spin]}</p>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <p className="eyebrow accent" style={{ margin: 0 }}>A riddle from Mallow</p>
        <p className="serif" style={{ margin: 0, fontSize: '1.15rem' }}>{riddle.q}</p>
        {res === 'right' ? <p className="pill ok" style={{ alignSelf: 'flex-start' }}>That’s it. Mallow dates hide every place behind one of these.</p>
          : res === 'reveal' ? <p className="small" style={{ margin: 0 }}>It’s <strong>{riddle.a[0]}</strong>. On a Mallow date, the answer is where you’re going next.</p>
          : (
            <form className="row" onSubmit={check} style={{ gap: 8, flexWrap: 'nowrap' }}>
              <input aria-label="Your answer" value={guess} onChange={(e) => { setGuess(e.target.value); setRes(null); }} placeholder="Your answer" style={{ maxWidth: 220 }} />
              <button className="btn small ghost" disabled={!guess.trim()}>Guess</button>
              <button type="button" className="linkish small" onClick={() => setRes('reveal')}>Tell us</button>
            </form>
          )}
        {res === 'wrong' && <p className="small muted" style={{ margin: 0 }}>Not quite. Try again together.</p>}
      </div>
    </section>
  );
}
