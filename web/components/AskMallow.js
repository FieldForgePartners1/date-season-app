'use client';
// Ask Mallow: hold the mascot, or tap the button, then say or type what you want changed.
// Mallow proposes; you confirm; each change is checked like a hand edit.
import { useEffect, useRef, useState } from 'react';
import useSpeech, { MicButton } from './useSpeech';
import TellTeam from './TellTeam';

const IDEAS = ['When does the first clue go out?', 'Make Saturday start at 7pm', 'Make the clues easier', 'Swap dinner on Friday for somewhere cosier'];

export default function AskMallow({ token, open, onOpen, onClose, onView, onMood }) {
  const [tab, setTab] = useState('dates');
  const [note, setNote] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [plan, setPlan] = useState(null); // { reply, actions }
  const [picked, setPicked] = useState([]);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const box = useRef();
  const speech = useSpeech({ onText: (t) => setText((x) => (x ? `${x} ${t}` : t)) });

  useEffect(() => { if (open) { setTimeout(() => box.current?.focus(), 50); } else { speech.stop(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e) => e.key === 'Escape' && open && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open, onClose]);

  const reset = () => { setPlan(null); setDone(null); setError(''); setText(''); setNote(null); };
  async function ask() {
    speech.stop(); setBusy('Thinking…'); setError(''); setDone(null); onMood?.('think');
    try {
      const r = await fetch(`/api/p/${token}/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      const j = await r.json();
      if (!j.ok) { setError(j.error); onMood?.('oops'); } else { setPlan(j); setPicked(j.actions.map((_, i) => i)); onMood?.(j.actions.length ? 'wow' : 'idle'); }
    } catch { setError('I couldn’t reach the server.'); }
    setBusy('');
  }
  async function apply() {
    const actions = plan.actions.filter((_, i) => picked.includes(i));
    const slow = actions.some((a) => a.kind === 'move' || a.kind === 'rewrite' || a.kind === 'swap');
    setBusy(slow ? 'Working on it… re-planning can take a minute' : 'Making the changes…'); onMood?.('think');
    try {
      const r = await fetch(`/api/p/${token}/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apply: actions }) });
      const j = await r.json();
      if (j.view) onView(j.view);
      setDone(j.results ?? []); setPlan(null); setText('');
      onMood?.((j.results ?? []).every((x) => x.ok) ? 'cheer' : 'oops');
    } catch { setError('I couldn’t reach the server.'); }
    setBusy('');
  }

  return (
    <>
      <button type="button" className="ask-fab" onClick={onOpen} aria-haspopup="dialog">Ask Mallow</button>
      {open && (
        <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ask-h">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 id="ask-h" style={{ margin: 0 }}>Ask Mallow</h2>
              <button type="button" className="linkish" onClick={onClose}>Close</button>
            </div>

            <div className="tabs" role="tablist" aria-label="What is this about?">
              <button type="button" role="tab" aria-selected={tab === 'dates'} onClick={() => setTab('dates')}>About my dates</button>
              <button type="button" role="tab" aria-selected={tab === 'team'} onClick={() => setTab('team')}>Tell the developer</button>
            </div>
            {tab === 'team' && <TellTeam key={note ? 'n' : 'e'} url={`/api/p/${token}/feedback`} page="planner page" initial={note} onSent={() => onMood?.('love')} />}
            {tab === 'dates' && !plan && !done && <>
              <p className="small muted" style={{ margin: 0 }}>Ask about your dates, check something, or tell me what to change. I’ll show you before I touch anything.</p>
              <textarea ref={box} rows={3} value={text + (speech.interim ? ` ${speech.interim}` : '')} onChange={(e) => setText(e.target.value)} placeholder="e.g. Move Friday to Saturday and make it more playful" aria-label="What should Mallow change?" maxLength={1000}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim()) ask(); }} />
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <MicButton speech={speech} label="Speak instead" />
                <button type="button" className="btn small" disabled={!text.trim() || !!busy} onClick={ask}>{busy || 'Ask'}</button>
              </div>
              {speech.error && <p className="small error" style={{ margin: 0 }}>{speech.error}</p>}
              {!text && <div className="chips">{IDEAS.map((i) => <button key={i} type="button" className="chip" onClick={() => setText(i)}>{i}</button>)}</div>}
            </>}

            {tab === 'dates' && plan && <>
              <p className="speech" style={{ margin: 0 }}>{plan.reply}</p>
              {plan.actions.length > 0 && <>
                <ul className="plan">{plan.actions.map((a, i) => (
                  <li key={i}><label className="check"><input type="checkbox" checked={picked.includes(i)} onChange={() => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))} /><span>{a.label}</span></label></li>
                ))}</ul>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn small" disabled={!picked.length || !!busy} onClick={apply}>{busy || `Do ${picked.length === plan.actions.length ? 'it' : `these ${picked.length}`}`}</button>
                  <button type="button" className="btn ghost small" disabled={!!busy} onClick={reset}>Ask something else</button>
                </div>
              </>}
              {plan.teamNote && <button type="button" className="btn small" onClick={() => { setNote(plan.teamNote); setTab('team'); }}>Send to the developer</button>}
              {plan.actions.length === 0 && <button type="button" className="btn ghost small" onClick={reset}>Ask something else</button>}
            </>}

            {tab === 'dates' && done && <>
              <ul className="plan">{done.map((r, i) => (
                <li key={i} className={r.ok ? 'ok' : 'bad'}><strong>{r.ok ? 'Done' : 'Couldn’t'}</strong> · {r.label}{!r.ok && r.error && <div className="small muted">{r.error}</div>}</li>
              ))}</ul>
              <button type="button" className="btn ghost small" onClick={reset}>Ask something else</button>
            </>}
            {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
          </div>
        </div>
      )}
    </>
  );
}

// Hold-to-ask on the mascot: press for half a second.
export function useHold(onHold, ms = 450) {
  const t = useRef();
  const clear = () => clearTimeout(t.current);
  return {
    onPointerDown: () => { clear(); t.current = setTimeout(onHold, ms); },
    onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear,
    onContextMenu: (e) => e.preventDefault(),
  };
}
