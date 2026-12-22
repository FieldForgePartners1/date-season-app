'use client';
import { useState } from 'react';
import EmailLink from '../../components/EmailLink';

export default function LoginForm({ mailOn }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState('');
  if (!mailOn) return (
    <>
      <p className="muted" style={{ margin: 0 }}>Sign-in by email is almost ready. For now, find your dates with the email and 4-digit code you saved.</p>
      <EmailLink api="/api/links" find title="Find my dates" blurb="Email + code you saved." />
    </>
  );
  if (state === 'sent') return <p className="speech" style={{ margin: 0 }}>Check your inbox for a sign-in link from Mallow. It works for 15 minutes. (Peek in spam too.)</p>;
  return (
    <form className="stack" style={{ gap: 10 }} onSubmit={async (e) => {
      e.preventDefault(); setState('sending');
      const r = await fetch('/api/auth/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const j = await r.json().catch(() => ({})); setState(j.ok ? 'sent' : j.error ?? 'Something went wrong.');
    }}>
      <p className="muted" style={{ margin: 0 }}>No password. We email you a link.</p>
      <label htmlFor="login-email" style={{ margin: 0 }}>Your email</label>
      <input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" />
      <button className="btn" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Email me a sign-in link'}</button>
      {state && !['sending', 'sent'].includes(state) && <p className="small error" style={{ margin: 0 }}>{state}</p>}
    </form>
  );
}
