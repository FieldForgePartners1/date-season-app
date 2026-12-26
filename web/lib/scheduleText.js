// Words for the clue schedule (lib/schedule.js). No imports, so pages and the server share it.
export const RULES = {
  sequence: 'Coded message at 7am two days before, riddle at 7am on the day, easy clue 3 hours before the start. The answer box opens with the easy clue. If it starts before noon: riddle at 7am the day before, easy clue at 7pm.',
  single: 'One riddle at 7am on the day. If it starts before noon: at 7pm the evening before.',
};
export const STAGE_NAMES = { cipher: 'Coded message', cryptic: 'Riddle', easy: 'Easy clue', place: 'Where you’re going' };

// The one clock format everywhere: 6pm, 6:30pm.
export const t12 = (hhmm) => { if (!hhmm) return ''; const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };

// "Wed, Dec 23 · 7am" in the date's own time zone (so 7am means 7am where the date happens).
export function when(iso, tz) {
  const o = tz ? { timeZone: tz } : {};
  const t = new Date(iso);
  const day = t.toLocaleDateString('en-US', { ...o, weekday: 'short', month: 'short', day: 'numeric' });
  const time = t.toLocaleTimeString('en-US', { ...o, hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(' ', '').toLowerCase();
  return `${day} · ${time}`;
}

// The release list for one date: [{ key, label, at, from }]. The place opens by itself at `at`,
// or as soon as the clue is solved, once it's past `from`.
export function releases(d) {
  const out = d.sequence && d.times
    ? ['cipher', 'cryptic', 'easy'].map((k) => ({ key: k, label: STAGE_NAMES[k], at: d.times[k] }))
    : [{ key: 'cryptic', label: 'Clue', at: d.opensAt }];
  // Solving opens the place, and with three clues nobody can answer before the last one.
  const solvable = d.sequence && d.times?.easy > d.placeAt ? d.times.easy : d.placeAt;
  if (d.placeAt) out.push({ key: 'place', label: STAGE_NAMES.place, at: d.autoAt ?? d.placeAt, from: d.autoAt && d.autoAt > solvable ? solvable : null });
  return out;
}

// The next thing that arrives across all dates, for Mallow's speech bubble.
export function nextRelease(dates, now = new Date()) {
  let best = null;
  for (const d of dates) for (const r of releases(d)) {
    if (r.key === 'place' || d.solved && r.key !== 'place') continue;
    if (new Date(r.at) > now && (!best || new Date(r.at) < new Date(best.at))) best = { ...r, date: d.date };
  }
  return best;
}
