'use client';
// The partner side of a gift. Before its day: a wrapped box with a tag and a countdown (the server sends
// nothing else). On the day: the giver's note, then "Unwrap it" leads to the sealed letter. After that the
// note stays at the top, folded.
import { useEffect, useState } from 'react';

const day = (iso, tz) => new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: tz || undefined });
function left(ms) {
  if (ms <= 0) return 'any moment now';
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return d > 0 ? `${d} day${d > 1 ? 's' : ''}, ${h} hour${h === 1 ? '' : 's'}` : h > 0 ? `${h} hour${h > 1 ? 's' : ''}, ${m} min` : `${m} min`;
}

function Tag({ g }) {
  return (
    <p className="gift-tag">
      {g.to ? <>For <b>{g.to}</b></> : 'For you'}{g.from ? <>, from <b>{g.from}</b></> : null}
    </p>
  );
}

export function GiftWrapped({ g, tz }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const ms = new Date(g.opensAt).getTime() - now;
  const due = ms <= 0;
  useEffect(() => { if (due) { const t = setTimeout(() => location.reload(), 1500); return () => clearTimeout(t); } }, [due]);
  return (
    <section className="gift-wrap stack" aria-label="A wrapped gift">
      <div className="gift-box" aria-hidden="true"><span className="gift-bow">🎀</span></div>
      <Tag g={g} />
      <h1 style={{ margin: 0 }}>Not yet!</h1>
      <p style={{ margin: 0 }}>This gift opens on <b>{day(g.opensAt, tz)}</b>.</p>
      <p className="gift-count" role="timer" aria-live="off">{left(ms)} to go</p>
      <p className="small muted" style={{ margin: 0 }}>Keep this link and come back then. No peeking: there’s nothing to see until it opens.</p>
    </section>
  );
}

export function GiftNote({ g, token, children }) {
  const key = `mallow-unwrapped-${token ?? 'preview'}`;
  const [open, setOpen] = useState(false);
  useEffect(() => { try { setOpen(localStorage.getItem(key) === '1'); } catch {} }, [key]);
  const unwrap = () => { setOpen(true); try { localStorage.setItem(key, '1'); } catch {} };
  if (open) return <>{children}</>;
  return (
    <section className="card gift-note stack" aria-label="A note with your gift">
      <p className="eyebrow" style={{ margin: 0 }}>🎁 A gift</p>
      <Tag g={g} />
      {g.message && <blockquote className="gift-msg">{g.message}</blockquote>}
      <button type="button" className="btn" onClick={unwrap}>Unwrap it</button>
    </section>
  );
}

export function GiftNoteFolded({ g }) {
  if (!g?.message) return null;
  return (
    <details className="gift-folded small">
      <summary>💌 Your note from {g.from || 'the giver'}</summary>
      <blockquote className="gift-msg">{g.message}</blockquote>
    </details>
  );
}
