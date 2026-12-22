// Guess-offs: each of you guesses a number on your own; closest wins the points (a tie scores for both).
// "fact" answers come from real place data Mallow already holds (never invented, and not shown on the
// planner's page). "later" ones you settle yourselves on the night by typing in the real number.
export const GUESS_POINTS = 5;

const LATER = [
  { q: 'What will the whole outing cost, to the dollar?', unit: '$' },
  { q: 'How many minutes until the first bite or sip arrives?', unit: 'min' },
  { q: 'How many photos will get taken today?', unit: 'photos' },
  { q: 'How many times will someone say “this is so good”?', unit: 'times' },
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
const COUPLE = ['planner', 'partner'];
// Guesses are revealed once every player is in, or (groups) once someone closes it with 2+ guesses.
export const doneGuessing = (rec, ids = COUPLE) => {
  const n = ids.filter((k) => rec?.guesses?.[k] != null).length;
  return n === ids.length || (!!rec?.closed && n >= 2);
};
export function winners(rec, answer, ids = COUPLE) {
  if (answer == null || !doneGuessing(rec, ids)) return null;
  const inIds = ids.filter((k) => rec.guesses[k] != null);
  const best = Math.min(...inIds.map((k) => close(rec.guesses[k], answer)));
  return inIds.filter((k) => close(rec.guesses[k], answer) === best);
}

// What the page may see: nobody's guess until everyone is in, and no fact answer until then either.
export function guessView(g, rec, ids = COUPLE) {
  const guesses = rec?.guesses ?? {};
  const done = doneGuessing(rec, ids);
  const answer = g.kind === 'fact' ? g.answer : rec?.actual ?? null;
  return {
    id: g.id, kind: g.kind, q: g.q, unit: g.unit, points: GUESS_POINTS,
    in: Object.fromEntries(ids.map((k) => [k, guesses[k] != null])),
    guesses: done ? Object.fromEntries(ids.filter((k) => guesses[k] != null).map((k) => [k, guesses[k]])) : null,
    answer: done ? answer : null,
    winners: done ? winners(rec, answer, ids) : null,
  };
}
