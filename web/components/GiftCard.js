'use client';
// Planner page: turn this month into a gift. Who it's for, a personal message, and the day it opens.
// The link can go out any time: it stays wrapped until that day. Plus a printable gift card.
import { useState } from 'react';

export default function GiftCard({ v, token, onView }) {
  const g = v.gift ?? {};
  const [f, setF] = useState({ to: g.to ?? v.names?.partner ?? '', from: g.from ?? v.names?.planner ?? '', message: g.message ?? '', opensOn: g.opensOn ?? '' });
  const [msg, setMsg] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const today = new Date().toISOString().slice(0, 10);
  const late = !!v.giftLatest && v.giftLatest < today;
  const send = async (gift, done) => {
    setMsg('Saving…');
    try {
      const r = await fetch(`/api/p/${token}/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gift }) });
      const j = await r.json();
      if (j.view) onView(j.view);
      setMsg(j.ok ? done : j.error ?? 'Could not save.');
    } catch { setMsg('Could not reach the server.'); }
  };
  const fmt = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <details className="card stack gift-card" open={!!v.gift || v.buyer === 'gift'} style={{ marginBottom: 16 }}>
      <summary><h2 style={{ display: 'inline', margin: 0 }}>🎁 {v.gift ? 'Your gift' : 'Giving this as a gift?'}</h2></summary>
      <p className="small muted" style={{ margin: 0 }}>Add a note and pick the day it opens. Send the link whenever you like: until that day it shows a wrapped gift and nothing else.</p>
      <div className="grid2">
        <div><label htmlFor="g-to">For</label><input id="g-to" maxLength={40} value={f.to} onChange={set('to')} placeholder="Their name" /></div>
        <div><label htmlFor="g-from">From</label><input id="g-from" maxLength={40} value={f.from} onChange={set('from')} placeholder="Your name" /></div>
      </div>
      <div><label htmlFor="g-msg">Your note <span className="muted">({600 - f.message.length} left)</span></label>
        <textarea id="g-msg" rows={4} maxLength={600} value={f.message} onChange={set('message')} placeholder="Happy anniversary. Two dates, zero planning. You just have to show up." /></div>
      {late ? <p className="small muted" style={{ margin: 0 }}>The first clue is already out, so this one opens straight away. Your note still shows before the first letter.</p>
        : <div><label htmlFor="g-day">Opens on</label>
        <input id="g-day" type="date" min={today} max={v.giftLatest ?? undefined} value={f.opensOn} onChange={set('opensOn')} style={{ maxWidth: 200 }} />
        <p className="small muted" style={{ margin: '4px 0 0' }}>{v.giftLatest ? `By ${fmt(v.giftLatest)} at the latest: that’s when the first clue arrives. ` : ''}Leave it empty to open straight away.</p></div>}
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn small" onClick={() => send(late ? { ...f, opensOn: null } : f, !late && f.opensOn ? `Saved. It opens ${fmt(f.opensOn)}.` : 'Saved.')}>Save the gift</button>
        {v.gift && v.coupleToken && <a className="btn small ghost" href={`/p/${token}/gift`} target="_blank" rel="noopener">Printable gift card ↗</a>}
        {v.gift && <button type="button" className="linkish small" onClick={() => send(null, 'Gift removed. The link opens as normal.')}>Not a gift</button>}
      </div>
      <span className="small muted" role="status">{msg}</span>
    </details>
  );
}
