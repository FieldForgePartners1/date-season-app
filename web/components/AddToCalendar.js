'use client';
// Calendar buttons. A webcal: link only works where an app has claimed it (Apple Calendar), and does nothing at
// all on most Android phones. So a tap opens a short list of ways that work, the one for this device first.
// `items`: [{ token, label }], each a planner or couple token. `dates`: the dates to offer to Google one by one.
import { useEffect, useState } from 'react';

const fmtShort = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

export default function AddToCalendar({ items, dates }) {
  const [open, setOpen] = useState(null);
  const [apple, setApple] = useState(false);
  useEffect(() => setApple(/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)), []);
  const token = items.find((x) => x.token === open)?.token;
  const ahead = token ? dates.filter((d) => d >= today()) : [];
  const google = ahead.map((d) => (
    <a key={d} className="btn ghost small" href={`/cal/${token}?google=${d}`} target="_blank" rel="noreferrer">{ahead.length > 1 ? `Google: ${fmtShort(d)}` : 'Google Calendar'}</a>
  ));
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row">{items.map((x) => (
        <button key={x.token} type="button" className="btn ghost small" aria-expanded={open === x.token} onClick={() => setOpen(open === x.token ? null : x.token)}>📅 {x.label}</button>
      ))}</div>
      {token && (
        <div className="stack cal-ways" style={{ gap: 10 }} role="group" aria-label="Choose your calendar">
          <p className="small" style={{ margin: 0 }}><strong>Which calendar do you use?</strong></p>
          <div className="row" style={{ gap: 8 }}>
            {apple && <a className="btn ghost small" href={`webcal://${window.location.host}/cal/${token}.ics`}>Apple Calendar</a>}
            {google}
            <a className="btn ghost small" href={`/cal/${token}.ics`} download>Another calendar (file)</a>
          </div>
          <p className="small muted" style={{ margin: 0 }}>{ahead.length > 0 && 'Google opens with everything filled in: press Save there. '}If one doesn’t open, use the file.</p>
        </div>
      )}
    </div>
  );
}
