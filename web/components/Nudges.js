'use client';
// "Nudge us" — push reminders on this device. States: checking, unsupported, needs-home-screen (iPhone),
// blocked, off, on. Every state says so in words, and turning them on sends a test straight away. Reminders never give away a clue, an answer or a stop they haven't opened.
import { useEffect, useState } from 'react';

const b64ToBytes = (s) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

// Some browsers never answer a sign-up. Give up out loud rather than spin forever.
const inTime = (p, ms = 20000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

const COPY = {
  couple: {
    isOn: 'Nudges are on for this phone',
    on: 'You’ll hear from us the evening before each date (with what to wear, when it matters), when its clue opens, and at each stop, with the one thing to do there.',
    title: 'Want a nudge?',
    body: "We'll tap you the evening before each date, when each clue arrives, and at each stop with the one thing to do there. Never the answer, or a stop you haven’t opened.",
    button: 'Nudge this phone',
  },
  planner: {
    isOn: 'Reminders are on for this phone',
    on: 'You’ll hear from us about things to book five days ahead, and any weather problem in the week before a date.',
    none: 'There’s nothing left to remind you about for this plan. These cover booking and weather in the days before.',
    title: 'Planner reminders',
    body: "We'll tap this phone five days before a date that needs booking, and if the forecast turns bad for an outdoor stop. Only you get these.",
    button: 'Remind this phone',
  },
};

export default function Nudges({ token, pushKey, onChange, who = 'couple', left = true }) {
  const api = who === 'planner' ? `/api/p/${token}/push` : `/api/s/${token}/push`;
  const c = COPY[who];
  const [state, setState] = useState('checking');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tested, setTested] = useState(null); // did the phone's push service take the test? null: not tried on this visit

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
      if (perm !== 'granted') { setState(perm === 'denied' ? 'blocked' : 'off'); if (perm !== 'denied') setErr('Reminders are still off: your phone asked for permission and didn’t get a yes. Tap again and choose Allow.'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      const sub = await inTime((async () => {
        await navigator.serviceWorker.ready;
        return (await reg.pushManager.getSubscription()) ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(pushKey) });
      })());
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error('save'), { say: j.error });
      localStorage.setItem(`mallow:push:${api}`, '1');
      setTested(!!j.tested); setState('on'); onChange?.(true);
    } catch (e) {
      setErr(e?.say ?? (state === 'on' ? 'The test didn’t go through. Check your connection and try again.' : 'Reminders are still off: this phone couldn’t sign up for them. Check your connection and try again.'));
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true); setErr('');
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
      setState('off'); setTested(null); onChange?.(false);
    } catch { setErr('Couldn’t turn them off. Check your connection and try again.'); } finally { setBusy(false); }
  }

  if (state === 'checking') return null;
  const problem = err && <p className="small" role="alert" style={{ color: '#A3221A', margin: '10px 0 0' }}>{err}</p>;
  if (state === 'on') return (
    <section className="card nudge" aria-labelledby="nudge-h">
      <h3 id="nudge-h" style={{ margin: 0 }}>✓ {c.isOn}</h3>
      <p className="small muted" style={{ margin: '4px 0 0' }}>{left ? c.on : c.none}</p>
      <p className="small" role="status" style={{ margin: tested == null ? 0 : '10px 0 0' }}>
        {tested === true && 'We just sent a test to this phone. Didn’t see it? Turn on notifications for this browser (or Mallow, if it’s on your Home Screen) in your phone’s settings.'}
        {tested === false && 'They’re on, but the test didn’t go through. Try sending it again.'}
      </p>
      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" className="btn ghost small" onClick={turnOn} disabled={busy}>{busy ? 'One moment…' : 'Send a test'}</button>
        <button type="button" className="linkish small" onClick={turnOff} disabled={busy}>Turn off</button>
      </div>
      {problem}
    </section>
  );
  // Nothing left to send: say so instead of offering a button that would never do anything.
  if (!left) return <p className="small muted" style={{ margin: 0 }}><strong>{c.title}:</strong> {c.none}</p>;
  return (
    <section className="card nudge" aria-labelledby="nudge-h">
      <h3 id="nudge-h" style={{ margin: 0 }}>{c.title}</h3>
      <p className="small muted" style={{ margin: '4px 0 12px' }}>
        {c.body}
      </p>
      {state === 'home-screen' ? (
        <><p className="small" style={{ margin: '0 0 6px' }}><strong>Not on yet.</strong> iPhones only allow reminders from the Home Screen:</p>
        <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Tap the Share button in Safari.</li>
          <li>Choose <strong>Add to Home Screen</strong>.</li>
          <li>Open Mallow from your Home Screen and turn them on there.</li>
        </ol></>
      ) : state === 'blocked' ? (
        <p className="small" style={{ margin: 0 }}><strong>Not on.</strong> Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.</p>
      ) : state === 'unsupported' ? (
        <p className="small" style={{ margin: 0 }}><strong>Not on.</strong> This browser can’t show reminders. Open this page in your phone’s main browser, up to date, and try there.</p>
      ) : (
        <button type="button" className="btn ghost small" onClick={turnOn} disabled={busy}>{busy ? 'Turning on…' : c.button}</button>
      )}
      {problem}
    </section>
  );
}
