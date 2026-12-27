'use client';
// "Nudge us" — push reminders on this device. States: checking, unsupported, needs-home-screen (iPhone),
// blocked, off, on. Reminders never give away a clue, an answer or a stop they haven't opened.
import { useEffect, useState } from 'react';

const b64ToBytes = (s) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const COPY = {
  couple: {
    on: 'Nudges are on for this phone: the evening before each date (with what to wear, when it matters), when its clue opens, and at each stop, with the one thing to do there.',
    title: 'Want a nudge?',
    body: "We'll tap you the evening before each date, when each clue arrives, and at each stop with the one thing to do there. Never the answer, or a stop you haven’t opened.",
    button: 'Nudge this phone',
  },
  planner: {
    on: 'Planner reminders are on for this phone: things to book five days ahead, and any weather problem in the week before a date.',
    title: 'Planner reminders',
    body: "We'll tap this phone five days before a date that needs booking, and if the forecast turns bad for an outdoor stop. Only you get these.",
    button: 'Remind this phone',
  },
};

export default function Nudges({ token, pushKey, onChange, who = 'couple' }) {
  const api = who === 'planner' ? `/api/p/${token}/push` : `/api/s/${token}/push`;
  const c = COPY[who];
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
      setState(sub && localStorage.getItem(`mallow:push:${api}`) ? 'on' : 'off');
    })().catch(() => setState('unsupported'));
  }, [pushKey, api]);

  async function turnOn() {
    setBusy(true); setErr('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { setState(perm === 'denied' ? 'blocked' : 'off'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(pushKey) });
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'save'); }
      localStorage.setItem(`mallow:push:${api}`, '1');
      setState('on'); onChange?.(true);
    } catch (e) {
      setErr(e?.message && e.message !== 'save' && !/fetch/i.test(e.message) ? e.message : "That didn't work. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch(api, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        // Keep the browser subscription if this phone still gets the other kind of reminder.
        const others = Object.keys(localStorage).filter((k) => k.startsWith('mallow:push:') && k !== `mallow:push:${api}`);
        if (!others.length) await sub.unsubscribe();
      }
      localStorage.removeItem(`mallow:push:${api}`);
      setState('off'); onChange?.(false);
    } finally { setBusy(false); }
  }

  if (state === 'checking' || state === 'unsupported') return null;
  if (state === 'on') return (
    <p className="small muted" style={{ margin: 0 }} role="status">
      {c.on}{' '}
      <button type="button" className="linkish" onClick={turnOff} disabled={busy}>Turn off</button>
    </p>
  );
  return (
    <section className="card nudge" aria-labelledby="nudge-h">
      <h3 id="nudge-h" style={{ margin: 0 }}>{c.title}</h3>
      <p className="small muted" style={{ margin: '4px 0 12px' }}>
        {c.body}
      </p>
      {state === 'home-screen' ? (
        <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Tap the Share button in Safari.</li>
          <li>Choose <strong>Add to Home Screen</strong>.</li>
          <li>Open Mallow from your Home Screen and turn nudges on there.</li>
        </ol>
      ) : state === 'blocked' ? (
        <p className="small" style={{ margin: 0 }}>Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.</p>
      ) : (
        <button type="button" className="btn small" onClick={turnOn} disabled={busy}>{busy ? 'Turning on…' : c.button}</button>
      )}
      {err && <p className="small" role="alert" style={{ color: '#A3221A', margin: '10px 0 0' }}>{err}</p>}
    </section>
  );
}
