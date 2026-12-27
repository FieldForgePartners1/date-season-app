'use client';
// A clue to try, with the product's own rules: hint after hint, no answer box until the last one, and always a way
// past it. Solving step 3 opens step 4. Nothing is saved or sent.
import { createContext, useContext, useRef, useState } from 'react';

const Demo = createContext(null);
const norm = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');

export function HintDemo({ example, children }) {
  const [shown, setShown] = useState(1);
  const [open, setOpen] = useState(''); // '', 'solved' or 'shown'
  return <Demo.Provider value={{ ...example, shown, setShown, open, setOpen }}>{children}</Demo.Provider>;
}

export function Hint() {
  const { clues, answer, shown, setShown, open, setOpen } = useContext(Demo);
  const [guess, setGuess] = useState('');
  const [wrong, setWrong] = useState(false);
  const list = useRef(null);
  const last = shown === clues.length;
  const next = () => {
    setShown(shown + 1);
    // The button may be gone after this, so keyboard focus goes to the clue that just arrived.
    requestAnimationFrame(() => list.current?.lastElementChild?.focus({ preventScroll: true }));
  };
  const submit = (e) => {
    e.preventDefault();
    if (!guess.trim()) return;
    if ([answer, `MINI${answer}`].includes(norm(guess))) { setWrong(false); setOpen('solved'); } else setWrong(true);
  };
  return (
    <div className="card hw-hint">
      <ol ref={list}>
        {clues.slice(0, shown).map((c) => (
          <li key={c.name} tabIndex={-1}>
            <p className="small muted">{c.name} · {c.when}</p>
            <p className={c.code ? 'mono hw-code' : 'serif hw-clue'}>{c.text}</p>
          </li>
        ))}
      </ol>
      {!last && <button type="button" className="btn ghost small" onClick={next}>Skip ahead to {clues[shown].when}</button>}
      {last && !open && (
        <form onSubmit={submit}>
          <label htmlFor="hw-guess">What are they playing? <span className="muted">{answer.length} letters</span></label>
          <div className="hw-guess">
            <input id="hw-guess" value={guess} onChange={(e) => { setGuess(e.target.value); setWrong(false); }} maxLength={20} autoComplete="off" spellCheck={false} aria-describedby="hw-res" aria-invalid={wrong || undefined} />
            <button className="btn ghost">Unlock</button>
          </div>
        </form>
      )}
      <p id="hw-res" className="small" role="status">
        {open === 'solved' ? <strong>Golf it is. The first stop is open below.</strong>
          : open === 'shown' ? 'It was golf. The first stop is open below.'
            : wrong ? 'Not that one. Read the easy clue again, or open the first stop below.'
              : last ? '' : 'The answer box opens with the last clue.'}
      </p>
    </div>
  );
}

export function Reveal() {
  const { stops, open, setOpen, clues, setShown } = useContext(Demo);
  const card = useRef(null);
  const [at, setAt] = useState(1);
  const more = () => { setAt(at + 1); requestAnimationFrame(() => card.current?.querySelector('ol').lastElementChild.focus({ preventScroll: true })); };
  const show = () => { setShown(clues.length); setOpen('shown'); requestAnimationFrame(() => card.current?.focus({ preventScroll: true })); };
  if (!open) {
    return (
      <div className="card hw-sealed">
        <p className="serif">Still sealed.</p>
        <p className="small muted">Solve the clue above, or skip to the good part.</p>
        <button type="button" className="btn ghost small" onClick={show}>Show me the first stop</button>
      </div>
    );
  }
  return (
    <div className="card hw-open" ref={card} tabIndex={-1}>
      <p className="small muted">Saturday, 6 to 10pm</p>
      <ol>{stops.slice(0, at).map(([t, name, note]) => <li key={t} tabIndex={-1}><span className="small">{t}</span><div><strong>{name}</strong><p className="small muted">{note}</p></div></li>)}</ol>
      {at < stops.length && <button type="button" className="btn ghost small" onClick={more}>What’s next?</button>}
      <p className="small muted">Your plan names the real places, with directions.</p>
    </div>
  );
}
