'use client';
// One Guess-off. Couples: pick who you are on the shared page. Groups: your own link already says who
// you are. Guesses stay hidden until everyone is in (a group can reveal early once 2 are in).
import { useState } from 'react';

const fmt = (n, unit) => (unit === '$' ? `$${n}` : `${Number(n).toLocaleString('en-US')} ${unit}`);

export default function GuessOff({ g, players = [], me = null, onGuess, onSettle, onClose }) {
  const [who, setWho] = useState(me);
  const [val, setVal] = useState('');
  const name = Object.fromEntries(players.map((p) => [p.id, p.name]));
  const done = !!g.guesses;
  const group = me != null;
  const inCount = Object.values(g.in).filter(Boolean).length;
  const submit = async (fn) => { if (val === '' || Number.isNaN(Number(val))) return; const ok = await fn(Number(val)); if (ok) { setVal(''); if (!group) setWho(null); } };
  const winnersText = () => (g.winners.length > 1 ? `Tie: ${g.winners.map((k) => name[k]).join(' and ')} share the points.` : `${name[g.winners[0]]} wins!`);
  return (
    <div className="guessoff">
      <p style={{ margin: 0 }}><span className="pill gp">{g.kind === 'fact' ? 'Guess-off' : 'Guess-off · settle tonight'}</span> <strong>{g.q}</strong> <span className="pill">{g.points} pts</span></p>
      {!done && (
        <>
          <div className="row" style={{ gap: 8 }}>
            {players.map((p) => g.in[p.id]
              ? <span key={p.id} className="pill ok">{p.name} 🔒</span>
              : group ? <span key={p.id} className="pill">{p.name}{p.id === me ? ' (you)' : ''} …</span>
                : <button key={p.id} type="button" className="chip" aria-pressed={who === p.id} onClick={() => setWho(p.id)}>I’m {p.name}</button>)}
          </div>
          {who && !g.in[who] && (
            <div className="row" style={{ gap: 8 }}>
              <input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} placeholder={group ? 'Your guess' : `${name[who]}’s guess`} aria-label={group ? 'Your guess' : `${name[who]}’s guess`} style={{ maxWidth: 160 }} />
              <button type="button" className="btn small" onClick={() => submit((n) => onGuess(who, n))}>Lock it in</button>
            </div>
          )}
          <p className="small muted" style={{ margin: 0 }}>No peeking: guesses stay hidden until {group ? 'everyone’s' : 'you’ve both'} locked in.
            {group && inCount >= 2 && onClose && <> <button type="button" className="linkish small" onClick={onClose}>Show results now ({inCount} in)</button></>}</p>
        </>
      )}
      {done && (
        <div className="guess-result">
          {players.filter((p) => g.guesses[p.id] != null).map((p) => <span key={p.id}>{p.name}: <b>{fmt(g.guesses[p.id], g.unit)}</b></span>)}
          {g.answer != null
            ? <span className="guess-answer">Answer: <b>{fmt(g.answer, g.unit)}</b> · {winnersText()}</span>
            : <span className="row" style={{ gap: 8 }}>
                <input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} placeholder="The real number" aria-label="The real number" style={{ maxWidth: 160 }} />
                <button type="button" className="btn small ghost" onClick={() => submit(onSettle)}>Settle it</button>
              </span>}
        </div>
      )}
    </div>
  );
}
