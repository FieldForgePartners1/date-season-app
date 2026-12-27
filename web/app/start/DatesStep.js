'use client';
// "When are you both free?" Two ways in, one result (a list of dates with times):
//   free: tap the days you are free.
//   busy: say how many dates and which days suit you, tap the days you can't do; we pick for you.
// One "usually" time covers every date. Each date is one slim row; custom times only when asked for.
import { useState } from 'react';
import { holidayOn, holidayNote } from '../../lib/holidays';

export const PLAN_DATES = 2; // the subscription: 2 dates a month
export const MAX_DAYS = 4;   // days they can offer; we plan the best PLAN_DATES

export const PRESETS = [
  { id: 'morning', label: 'Morning', hint: '9am–1pm', start: '09:00', end: '13:00' },
  { id: 'afternoon', label: 'Afternoon', hint: '1–5:30pm', start: '13:00', end: '17:30' },
  { id: 'evening', label: 'Evening', hint: '6–10pm', start: '18:00', end: '22:00' },
  { id: 'day', label: 'All day', hint: '10am–6pm', start: '10:00', end: '18:00' },
];
const KID_EVENING = {
  kids: { hint: '5–9pm', start: '17:00', end: '21:00' },
  little: { hint: '5–7:30pm', start: '17:00', end: '19:30' },
};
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

// Which time of day a window is, for its color: an exact preset, or the nearest by length and start.
export function slotOf(d) {
  const p = presetOf(d);
  if (p !== 'custom') return p;
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const a = toMin(d.start), b = toMin(d.end);
  if (b - a >= 330) return 'day';
  return a < 12 * 60 ? 'morning' : a < 17 * 60 ? 'afternoon' : 'evening';
}
const t12 = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };

export default function DatesStep({ dates, onChange, dayTrip, max = MAX_DAYS, plan = PLAN_DATES, youngest = '' }) {
  // With kids coming, evenings start and end earlier (the limits are in engine/src/family.js).
  const presets = PRESETS.map((p) => (p.id === 'evening' && KID_EVENING[youngest] ? { ...p, ...KID_EVENING[youngest] } : p));
  const today = localIso(new Date());
  const [month, setMonth] = useState(() => firstOfMonth(today));
  const [usual, setUsual] = useState(() => (dates[0] ? slotOf(dates[0]) : youngest === 'kids' || youngest === 'little' ? 'afternoon' : 'evening'));
  const [editing, setEditing] = useState(null);
  const usualP = presets.find((p) => p.id === usual);
  const picked = new Map(dates.map((d) => [d.date, d]));
  const sorted = [...dates].sort((a, b) => a.date.localeCompare(b.date));
  const full = dates.length >= max;
  const mk = (date) => ({ date, start: usualP.start, end: usualP.end, farOk: false });

  // Tap a day to add it at the selected time of day; tap it again to remove it. (Change one day's
  // time in the list below.)
  const tap = (s) => {
    if (picked.has(s)) onChange(dates.filter((x) => x.date !== s));
    else if (!full) onChange([...dates, mk(s)]);
  };
  const remove = (s) => onChange(dates.filter((d) => d.date !== s));
  const patch = (s, p) => onChange(dates.map((d) => (d.date === s ? { ...d, ...p } : d)));
  // Shortcut: fill the free slots with the next few of a weekday (holidays included, but flagged).
  const fill = (wd) => {
    const add = nextWeekdays(wd, max).filter((s) => !picked.has(s)).slice(0, max - dates.length);
    if (add.length) onChange([...dates, ...add.map((s) => mk(s))]);
  };
  const flagged = sorted.filter((d) => holidayOn(d.date));
  const planned = Math.min(plan, dates.length);

  const canBack = month > firstOfMonth(today);
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div>
        <p className="field-label" style={{ marginBottom: 6 }}>1. Pick a time</p>
        <div className="seg four slots" role="radiogroup" aria-label="Time of day for the days you tap">
          {presets.map((p) => (
            <button key={p.id} type="button" role="radio" data-slot={p.id} aria-checked={usual === p.id} onClick={() => setUsual(p.id)}>
              <i className="slot-dot" aria-hidden="true" />{p.label}<span>{p.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="cal">
        <p className="field-label" style={{ margin: '0 0 4px' }}>2. Tap {plan === 1 ? 'a day' : `${plan} to ${max} days`} that suit{plan === 1 ? 's' : ''} everyone</p>
        {max > plan && <p className="small muted" style={{ margin: '0 0 6px' }}>Offer a spare day or two and we’ll plan the best {plan === 1 ? 'one' : plan}.</p>}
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
                    const hol = holidayOn(s);
                    return (
                      <button key={s} type="button" className="cal-day" data-state={d ? 'on' : undefined} data-slot={slot} data-today={s === today || undefined} data-holiday={hol ? 'yes' : undefined}
                        aria-pressed={!!d} disabled={s < today || (full && !d)} onClick={() => tap(s)} title={hol ?? undefined}
                        aria-label={`${long(s)}${hol ? `, ${hol}` : ''}${d ? `, picked, ${PRESETS.find((p) => p.id === slot).label.toLowerCase()}` : ''}`}>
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
          <span className="muted">Shortcuts:</span>
          <button type="button" className="chip" onClick={() => fill(5)} disabled={full}>Suggest Fridays</button>
          <button type="button" className="chip" onClick={() => fill(6)} disabled={full}>Suggest Saturdays</button>
          {dates.length > 0 && <button type="button" className="chip" onClick={() => onChange([])}>Clear all</button>}
        </div>
      </div>

      <div>
        <p className="field-label" role="status">{dates.length === 0 ? plan === 1 ? 'No day yet. Pick one.' : `No days yet. Pick at least ${plan}.`
          : dates.length < plan ? `${dates.length} day${dates.length === 1 ? '' : 's'} picked. Pick ${plan - dates.length} more: your plan has ${plan} dates.`
          : `${dates.length} day${dates.length === 1 ? '' : 's'} picked · we’ll plan ${planned} date${planned === 1 ? '' : 's'}${dates.length > plan ? ` and keep ${dates.length - plan} spare` : ''}.`}</p>
        {flagged.length > 0 && <p className="small holiday-note">{flagged.map((d) => `${fmt(d.date, { month: 'short', day: 'numeric' })} is ${holidayOn(d.date)}: ${holidayNote(holidayOn(d.date))}.`).join(' ')}</p>}
        <ul className="picked">
          {sorted.map((d) => {
            const slot = slotOf(d); const ed = editing === d.date;
            return (
              <li key={d.date} data-slot={slot}>
                <i className="slot-dot" aria-hidden="true" />
                <span className="picked-date">{fmt(d.date, ed ? { month: 'short', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' })}{holidayOn(d.date) && <span className="hol-tag" title={holidayOn(d.date)}>{holidayOn(d.date)}</span>}</span>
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
          <p className="small muted" style={{ margin: '0 0 8px' }}>Optional.</p>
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
