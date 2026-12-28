'use client';
// Pilot "accounts": save this page under your email and a 4-digit code (planner and partner pages),
// then "Find my dates" on the sign-in page with the same two. The link is emailed too when email is switched on.
import { useId, useState } from 'react';

export default function EmailLink({ api, find = false, title, blurb, compact = false }) {
  const [open, setOpen] = useState(!compact);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [state, setState] = useState('idle');
  const [msg, setMsg] = useState('');
  const [items, setItems] = useState([]);
  const uid = useId();
  async function send(e) {
    e.preventDefault(); setState('busy'); setMsg('');
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code }) });
      const j = await r.json();
      if (j.ok) { setState('done'); setMsg(j.message ?? ''); setItems(j.items ?? []); }
      else { setState('idle'); setMsg(j.error ?? 'That didn’t work.'); }
    } catch { setState('idle'); setMsg('Could not reach the server.'); }
  }
  if (!open) return <button type="button" className="linkish small" onClick={() => setOpen(true)}>{title}</button>;
  return (
    <form className="email-link" onSubmit={send}>
      <p className="small" style={{ margin: 0 }}><strong>{title}</strong> {blurb && <span className="muted">{blurb}</span>}</p>
      {state === 'done' ? (
        find
          ? <ul className="found-links">{items.map((x) => <li key={x.path}><a href={x.path}>{x.title}</a> <span className="muted small">{x.kind === 'planner' ? 'planner page' : 'secret dates'}</span></li>)}</ul>
          : <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>
      ) : (
        <div className="email-row">
          <div className="field-e"><label htmlFor={`${uid}-e`}>Email</label>
            <input id={`${uid}-e`} type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
          <div className="field-c"><label htmlFor={`${uid}-c`}>{find ? 'Your 4-digit code' : 'Pick a 4-digit code'}</label>
            <input id={`${uid}-c`} className="code" required inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="1234" /></div>
          <button className="btn small" disabled={state === 'busy'}>{state === 'busy' ? '…' : find ? 'Find' : 'Save'}</button>
        </div>
      )}
      {msg && state !== 'done' && <p className="small" role="alert" style={{ margin: 0, color: '#A3221A' }}>{msg}</p>}
    </form>
  );
}
