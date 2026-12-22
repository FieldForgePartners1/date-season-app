'use client';
// One Guess-off: pick who you are, lock in a number, and see both once you've both guessed.
import { useState } from 'react';

const fmt = (n, unit) => (unit === '$' ? `$${n}` : `${Number(n).toLocaleString('en-US')} ${unit}`);

export default function GuessOff({ g, names, onGuess, onSettle }) {
  const [who, setWho] = useState(null);
  const [val, setVal] = useState('');
  const nm = { planner: names?.planner || 'Player 1', partner: names?.partner || 'Player 2' };
  const both = !!g.guesses;
  const submit = async (fn) => { if (val === '' || Number.isNaN(Number(val))) return; const ok = await fn(Number(val)); if (ok) { setVal(''); setWho(null); } };
  return (
    <div className="guessoff">
      <p style={{ margin: 0 }}><span className="pill gp">{g.kind === 'fact' ? 'Guess-off' : 'Guess-off · settle tonight'}</span> <strong>{g.q}</strong> <span className="pill">{g.points} pts</span></p>
      {!both && (
        <>
          <div className="row" style={{ gap: 8 }}>
            {['planner', 'partner'].map((k) => g.in[k]
              ? <span key={k} className="pill ok">{nm[k]} 🔒 locked in</span>
              : <button key={k} type="button" className="chip" aria-pressed={who === k} onClick={() => setWho(k)}>I’m {nm[k]}</button>)}
          </div>
          {who && (
            <div className="row" style={{ gap: 8 }}>
              <input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} placeholder={`${nm[who]}’s guess`} aria-label={`${nm[who]}’s guess`} style={{ maxWidth: 160 }} />
              <button type="button" className="btn small" onClick={() => submit((n) => onGuess(who, n))}>Lock it in</button>
            </div>
          )}
          <p className="small muted" style={{ margin: 0 }}>No peeking: guesses stay hidden until you’ve both locked in.</p>
        </>
      )}
      {both && (
        <div className="guess-result">
          <span>{nm.planner}: <b>{fmt(g.guesses.planner, g.unit)}</b></span>
          <span>{nm.partner}: <b>{fmt(g.guesses.partner, g.unit)}</b></span>
          {g.answer != null
            ? <span className="guess-answer">Answer: <b>{fmt(g.answer, g.unit)}</b> · {g.winners.length === 2 ? 'Dead heat! Points for both.' : `${nm[g.winners[0]]} wins!`}</span>
            : <span className="row" style={{ gap: 8 }}>
                <input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} placeholder="The real number" aria-label="The real number" style={{ maxWidth: 160 }} />
                <button type="button" className="btn small ghost" onClick={() => submit(onSettle)}>Settle it</button>
              </span>}
        </div>
      )}
    </div>
  );
}
