'use client';
// What the planner watches while Mallow builds the month: a time-based bar, a ticking list of
// playful steps, and a countdown. Real progress (status) moves the bar forward; the words are for fun.
import { useEffect, useState } from 'react';

const SCOUT = [
  ['🧭', 'Scouting hidden gems near {area}'],
  ['🕰️', 'Checking opening hours'],
  ['🚗', 'Timing the drive between stops'],
  ['⭐', 'Reading reviews so you don’t have to'],
  ['🎟️', 'Peeking at what’s on'],
  ['🌦️', 'Checking the forecast'],
  ['📸', 'Finding secret photo spots'],
  ['📅', 'Picking your best days'],
];
const WRITE = [
  ['✍️', 'Writing your first clue'],
  ['🤫', 'Hiding your inside jokes'],
  ['🧩', 'Making riddles just tricky enough'],
  ['✅', 'Double-checking every stop'],
  ['💌', 'Sealing the envelopes'],
];
const FINISH = [['✍️', 'Writing up each stop'], ['📋', 'Listing what to book'], ['✅', 'Double-checking every stop']]; // no clues when the planner keeps the plan
const TOTAL = 130; // seconds, typical

export default function PlanningProgress({ status, startedAt, area, kept }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const start = startedAt ? Date.parse(startedAt) : now;
  const secs = Math.max(0, (now - start) / 1000);
  const writing = status === 'drafting';
  // Bar: scouting fills toward 60%, writing from 60% toward 97%. Never reaches 100 until done.
  const ease = (x) => 1 - Math.exp(-x);
  const pct = writing ? 60 + 37 * ease(secs / (TOTAL * 0.9)) : 4 + 56 * ease(secs / (TOTAL * 0.45));
  const list = writing ? (kept ? FINISH : WRITE) : SCOUT;
  // Spread the steps over the time each phase usually takes, then wait on the last one.
  const phase = writing ? TOTAL * 0.5 : TOTAL * 0.5;
  const step = Math.min(list.length - 1, Math.floor((secs % (phase * 2)) / (phase / list.length)));
  const left = Math.max(10, Math.round(TOTAL - secs));
  const label = (t) => t.replace('{area}', area || 'you');
  return (
    <div className="card planning" aria-live="polite">
      <div className="planning-top">
        <strong>{writing ? (kept ? 'Writing your plan' : 'Writing your clues') : 'Curating your month'}</strong>
        <span className="muted small">{left > 60 ? 'About 2 min' : left > 30 ? 'About a minute' : 'Almost there'}</span>
      </div>
      <div className="progress big"><span style={{ width: `${pct}%` }} /></div>
      <ul className="planning-steps">
        {list.map(([icon, text], i) => (
          <li key={text} data-state={i < step ? 'done' : i === step ? 'now' : 'next'}>
            <span className="ps-icon" aria-hidden="true">{i < step ? '✓' : icon}</span>{label(text)}{i === step && <span className="dots" aria-hidden="true" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
