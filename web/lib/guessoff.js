// Guess-offs: each of you guesses a number on your own; closest wins the points (a tie scores for both).
// "fact" answers come from real place data Mallow already holds (never invented, and not shown on the
// planner's page). "later" ones you settle yourselves on the night by typing in the real number.
export const GUESS_POINTS = 5;

const LATER = [
  { q: 'What will the whole outing cost, to the dollar?', unit: '$' },
  { q: 'How many minutes until the first bite or sip arrives?', unit: 'min' },
  { q: 'How many photos will you two take today?', unit: 'photos' },
  { q: 'How many times will one of you say “this is so good”?', unit: 'times' },
  { q: 'How many steps will you walk today? (Check a phone tonight.)', unit: 'steps' },
  { q: 'How many minutes will you stay at the last stop?', unit: 'min' },
];

// The two guess-offs for one date. `stops` are the date's result stops; `candidates` the shortlist's places.
export function guessOffsFor(date, index, stops = [], candidates = []) {
  const out = [];
  const byKey = new Map(candidates.map((c) => [c.key, c]));
  const place = stops.map((s) => byKey.get(s.venueId)).find((c) => c && c.votes >= 20 && c.name);
  if (place) out.push({ id: 'fact', kind: 'fact', q: `How many Google reviews does ${place.name} have?`, unit: 'reviews', answer: place.votes });
  const l = LATER[index % LATER.length];
  out.push({ id: 'later', kind: 'later', q: l.q, unit: l.unit, answer: null });
  return out;
}

const close = (g, a) => Math.abs(g - a);
export function winners(rec, answer) {
  const g = rec?.guesses ?? {};
  if (answer == null || g.planner == null || g.partner == null) return null;
  const a = close(g.planner, answer), b = close(g.partner, answer);
  return a === b ? ['planner', 'partner'] : a < b ? ['planner'] : ['partner'];
}

// What the couple page may see: nobody's guess until both are in, and no fact answer until then either.
export function guessView(g, rec) {
  const guesses = rec?.guesses ?? {};
  const both = guesses.planner != null && guesses.partner != null;
  const answer = g.kind === 'fact' ? g.answer : rec?.actual ?? null;
  return {
    id: g.id, kind: g.kind, q: g.q, unit: g.unit, points: GUESS_POINTS,
    in: { planner: guesses.planner != null, partner: guesses.partner != null },
    guesses: both ? guesses : null,
    answer: both ? answer : null,
    winners: both ? winners(rec, answer) : null,
  };
}
