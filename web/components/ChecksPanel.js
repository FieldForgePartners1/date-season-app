'use client';
// What "passed every check" actually means, and what's still on the planner before approving.
// The list mirrors the validator in engine/src/validate.js: change one, change the other.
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
const plainWarning = (w) => w
  .replace(/: no hours listed \(outdoor, assumed open\); recheck 48h before/, ': no hours published (outdoors). Check it’s open 2 days before.')
  .replace(/: needs a confirmed show that night \(listing hours can't prove one\)/, ': confirm there’s a show that night (the listing can’t prove it).')
  .replace(/^far trip \((\d+) min from home\): this season's one longer outing$/, 'Day trip: about $1 min from home.')
  .replace(/should be presented as optional spending/, 'buying something here is optional');

export default function ChecksPanel({ dates, surprised }) {
  const passed = dates.filter((d) => d.ok);
  const fmt = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const confirm = [];
  for (const d of passed) {
    for (const w of d.warnings ?? []) if (!/keywords were used|bonus spots without|no easier hint|^far trip/.test(w)) confirm.push({ date: d.date, text: plainWarning(w) });
    if (!surprised) for (const t of planTasks({ bookingTasks: d.bookingTasks ?? [], stops: d.stops ?? [] }).reserve) confirm.push({ date: d.date, text: `${t.label}: ${t.text}`, task: true });
  }
  return (
    <div className="checks">
      <details>
        <summary><strong>{passed.length} of {dates.length} dates passed every check.</strong> <span className="muted small">What we checked</span></summary>
        <ul className="small">{CHECKED.map((c) => <li key={c}>✓ {c}</li>)}</ul>
        <p className="small muted" style={{ margin: 0 }}>{NOT_CHECKED}</p>
      </details>
      {confirm.length > 0 && <div className="confirm">
        <p className="small" style={{ margin: '0 0 6px' }}><strong>Before you approve, you still need to:</strong></p>
        <ul className="small">{confirm.map((c, i) => <li key={i}><span className="muted">{fmt(c.date)}</span> · {c.text}</li>)}</ul>
      </div>}
    </div>
  );
}
