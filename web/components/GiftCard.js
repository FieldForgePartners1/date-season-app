'use client';
// Planner page: turn this month into a gift. Who it's for, a personal message, and the day it opens.
// The link can go out any time: it stays wrapped until that day. Plus a printable gift card.
import { useState } from 'react';

export default function GiftCard({ v, token, onView }) {
  const one = (v.dates?.length ?? 0) === 1;
  const g = v.gift ?? {};
  const [f, setF] = useState({ to: g.to ?? v.names?.partner ?? '', from: g.from ?? v.names?.planner ?? '', message: g.message ?? '', opensOn: g.opensOn ?? '' });
  const [msg, setMsg] = useState('');
  const [startOpen] = useState(!v.gift && v.buyer === 'gift'); // fixed at load, so saving never folds the form over its own "Saved"
  const [shift, setShift] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const today = new Date().toISOString().slice(0, 10);
  const late = !!v.giftLatest && v.giftLatest < today && !v.giftCanShift;
  const send = async (gift, done) => {
    setMsg('Saving…');
    try {
      const r = await fetch(`/api/p/${token}/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gift }) });
      const j = await r.json();
      if (j.view) onView(j.view);
      if (j.needsShift) { setShift(j.needsShift); setMsg(''); return; }
      setShift(null);
      setMsg(j.ok ? done : j.error ?? 'Could not save.');
    } catch { setMsg('Could not reach the server.'); }
  };
  const fmt = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <details className="card stack gift-card" open={startOpen} style={{ marginBottom: 16 }}>
      <summary><h2 style={{ display: 'inline', margin: 0 }}>🎁 {v.gift ? 'Your gift' : 'Giving this as a gift?'}</h2>{v.gift && <span className="small muted"> · {v.gift.opensOn ? `opens ${fmt(v.gift.opensOn)}` : 'opens straight away'}</span>}</summary>
      <p className="small muted" style={{ margin: 0 }}>Add a note and pick the day it opens. Send the link whenever you like: until that day it shows a wrapped gift and nothing else.</p>
      <div className="grid2">
        <div><label htmlFor="g-to">For</label><input id="g-to" maxLength={40} value={f.to} onChange={set('to')} placeholder="Their name" /></div>
        <div><label htmlFor="g-from">From</label><input id="g-from" maxLength={40} value={f.from} onChange={set('from')} placeholder="Your name" /></div>
      </div>
      <div><label htmlFor="g-msg">Your note <span className="muted">({600 - f.message.length} left)</span></label>
        <textarea id="g-msg" rows={4} maxLength={600} value={f.message} onChange={set('message')} placeholder={one ? "Happy anniversary. One date, zero planning. You just have to show up." : "Happy anniversary. Two dates, zero planning. You just have to show up."} /></div>
      {late ? <p className="small muted" style={{ margin: 0 }}>They’ve already started, so this one is open now. Your note still shows above their dates.</p>
        : <div><label htmlFor="g-day">Opens on</label>
        <input id="g-day" type="date" min={today} value={f.opensOn} onChange={(e) => { setShift(null); set('opensOn')(e); }} style={{ maxWidth: 200 }} />
        <p className="small muted" style={{ margin: '4px 0 0' }}>{!f.opensOn
          ? `Empty means it opens straight away.${v.giftLatest ? ` It can open any day up to ${fmt(v.giftLatest)}, when the first clue arrives.` : ''}`
          : !v.giftLatest || f.opensOn <= v.giftLatest
            ? `They can open it on ${fmt(f.opensOn)}.${v.giftLatest ? ` The first clue arrives ${fmt(v.giftLatest)}.` : ''}`
            : `That’s after the first clue (${fmt(v.giftLatest)}), so ${one ? 'the date' : 'the dates'} would move later.`}</p></div>}
      {shift && (
        <div className="gift-shift stack" role="alertdialog" aria-label="Move the dates?" style={{ gap: 8 }}>
          <p style={{ margin: 0 }}><strong>To open on {fmt(f.opensOn)}, {shift.dates === 1 ? 'the date moves' : `all ${shift.dates} dates move`} {shift.weeks} week{shift.weeks > 1 ? 's' : ''} later.</strong> They keep their weekdays and times, so the opening hours we checked still apply. The first one becomes {fmt(shift.first)}. Every stop is checked again before anything changes.</p>
          <p className="small muted" style={{ margin: 0 }}>If a clue mentions the season or a holiday, it may read a little off on the new days.</p>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn small" onClick={() => send({ ...f, shift: true }, `Done. ${shift.dates === 1 ? 'The date' : 'The dates'} moved ${shift.weeks} week${shift.weeks > 1 ? 's' : ''} later and it opens ${fmt(f.opensOn)}.`)}>Move the dates</button>
            <button type="button" className="btn small ghost" onClick={() => setShift(null)}>Pick another day</button>
          </div>
        </div>
      )}
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn small ghost" onClick={() => send(late ? { ...f, opensOn: null } : f, !late && f.opensOn ? `Saved. It opens ${fmt(f.opensOn)}.` : 'Saved.')}>Save the gift</button>
        {v.gift && v.coupleToken && <a className="btn small ghost" href={`/p/${token}/gift`} target="_blank" rel="noopener">Printable gift card ↗</a>}
        {v.gift && <button type="button" className="linkish small" onClick={() => send(null, 'Gift removed. The link opens as normal.')}>Not a gift</button>}
      </div>
      <span className="small muted" role="status">{msg}</span>
    </details>
  );
}
