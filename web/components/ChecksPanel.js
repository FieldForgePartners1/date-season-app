'use client';
// What "passed every check" actually means, and what's still on the planner before approving.
// The list mirrors the validator in engine/src/validate.js: change one, change the other.
import { useEffect, useState } from 'react';
import { planTasks } from '../lib/tasks';

const CHECKED = [
  'Open at the time you’ll be there, from published opening hours for that day',
  'Inside the hours you said you’re free',
  'Estimated drive time between stops and from home, within your limit',
  'Outdoor stops finish before sunset',
  'Shows: the scheduled showtime from the listing, arriving early and staying to the end',
  'No clue gives away the place or the answer',
  'Nothing outside your budget, your “avoid” list or your tone',
];
const NOT_CHECKED = 'Not checked: whether tables or tickets are still available, live closures, or prices on the night.';

// Warnings from the checker, in plain words, that the planner should act on.
// A show we can't prove from listing hours: the planner checks showtimes, so link straight to them.
const SHOW = /^(.*): needs a confirmed show that night/;
const showtimes = (venue, iso) => `https://www.google.com/search?q=${encodeURIComponent(`${venue} showtimes ${new Date(`${iso}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`)}`;
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
function headline(items) {
  if (!items.length) return null;
  const shows = items.filter((c) => c.show).length;
  const n = (k) => NUM[k] ?? String(k);
  if (shows === items.length) return `${n(shows)} showtime${shows > 1 ? 's' : ''} to confirm.`;
  return `${n(items.length)} thing${items.length > 1 ? 's' : ''} to confirm.`;
}

const plainWarning = (w) => w
  .replace(/: no hours listed \(outdoor, assumed open\); recheck 48h before/, ': no hours published (outdoors). Check it’s open 2 days before.')
  .replace(/: needs a confirmed show that night \(listing hours can't prove one\)/, ': confirm there’s a show that night (the listing can’t prove it).')
  .replace(/^far trip \((\d+) min from home\): this season's one longer outing$/, 'Day trip: about $1 min from home.')
  .replace(/should be presented as optional spending/, 'buying something here is optional');

export default function ChecksPanel({ dates, surprised, kept, n = { one: 'date', many: 'dates' } }) {
  const passed = dates.filter((d) => d.ok);
  const accepted = dates.filter((d) => d.override?.accepted.length).length; // failed a check, used anyway
  const fmt = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const confirm = [];
  for (const d of passed) {
    for (const w of d.warnings ?? []) if (!/keywords were used|bonus spots without|no easier hint|^far trip/.test(w)) { const m = w.match(SHOW); confirm.push({ date: d.date, text: plainWarning(w), show: !!m, link: m ? showtimes(m[1], d.date) : null }); }
    if (!surprised) for (const t of planTasks({ bookingTasks: d.bookingTasks ?? [], stops: d.stops ?? [], date: d.date }).reserve) confirm.push({ date: d.date, id: `${t.label}: ${t.text}`, text: t.text.toLowerCase().startsWith(t.label.toLowerCase()) ? t.text : `${t.label}: ${t.text}`, task: true });
  }
  // Ticks are a memory aid for the planner, kept on this phone only.
  const key = (c) => `mallow:done:${c.date}:${(c.id ?? c.text).slice(0, 60)}`;
  const [done, setDone] = useState({});
  useEffect(() => { try { setDone(Object.fromEntries(confirm.map((c) => [key(c), localStorage.getItem(key(c)) === '1']))); } catch { /* private mode */ } }, [dates]); // eslint-disable-line react-hooks/exhaustive-deps
  const tick = (c) => { const k = key(c); const v = !done[k]; setDone((d) => ({ ...d, [k]: v })); try { v ? localStorage.setItem(k, '1') : localStorage.removeItem(k); } catch { /* ignore */ } };
  const ticked = confirm.filter((c) => done[key(c)]).length;
  return (
    <div className="checks">
      <details>
        <summary>{passed.length === dates.length
          ? <strong>{confirm.length ? `Your plan is ready. ${headline(confirm)}` : accepted ? 'Your plan is ready.' : 'Your plan is ready. Every stop checked.'}</strong>
          : <strong>{passed.length} of {dates.length} {n.many} are ready.{confirm.length ? ` ${headline(confirm)}` : ''}</strong>} {accepted > 0 && <>{accepted} {accepted > 1 ? n.many : n.one} on your say-so. </>}<span className="muted small">What we checked</span></summary>
        <ul className="small">{CHECKED.filter((c) => !kept || !/clue/.test(c)).map((c) => <li key={c}>✓ {c}</li>)}</ul>
        <p className="small muted" style={{ margin: 0 }}>{NOT_CHECKED}</p>
      </details>
      {confirm.length > 0 && <div className="confirm">
        <p className="small" style={{ margin: '0 0 6px' }}><strong>Worth checking first:</strong> <span className="muted">{ticked} of {confirm.length} done</span></p>
        <ul className="confirm-list small">{confirm.map((c, i) => (
          <li key={i}><label className="check" data-done={done[key(c)] ? '' : undefined}>
            <input type="checkbox" checked={!!done[key(c)]} onChange={() => tick(c)} />
            <span><span className="muted">{fmt(c.date)}</span> · {c.text}{c.link && <> <a className="mini" href={c.link} target="_blank" rel="noreferrer">Check showtimes ↗</a></>}</span>
          </label></li>))}</ul>
      </div>}
    </div>
  );
}
