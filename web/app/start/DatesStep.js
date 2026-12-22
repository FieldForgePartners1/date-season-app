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
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WINDOW_DAYS = 35; // a season is about a month

// Local calendar dates (toISOString would shift the day for anyone west of UTC in the evening).
export const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return localIso(d); };
const daysBetween = (a, b) => Math.round((fromIso(b) - fromIso(a)) / 864e5);
const fmt = (s, o) => fromIso(s).toLocaleDateString('en-US', o);
const long = (s) => fmt(s, { weekday: 'long', month: 'long', day: 'numeric' });
const firstOfMonth = (s) => { const d = fromIso(s); return new Date(d.getFullYear(), d.getMonth(), 1); };

export function nextWeekdays(weekday, n, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + (((weekday - d.getDay() + 7) % 7) || 7));
  return Array.from({ length: n }, () => { const s = localIso(d); d.setDate(d.getDate() + 7); return s; });
}

// Busy mode: choose `count` dates on the preferred weekdays, avoiding busy days, spread across the window.
export function autoPick({ count, weekdays, busy, from }) {
  const start = addDays(from, 1);
  const cands = [];
  for (let i = 0; i < WINDOW_DAYS; i++) {
    const s = addDays(start, i);
    if (weekdays.includes(fromIso(s).getDay()) && !busy.includes(s)) cands.push(s);
  }
  for (let gap = Math.max(2, Math.floor(WINDOW_DAYS / count) - 2); gap >= 0; gap--) {
    const out = [];
    for (const s of cands) if (!out.length || daysBetween(out.at(-1), s) >= gap) { out.push(s); if (out.length === count) return out; }
    if (gap === 0) return out;
  }
  return [];
}

export default function DatesStep({ dates, onChange, dayTrip, max = 6 }) {
  const today = localIso(new Date());
  const [mode, setMode] = useState('free');
  const [month, setMonth] = useState(() => firstOfMonth(today));
  const [usual, setUsual] = useState(() => { const p = dates[0] ? presetOf(dates[0]) : 'evening'; return p === 'custom' ? 'evening' : p; });
  const [custom, setCustom] = useState({});
  const [busy, setBusy] = useState([]);
  const [count, setCount] = useState(Math.max(3, Math.min(max, dates.length || 3)));
  const [weekdays, setWeekdays] = useState([5, 6]);
  const usualP = PRESETS.find((p) => p.id === usual);
  const picked = new Set(dates.map((d) => d.date));
  const sorted = [...dates].sort((a, b) => a.date.localeCompare(b.date));
  const full = dates.length >= max;
  const mk = (date, old) => old ?? { date, start: usualP.start, end: usualP.end, farOk: false };

  // Busy mode recomputes the picks whenever its inputs change; times and day-trip ticks carry over by date.
  const repick = (next = {}) => {
    const o = { count, weekdays, busy, ...next };
    const keep = new Map(dates.map((d) => [d.date, d]));
    onChange(autoPick({ ...o, from: today }).map((s) => mk(s, keep.get(s))));
  };
  const toggleFree = (s) => {
    if (picked.has(s)) onChange(dates.filter((d) => d.date !== s));
    else if (!full) onChange([...dates, mk(s)]);
  };
  const toggleBusy = (s) => { const b = busy.includes(s) ? busy.filter((x) => x !== s) : [...busy, s]; setBusy(b); repick({ busy: b }); };
  const patch = (s, p) => onChange(dates.map((d) => (d.date === s ? { ...d, ...p } : d)));
  const setUsualAll = (id) => {
    const p = PRESETS.find((x) => x.id === id);
    onChange(dates.map((d) => (presetOf(d) === usual ? { ...d, start: p.start, end: p.end } : d)));
    setUsual(id);
  };
  const fill = (wd) => {
    const add = nextWeekdays(wd, 3).filter((s) => !picked.has(s));
    if (!add.length) return;
    onChange([...dates, ...add.map((s) => mk(s))].slice(0, max));
  };
  const switchMode = (m) => {
    setMode(m);
    if (m === 'busy') repick();
  };

  const canBack = month > firstOfMonth(today);
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const lastDay = addDays(today, WINDOW_DAYS);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="seg two" role="tablist" aria-label="How to choose">
        <button type="button" role="tab" aria-selected={mode === 'free'} onClick={() => switchMode('free')}>Pick free days</button>
        <button type="button" role="tab" aria-selected={mode === 'busy'} onClick={() => switchMode('busy')}>Mark busy days</button>
      </div>

      {mode === 'busy' && (
        <div className="stack" style={{ gap: 14 }}>
          <div>
            <p className="field-label">How many dates?</p>
            <div className="seg" role="radiogroup" aria-label="How many dates">
              {[2, 3, 4, 5, 6].filter((n) => n <= max).map((n) => (
                <button key={n} type="button" role="radio" aria-checked={count === n} onClick={() => { setCount(n); repick({ count: n }); }}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="field-label">Days that usually work</p>
            <div className="chips">
              {DOW.map((d, i) => (
                <button key={d} type="button" className="chip" aria-pressed={weekdays.includes(i)}
                  onClick={() => { const w = weekdays.includes(i) ? weekdays.filter((x) => x !== i) : [...weekdays, i]; if (!w.length) return; setWeekdays(w); repick({ weekdays: w }); }}>{d}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div>
        <p className="field-label">Usually free</p>
        <div className="seg four" role="radiogroup" aria-label="Usual time">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={usual === p.id} onClick={() => setUsualAll(p.id)}>{p.label}<span>{p.hint}</span></button>
          ))}
        </div>
      </div>

      <div className={`cal ${mode}`}>
        <p className="small muted" style={{ margin: '0 0 10px' }}>
          {mode === 'free' ? 'Tap the days you are both free.' : 'Tap the days you can’t do. We plan around them.'}
        </p>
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
                    const past = s <= (mode === 'busy' ? today : addDays(today, -1));
                    const out = mode === 'busy' && s > lastDay;
                    const isBusy = busy.includes(s);
                    const state = isBusy ? 'busy' : picked.has(s) ? 'on' : undefined;
                    return (
                      <button key={s} type="button" className="cal-day" data-state={state} data-today={s === today || undefined}
                        aria-pressed={mode === 'busy' ? isBusy : picked.has(s)}
                        disabled={past || out || (mode === 'free' && full && !picked.has(s))}
                        onClick={() => (mode === 'free' ? toggleFree(s) : toggleBusy(s))}
                        aria-label={`${long(s)}${isBusy ? ', busy' : picked.has(s) ? ', picked' : ''}`}>
                        {Number(s.slice(8))}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {mode === 'free' ? (
          <div className="row small" style={{ gap: 8, marginTop: 12 }}>
            <span className="muted">Quick:</span>
            <button type="button" className="chip" onClick={() => fill(5)} disabled={full}>3 Fridays</button>
            <button type="button" className="chip" onClick={() => fill(6)} disabled={full}>3 Saturdays</button>
          </div>
        ) : (
          <div className="cal-key small muted"><span className="k on" /> we'll plan this <span className="k busy" /> you can't</div>
        )}
      </div>

      <div>
        <p className="field-label">
          {dates.length
            ? `${mode === 'busy' ? 'We’ll plan for' : 'Your dates'}: ${dates.length}${full && mode === 'free' ? ' (the most for one season)' : ''}`
            : mode === 'busy' ? 'No days left that work. Free up a day or pick more weekdays.' : 'No dates yet.'}
        </p>
        {mode === 'busy' && dates.length > 0 && dates.length < count && <p className="small muted" style={{ marginTop: -4 }}>Only {dates.length} of {count} fit around your busy days in the next 5 weeks.</p>}
        <ul className="picked">
          {sorted.map((d) => {
            const pid = presetOf(d); const open = custom[d.date] || pid === 'custom';
            return (
              <li key={d.date}>
                <div className="picked-row">
                  <span className="picked-date">{fmt(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                  <select aria-label={`Time for ${long(d.date)}`} value={open ? 'custom' : pid}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === 'custom') { setCustom({ ...custom, [d.date]: true }); return; }
                      const p = PRESETS.find((x) => x.id === v); setCustom({ ...custom, [d.date]: false }); patch(d.date, { start: p.start, end: p.end });
                    }}>
                    {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.hint}</option>)}
                    <option value="custom">Other time…</option>
                  </select>
                  <button type="button" className="x"
                    onClick={() => (mode === 'free' ? toggleFree(d.date) : toggleBusy(d.date))}
                    aria-label={mode === 'free' ? `Remove ${long(d.date)}` : `We can't do ${long(d.date)}`}>×</button>
                </div>
                {open && (
                  <div className="picked-custom">
                    <label>From <input type="time" value={d.start} step={900} onChange={(e) => patch(d.date, { start: e.target.value })} /></label>
                    <label>Until <input type="time" value={d.end} step={900} onChange={(e) => patch(d.date, { end: e.target.value })} /></label>
                  </div>
                )}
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
