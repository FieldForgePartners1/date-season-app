'use client';
// Calendar buttons. A webcal: link only works where an app has claimed it (Apple Calendar), and does nothing at
// all on most Android phones. So a tap opens a short list of ways that work, the one for this device first.
// All dates at once goes through the calendar file's address: Apple and Google both add it as one calendar that holds
// every date. Google takes that address only on a computer, so on a phone its dates are offered one by one.
// `items`: [{ token, label }], each a planner or couple token. `dates`: the plan's dates.
import { useEffect, useState } from 'react';

const fmtShort = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

export default function AddToCalendar({ items, dates }) {
  const [open, setOpen] = useState(null);
  const [device, setDevice] = useState({ apple: false, handheld: false });
  useEffect(() => {
    const ua = navigator.userAgent, mac = /Macintosh/.test(ua); // an iPad says it's a Mac, but has a touch screen
    setDevice({ apple: mac || /iPad|iPhone|iPod/.test(ua), handheld: /Android|iPad|iPhone|iPod/.test(ua) || (mac && navigator.maxTouchPoints > 1) });
  }, []);
  const token = items.find((x) => x.token === open)?.token;
  const ahead = token ? dates.filter((d) => d >= today()) : [];
  const many = ahead.length > 1;
  const feed = token && `webcal://${window.location.host}/cal/${token}.ics`;
  const oneByOne = ahead.map((d) => (
    <a key={d} className="btn ghost small" href={`/cal/${token}?google=${d}`} target="_blank" rel="noreferrer">{many ? `Google: ${fmtShort(d)}` : 'Google Calendar'}</a>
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
            {device.apple && <a className="btn ghost small" href={feed}>{many ? 'Add all to Apple Calendar' : 'Apple Calendar'}</a>}
            {!many && oneByOne}
            {many && !device.handheld && <a className="btn ghost small" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed)}`} target="_blank" rel="noreferrer">Add all to Google Calendar</a>}
            <a className="btn ghost small" href={`/cal/${token}.ics`} download>{many ? 'All dates in one file' : 'Another calendar (file)'}</a>
          </div>
          {many && device.handheld && <>
            <p className="small" style={{ margin: 0 }}>On a phone, Google takes one date at a time. To add them all at once, open this page on a computer.</p>
            <div className="row" style={{ gap: 8 }}>{oneByOne}</div>
          </>}
          <p className="small muted" style={{ margin: 0 }}>{many && !device.handheld ? 'Google asks once, then shows every date. ' : ahead.length > 0 && 'Google opens with everything filled in: press Save there. '}If one doesn’t open, use the file.</p>
        </div>
      )}
    </div>
  );
}
