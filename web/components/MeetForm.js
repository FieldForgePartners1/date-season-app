'use client';
// The preferences for "Pick a spot for us". The person who starts says where to meet, how far from there
// and the budget; `guest` (the person they invite) isn't asked those again. `twoAreas` is for links made
// before that, where each person gave their own town and budget in private.
import { useEffect, useState } from 'react';
import { holidayOn, holidayNote } from '../lib/holidays';

export const LIKES = [['coffee', 'Coffee or tea'], ['sweet', 'Something sweet'], ['food', 'Casual food'], ['drinks', 'Drinks']];
export const TRAVEL = [10, 15, 20, 30, 45];
export const BUDGETS = [15, 25, 40, 60, 100];

export const dollars = (n) => `$${n}${n === 100 ? '+' : ''}`;

export const whenText = (date, time) => {
  if (!date || !time) return '';
  const d = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const [h, m] = time.split(':').map(Number);
  return `${d} at ${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const clock = (time) => { const [h, m] = time.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h >= 12 ? 'PM' : 'AM'}`; };
// "Friday, Jan 8, free 5 PM to 9 PM"
export const windowText = (date, from, until) => {
  const d = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `${d}, free ${clock(from)} to ${clock(until)}`;
};

// Same warning as the date planner: "Dec 25 is Christmas Day: many places close or change hours."
export function HolidayLine({ date }) {
  const name = date ? holidayOn(date) : null;
  if (!name) return null;
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return <p className="small holiday-note" role="status" style={{ margin: '4px 0 0' }}>{day} is {name}: {holidayNote(name)}.</p>;
}

export const blankPrefs = { name: '', area: '', travel: 20, budget: 25, likes: [], noBars: false };

export function Chips({ label, options, value, onChange, fmt = (x) => x }) {
  const id = `l-${label.replace(/\W+/g, '-')}`;
  return (
    <div className="field">
      <span className="lbl" id={id}>{label}</span>
      <div className="chips" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o} type="button" role="radio" className="chip" aria-checked={value === o} aria-pressed={value === o} onClick={() => onChange(o)}>{fmt(o)}</button>
        ))}
      </div>
    </div>
  );
}

// Look the town or ZIP up as they type, and show a check inside the box once it's found.
function useLookup(q) {
  const [state, setState] = useState(null);
  useEffect(() => {
    const t = (q ?? '').trim();
    if (t.length < 3) { setState(null); return; }
    setState('looking');
    const id = setTimeout(async () => {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(t)}`).then((x) => x.json()).catch(() => ({}));
      setState(r.place ? { label: r.place.label } : r.needsState ? 'state' : 'missing');
    }, 500);
    return () => clearTimeout(id);
  }, [q]);
  return state;
}

// A city with its state, or a ZIP. It says which place it found: a tick alone can't tell Texas from Missouri.
function AreaField({ id, label, value, onChange, hint, ...input }) {
  const found = useLookup(value ?? '');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-check" data-ok={found?.label ? '' : undefined}>
        <input id={id} value={value ?? ''} maxLength={60} onChange={(e) => onChange(e.target.value)} placeholder="City, state or ZIP" aria-describedby={`${id}-h`} {...input} />
        {found?.label && <span className="tick" aria-hidden="true">✓</span>}
      </div>
      <p id={`${id}-h`} className="small muted" style={{ margin: '4px 0 0' }} aria-live="polite">
        {found === 'looking' ? 'Looking…'
          : found === 'state' ? 'Add the state, like “Spring, TX”, or use a ZIP.'
            : found === 'missing' ? <span className="pill bad">Not found. Check the city and state, or use a ZIP.</span>
              : <>{found?.label && <strong>{found.label}. </strong>}{hint}</>}
      </p>
    </div>
  );
}

export function PrefsFields({ v, set, askName = true, solo = false, guest = false, twoAreas = false }) {
  const toggle = (k) => set({ likes: v.likes.includes(k) ? v.likes.filter((x) => x !== k) : [...v.likes, k] });
  return (
    <>
      {solo && askName && (
        <div className="field">
          <label htmlFor="m-their">Their first name <span className="muted small">(optional)</span></label>
          <input id="m-their" value={v.theirName ?? ''} maxLength={30} autoComplete="off" onChange={(e) => set({ theirName: e.target.value })} />
        </div>
      )}
      {askName && !solo && (
        <div className="field">
          <label htmlFor="m-name">Your first name <span className="muted small">(optional)</span></label>
          <input id="m-name" value={v.name} maxLength={30} autoComplete="given-name" onChange={(e) => set({ name: e.target.value })} placeholder="So they know it’s you" />
        </div>
      )}
      {!guest && (
        <>
          <AreaField id="m-area" label={twoAreas ? 'Where you’ll be coming from' : 'Where you want to meet'} value={v.area} onChange={(area) => set({ area })} hint={solo ? 'No street address needed.' : twoAreas ? 'No street address needed. They never see it.' : 'No street address needed.'} required autoComplete={twoAreas ? 'postal-code' : 'off'} />
          <Chips label={twoAreas ? 'Most I’ll travel' : 'How far from there is fine'} options={TRAVEL} value={v.travel} onChange={(travel) => set({ travel })} fmt={(n) => `${n} min`} />
          <Chips label="Comfortable spend, per person" options={BUDGETS} value={v.budget} onChange={(budget) => set({ budget })} fmt={dollars} />
          {!solo && <p className="small muted" style={{ margin: '4px 0 0' }}>{twoAreas ? 'Private too. Mallow only tells you both a place fits.' : 'They’ll see this area and budget, so they won’t be asked again.'}</p>}
        </>
      )}
      <div className="field">
        <span className="lbl" id="l-likes">In the mood for <span className="muted small">(optional)</span></span>
        <div className="chips" aria-labelledby="l-likes">
          {LIKES.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={v.likes.includes(k)} onClick={() => toggle(k)}>{l}</button>)}
          <button type="button" className="chip" aria-pressed={v.likes.length === 0} onClick={() => set({ likes: [] })}>Open to anything</button>
        </div>
      </div>
      <label className="row small" style={{ fontWeight: 500, gap: 8, marginTop: 12, flexWrap: 'nowrap' }}>
        <input type="checkbox" checked={v.noBars} onChange={(e) => set({ noBars: e.target.checked })} style={{ width: 'auto' }} />
        No bars or alcohol-focused places
      </label>
    </>
  );
}

export function usePrefs(initial) {
  const [v, setV] = useState({ ...blankPrefs, ...initial });
  return [v, (patch) => setV((x) => ({ ...x, ...patch }))];
}

export async function post(url, data) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).catch(() => null);
  if (!r) return { error: 'No connection, so nothing was sent. Your answers are still here. Try again?' };
  return r.json().catch(() => ({ error: 'Something went wrong. Try again?' }));
}
