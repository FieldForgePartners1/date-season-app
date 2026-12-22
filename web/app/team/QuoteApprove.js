'use client';
// On the team page: put an opted-in quote on the homepage, or take it down.
import { useState } from 'react';

export default function QuoteApprove({ teamKey, sid, at, approved, who }) {
  const [on, setOn] = useState(approved);
  const [busy, setBusy] = useState(false);
  return (
    <p className="row small" style={{ gap: 8, margin: '6px 0 0' }}>
      <span className="pill ok">OK to quote · {who}</span>
      <button type="button" className="btn small ghost" disabled={busy} onClick={async () => {
        setBusy(true);
        const r = await fetch('/api/team/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: teamKey, sid, at, approved: !on }) });
        const j = await r.json().catch(() => ({})); if (j.ok) setOn(!on); setBusy(false);
      }}>{on ? 'On the homepage · Take down' : 'Put on the homepage'}</button>
    </p>
  );
}
