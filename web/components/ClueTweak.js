'use client';
// Preview only: ask Mallow to rewrite one clue (or all of them) with a nudge in plain words.
import { useState } from 'react';

const QUICK = ['Easier', 'Harder', 'Funnier', 'More romantic', 'Shorter', 'More about us'];

export default function ClueTweak({ plannerToken, date, all = false, onView }) {
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState([]);
  const [note, setNote] = useState('');
  const [keepAnswer, setKeepAnswer] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function go() {
    setBusy(true); setMsg('');
    const guidance = [...picks, note.trim()].filter(Boolean).join('. ');
    try {
      const r = await fetch(`/api/p/${plannerToken}/rewrite`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date, all, guidance, keepAnswer }) });
      const j = await r.json();
      if (j.view) onView(j.view);
      if (j.ok) {
        setMsg(all ? `Rewrote ${j.rewritten.length} clue${j.rewritten.length === 1 ? '' : 's'}${j.failed.length ? `; ${j.failed.length} couldn’t change` : ''}.` : 'New clue written. Have a look above.');
        setPicks([]); setNote(''); if (!all) setOpen(false);
      } else setMsg((j.errors ?? ['That didn’t work.']).join(' '));
    } catch { setMsg('Could not reach the server.'); }
    setBusy(false);
  }

  if (!open) return (
    <div className="tweak-closed">
      <button type="button" className={`btn ${all ? '' : 'ghost'} small`} onClick={() => setOpen(true)}>{all ? 'Change all the clues' : 'Change this clue'}</button>
      {msg && <span className="small muted" role="status">{msg}</span>}
    </div>
  );
  return (
    <div className="tweak card stack">
      <p style={{ margin: 0 }}><strong>{all ? 'How should every clue change?' : 'How should this clue change?'}</strong></p>
      <div className="chips">
        {QUICK.map((q) => <button key={q} type="button" className="chip" aria-pressed={picks.includes(q)} onClick={() => setPicks(picks.includes(q) ? picks.filter((x) => x !== q) : [...picks, q])}>{q}</button>)}
      </div>
      <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={'Anything else? e.g. "mention our dog Max", "no puns"'} aria-label="What to change" />
      <label className="check small"><input type="checkbox" checked={keepAnswer} onChange={(e) => setKeepAnswer(e.target.checked)} /><span>Keep the same answer word{all ? 's' : ''}</span></label>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn small" disabled={busy} onClick={go}>{busy ? (all ? 'Rewriting all… (about a minute)' : 'Rewriting…') : 'Rewrite'}</button>
        <button type="button" className="btn ghost small" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {msg && <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
