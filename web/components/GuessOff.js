'use client';
// One Guess-off. Couples: pick who you are on the shared page. Groups: your own link already says who
// you are. Guesses stay hidden until everyone is in (a group can reveal early once 2 are in).
// A tap always gets an answer right here: onGuess, onSettle and onClose return null, or what went wrong.
// In a preview nothing can be saved, so it says where to play (`playUrl`) instead of offering dead buttons.
import { useState } from 'react';

const fmt = (n, unit) => (unit === '$' ? `$${n}` : unit === 'year' ? String(n) : `${Number(n).toLocaleString('en-US')} ${unit}`);

function NumberForm({ label, button, ghost, busy, err, onSubmit }) {
  const [val, setVal] = useState('');
  const [missing, setMissing] = useState(false);
  const problem = missing ? 'Type a number first.' : err;
  const submit = async (e) => {
    e.preventDefault();
    if (val === '' || Number.isNaN(Number(val))) { setMissing(true); e.currentTarget.querySelector('input').focus(); return; }
    if (await onSubmit(Number(val))) setVal('');
  };
  return (
    <form className="row" style={{ gap: 8 }} onSubmit={submit} noValidate>
      <input inputMode="decimal" autoComplete="off" value={val} onChange={(e) => { setMissing(false); setVal(e.target.value.replace(/[^\d.]/g, '')); }}
        placeholder={label} aria-label={label} aria-invalid={missing} style={{ maxWidth: 180 }} />
      <button className={`btn small ${ghost ? 'ghost' : ''}`} disabled={busy}>{busy ? 'Saving…' : button}</button>
      {problem && <p className="small guess-problem" role="alert">{problem}</p>}
    </form>
  );
}

export default function GuessOff({ g, players = [], me = null, onGuess, onSettle, onClose, preview = false, playUrl = null }) {
  const [who, setWho] = useState(me);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const name = Object.fromEntries(players.map((p) => [p.id, p.name]));
  const done = !!g.guesses;
  const group = me != null;
  const inCount = Object.values(g.in).filter(Boolean).length;
  // Once one of two has locked in, the phone goes to the other one: no need to say who's next.
  const left = players.filter((p) => !g.in[p.id]);
  const turn = group ? me : who && !g.in[who] ? who : left.length === 1 ? left[0].id : null;
  const run = async (fn) => {
    setBusy(true); setErr('');
    const problem = await fn();
    setBusy(false); setErr(problem ?? '');
    return !problem;
  };
  const winnersText = () => (g.winners.length > 1 ? `Tie: ${g.winners.map((k) => name[k]).join(' and ')} share the points.` : `${name[g.winners[0]]} wins!`);
  return (
    <div className="guessoff">
      <p style={{ margin: 0 }}><span className="pill gp">{g.kind === 'fact' ? 'Guess-off' : 'Guess-off · settle tonight'}{g.theme ? ` · ${g.theme}` : ''}</span> <strong>{g.q}</strong> <span className="pill">{g.points} pts</span></p>
      {preview && !done && (
        <p className="small muted" style={{ margin: 0 }}>This is a preview, so guesses can’t be saved. {playUrl ? <a href={playUrl}>Play on the real link</a> : 'You play it on the real link.'}</p>
      )}
      {!preview && !done && (
        <>
          <div className="row" style={{ gap: 8 }}>
            {players.map((p) => g.in[p.id]
              ? <span key={p.id} className="pill ok">{p.name} 🔒</span>
              : group ? <span key={p.id} className="pill">{p.name}{p.id === me ? ' (you)' : ''} …</span>
                : <button key={p.id} type="button" className="chip" aria-pressed={turn === p.id} onClick={() => { setWho(p.id); setErr(''); }}>I’m {p.name}</button>)}
          </div>
          {turn && !g.in[turn]
            ? <NumberForm key={turn} label={group ? 'Your guess' : `${name[turn]}’s guess`} button="Lock it in" busy={busy} err={err} onSubmit={(n) => run(() => onGuess(turn, n))} />
            : err && <p className="small guess-problem" role="alert">{err}</p>}
          <p className="small muted" style={{ margin: 0 }}>{group || inCount ? '' : 'Tap your name, type a number, then lock it in. '}No peeking: guesses stay hidden until {group ? 'everyone’s' : 'you’ve both'} locked in.
            {group && inCount >= 2 && onClose && <> <button type="button" className="linkish small" disabled={busy} onClick={() => run(onClose)}>Show results now ({inCount} in)</button></>}</p>
        </>
      )}
      {done && (
        <div className="guess-result">
          {players.filter((p) => g.guesses[p.id] != null).map((p) => <span key={p.id}>{p.name}: <b>{fmt(g.guesses[p.id], g.unit)}</b></span>)}
          {g.answer != null
            ? <span className="guess-answer">Answer: <b>{fmt(g.answer, g.unit)}</b> · {winnersText()}{g.source && <> <a className="small" href={g.source.url} target="_blank" rel="noreferrer">Source: Wikipedia, {g.source.title}</a></>}</span>
            : !preview && <NumberForm label="The real number" button="Settle it" ghost busy={busy} err={err} onSubmit={(n) => run(() => onSettle(n))} />}
        </div>
      )}
    </div>
  );
}
