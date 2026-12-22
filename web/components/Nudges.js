'use client';
// "Nudge us" — push reminders on this device. States: checking, unsupported, needs-home-screen (iPhone),
// blocked, off, on. Reminders never name the place, the clue or the answer.
import { useEffect, useState } from 'react';

const b64ToBytes = (s) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export default function Nudges({ token, pushKey, onChange }) {
  const [state, setState] = useState('checking');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        setState(ios && !standalone ? 'home-screen' : 'unsupported'); return;
      }
      if (!pushKey) { setState('unsupported'); return; }
      if (Notification.permission === 'denied') { setState('blocked'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? 'on' : 'off');
    })().catch(() => setState('unsupported'));
  }, [pushKey]);

  async function turnOn() {
    setBusy(true); setErr('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { setState(perm === 'denied' ? 'blocked' : 'off'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(pushKey) });
      const r = await fetch(`/api/s/${token}/push`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) });
      if (!r.ok) throw new Error('save');
      setState('on'); onChange?.(true);
    } catch {
      setErr("That didn't work. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch(`/api/s/${token}/push`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState('off'); onChange?.(false);
    } finally { setBusy(false); }
  }

  if (state === 'checking' || state === 'unsupported') return null;
  if (state === 'on') return (
    <p className="small muted" style={{ margin: 0 }} role="status">
      Nudges are on for this phone: the evening before each date, and when its clue opens.{' '}
      <button type="button" className="linkish" onClick={turnOff} disabled={busy}>Turn off</button>
    </p>
  );
  return (
    <section className="card nudge" aria-labelledby="nudge-h">
      <h3 id="nudge-h" style={{ margin: 0 }}>Want a nudge?</h3>
      <p className="small muted" style={{ margin: '4px 0 12px' }}>
        We'll tap you the evening before each date, and again when its clue opens at 7am. Never the place or the answer.
      </p>
      {state === 'home-screen' ? (
        <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Tap the Share button in Safari.</li>
          <li>Choose <strong>Add to Home Screen</strong>.</li>
          <li>Open Date Season from your Home Screen and turn nudges on there.</li>
        </ol>
      ) : state === 'blocked' ? (
        <p className="small" style={{ margin: 0 }}>Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.</p>
      ) : (
        <button type="button" className="btn small" onClick={turnOn} disabled={busy}>{busy ? 'Turning on…' : 'Nudge this phone'}</button>
      )}
      {err && <p className="small" role="alert" style={{ color: '#A3221A', margin: '10px 0 0' }}>{err}</p>}
    </section>
  );
}
