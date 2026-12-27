'use client';
// Offers to add plans this phone remembers (from Welcome back) to the account, and signs out.
import { useEffect, useState } from 'react';

export default function MeClient({ known }) {
  const [local, setLocal] = useState([]);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem('mallow:places') || '[]');
      setLocal(list.filter((x) => x?.token && !known.includes(`/${x.kind === 'planner' ? 'p' : 's'}/${x.token}`)));
    } catch { /* ignore */ }
  }, [known]);
  return (
    <div className="stack" style={{ gap: 8 }}>
      {local.length > 0 && (
        <div className="note small">
          <p style={{ margin: '0 0 8px' }}>This phone remembers {local.length} more {local.length === 1 ? 'plan' : 'plans'}: {local.map((x) => x.title || 'Your dates').join(', ')}.</p>
          <button type="button" className="btn small" onClick={async () => {
            const r = await fetch('/api/auth/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: local.map((x) => ({ kind: x.kind, token: x.token })) }) }).catch(() => null);
            const j = (await r?.json().catch(() => null)) ?? {}; if (j.ok) location.reload(); else setMsg(j.error ?? 'Could not add them.');
          }}>Add {local.length === 1 ? 'it' : 'them'} to my account</button>
          {msg && <p className="error small">{msg}</p>}
        </div>
      )}
      <button type="button" className="linkish small" style={{ justifySelf: 'start' }} onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/'; }}>Sign out</button>
    </div>
  );
}
