// What points mean: you toast Mallow. Ranks go by the share of this month's possible points,
// so a 3-date month is as winnable as a 5-date one.
export const RANKS = [
  { at: 0, name: 'Fresh out the bag', emoji: '🤍', line: 'Every legend starts somewhere.' },
  { at: 0.15, name: 'Lightly toasted', emoji: '🔥', line: 'Warming up nicely.' },
  { at: 0.35, name: 'Golden brown', emoji: '🟡', line: 'The perfect colour.' },
  { at: 0.6, name: 'Perfectly gooey', emoji: '🍫', line: 'Now we’re talking s’mores.' },
  { at: 0.85, name: 'Campfire legends', emoji: '🏕️', line: 'Mallow has never been prouder.' },
];
export function rankFor(points, max) {
  const share = max > 0 ? points / max : 0;
  let i = 0;
  RANKS.forEach((r, k) => { if (share >= r.at) i = k; });
  const next = RANKS[i + 1] ?? null;
  const toNext = next ? Math.max(1, Math.ceil(next.at * max - points)) : 0;
  const lo = RANKS[i].at, hi = next ? next.at : 1;
  return { ...RANKS[i], index: i, next, toNext, pct: Math.round(Math.min(1, (share - lo) / (hi - lo || 1)) * 100) };
}
