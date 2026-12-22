'use client';
// "When are you both free?" Two ways in, one result (a list of dates with times):
//   free: tap the days you are free.
//   busy: say how many dates and which days suit you, tap the days you can't do; we pick for you.
// One "usually" time covers every date. Each date is one slim row; custom times only when asked for.
import { useState } from 'react';

export const PRESETS = [
  { id: 'morning', label: 'Morning', hint: '9am–1pm', start: '09:00', end: '13:00' },
  { id: 'afternoon', label: 'Afternoon', hint: '1–5:30pm', start: '13:00', end: '17:30' },
  { id: 'evening', label: 'Evening', hint: '6–10pm', start: '18:00', end: '22:00' },
  { id: 'day', label: 'All day', hint: '10am–6pm', start: '10:00', end: '18:00' },
];
const presetOf = (d) => PRESETS.find((p) => p.start === d.start && p.end === d.end)?.id ?? 'custom';

// Local calendar dates (toISOString would shift the day for anyone west of UTC in the evening).
export const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (s, o) => fromIso(s).toLocaleDateString('en-US', o);
const long = (s) => fmt(s, { weekday: 'long', month: 'long', day: 'numeric' });
const firstOfMonth = (s) => { const d = fromIso(s); return new Date(d.getFullYear(), d.getMonth(), 1); };

export function nextWeekdays(weekday, n, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + (((weekday - d.getDay() + 7) % 7) || 7));
  return Array.from({ length: n }, () => { const s = localIso(d); d.setDate(d.getDate() + 7); return s; });
}

// Which time of day a window is, for its colour: an exact preset, or the nearest by length and start.
export function slotOf(d) {
  const p = presetOf(d);
  if (p !== 'custom') return p;
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const a = toMin(d.start), b = toMin(d.end);
  if (b - a >= 330) return 'day';
  return a < 12 * 60 ? 'morning' : a < 17 * 60 ? 'afternoon' : 'evening';
}
const t12 = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };

export default function DatesStep({ dates, onChange, dayTrip, max = 6 }) {
  const today = localIso(new Date());
  const [month, setMonth] = useState(() => firstOfMonth(today));
  const [usual, setUsual] = useState(() => (dates[0] ? slotOf(dates[0]) : 'evening'));
  const [editing, setEditing] = useState(null);
  const usualP = PRESETS.find((p) => p.id === usual);
  const picked = new Map(dates.map((d) => [d.date, d]));
  const sorted = [...dates].sort((a, b) => a.date.localeCompare(b.date));
  const full = dates.length >= max;
  const mk = (date) => ({ date, start: usualP.start, end: usualP.end, farOk: false });

  // Tapping a day adds it at the selected time of day. Tapping it again with a different time
  // selected switches it to that time; with the same time selected, removes it.
  const tap = (s) => {
    const d = picked.get(s);
    if (!d) { if (!full) onChange([...dates, mk(s)]); return; }
    if (slotOf(d) !== usual) onChange(dates.map((x) => (x.date === s ? { ...x, start: usualP.start, end: usualP.end } : x)));
    else onChange(dates.filter((x) => x.date !== s));
  };
  const remove = (s) => onChange(dates.filter((d) => d.date !== s));
  const patch = (s, p) => onChange(dates.map((d) => (d.date === s ? { ...d, ...p } : d)));
  const fill = (wd) => {
    const add = nextWeekdays(wd, 3).filter((s) => !picked.has(s));
    if (!add.length) return;
    onChange([...dates, ...add.map((s) => mk(s))].slice(0, max));
  };

  const canBack = month > firstOfMonth(today);
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div>
        <p className="field-label" style={{ marginBottom: 2 }}>Pick a time, then tap the days</p>
        <p className="small muted" style={{ margin: '0 0 8px' }}>Each colour is a time of day. To change a day, pick another time and tap it again.</p>
        <div className="seg four slots" role="radiogroup" aria-label="Time of day for the days you tap">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" role="radio" data-slot={p.id} aria-checked={usual === p.id} onClick={() => setUsual(p.id)}>
              <i className="slot-dot" aria-hidden="true" />{p.label}<span>{p.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="cal">
        <p className="small muted" style={{ margin: '0 0 10px' }}>Tap the days you’re both free.</p>
        <div className="cal-head">
          <button type="button" className="cal-nav" onClick={() => shift(-1)} disabled={!canBack} aria-label="Earlier months">‹</button>
          <button type="button" className="cal-nav" onClick={() => shift(1)} aria-label="Later months">›</button>
        </div>
        <div className="cal-months">
          {[0, 1].map((k) => {
            const m = new Date(month.getFullYear(), month.getMonth() + k, 1);
            const nDays = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
            const cells = [...Array(m.getDay()).fill(null), ...Array.from({ length: nDays }, (_, i) => localIso(new Date(m.getFullYear(), m.getMonth(), i + 1)))];
            return (
              <div key={k}>
                <strong className="cal-title" aria-live="polite">{m.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
                <div className="cal-grid">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="cal-dow" aria-hidden="true">{d}</span>)}
                  {cells.map((s, i) => {
                    if (s === null) return <span key={`x${i}`} />;
                    const d = picked.get(s);
                    const slot = d ? slotOf(d) : undefined;
                    return (
                      <button key={s} type="button" className="cal-day" data-state={d ? 'on' : undefined} data-slot={slot} data-today={s === today || undefined}
                        aria-pressed={!!d} disabled={s < today || (full && !d)} onClick={() => tap(s)}
                        aria-label={`${long(s)}${d ? `, picked, ${PRESETS.find((p) => p.id === slot).label.toLowerCase()}` : ''}`}>
                        {Number(s.slice(8))}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <div className="row small" style={{ gap: 8, marginTop: 12 }}>
          <span className="muted">Quick:</span>
          <button type="button" className="chip" onClick={() => fill(5)} disabled={full}>3 Fridays</button>
          <button type="button" className="chip" onClick={() => fill(6)} disabled={full}>3 Saturdays</button>
          <button type="button" className="chip" onClick={() => fill(0)} disabled={full}>3 Sundays</button>
        </div>
      </div>

      <div>
        <p className="field-label">{dates.length ? `Your dates: ${dates.length}${full ? ' (the most for one month)' : ''}` : 'No dates yet.'}</p>
        <ul className="picked">
          {sorted.map((d) => {
            const slot = slotOf(d); const ed = editing === d.date;
            return (
              <li key={d.date} data-slot={slot}>
                <i className="slot-dot" aria-hidden="true" />
                <span className="picked-date">{fmt(d.date, ed ? { month: 'short', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                {ed ? (
                  <span className="picked-times">
                    <input type="time" aria-label={`Start on ${long(d.date)}`} value={d.start} step={900} onChange={(e) => e.target.value && e.target.value < d.end && patch(d.date, { start: e.target.value })} />
                    <span aria-hidden="true">–</span>
                    <input type="time" aria-label={`End on ${long(d.date)}`} value={d.end} step={900} onChange={(e) => e.target.value && e.target.value > d.start && patch(d.date, { end: e.target.value })} />
                  </span>
                ) : (
                  <button type="button" className="picked-time" onClick={() => setEditing(d.date)} aria-label={`${t12(d.start)} to ${t12(d.end)} on ${long(d.date)}. Change times`}>
                    {t12(d.start)}–{t12(d.end)}
                  </button>
                )}
                {ed
                  ? <button type="button" className="x done" onClick={() => setEditing(null)} aria-label="Done changing times">✓</button>
                  : <button type="button" className="x" onClick={() => remove(d.date)} aria-label={`Remove ${long(d.date)}`}>×</button>}
              </li>
            );
          })}
        </ul>
      </div>

      {dayTrip && sorted.length > 0 && (
        <div>
          <p className="field-label" style={{ marginBottom: 2 }}>Which day could be a longer trip?</p>
          <p className="small muted" style={{ margin: '0 0 8px' }}>Optional. The others stay close to home.</p>
          <div className="chips">
            {sorted.map((d) => (
              <button key={d.date} type="button" className="chip" aria-pressed={d.farOk} onClick={() => patch(d.date, { farOk: !d.farOk })}>
                {fmt(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
