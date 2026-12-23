'use client';
// Ask Mallow: hold the mascot, or tap the button, then say or type what you want changed.
// Mallow proposes; you confirm; each change is checked like a hand edit.
import { useEffect, useRef, useState } from 'react';
import useSpeech, { MicButton } from './useSpeech';
import TellTeam from './TellTeam';
import Sheet from './Sheet';

// Suggestions come from the plan's real dates, so a Friday-only plan never offers "Make Saturday...".
const dayName = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'long' });
const later = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); const t = Math.min(h + 1, 21); return `${((t + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${t < 12 ? 'am' : 'pm'}`; };
export function ideasFor(dates = []) {
  const live = dates.filter((d) => d.ok);
  if (!live.length) return ['When does the first clue go out?', 'Make the clues easier'];
  const [a, b] = live;
  const out = [`When does ${dayName(a.date)}’s first clue go out?`];
  if (a.start) out.push(`Make ${dayName(a.date)} start at ${later(a.start)}`);
  out.push('Make the clues easier');
  const dinner = live.find((d) => d.stops?.some((s) => /dinner|restaurant|meal/i.test(`${s.role ?? ''}`)));
  if (dinner) out.push(`Swap dinner on ${dayName(dinner.date)} for somewhere cozier`);
  else if (b) out.push(`Move ${dayName(b.date)} to the next day`);
  return out;
}

export default function AskMallow({ token, open, onOpen, onClose, onView, onMood, dates }) {
  const IDEAS = ideasFor(dates);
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

  useEffect(() => { if (!open) speech.stop(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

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
      <button type="button" className="ask-fab" onClick={onOpen} aria-haspopup="dialog" aria-label="Ask Mallow">Ask<span>&nbsp;Mallow</span></button>
      <Sheet open={open} onClose={onClose} labelledBy="ask-h" initialFocus={box}>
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
      </Sheet>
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
