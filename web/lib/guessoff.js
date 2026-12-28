// Guess-offs: each of you guesses a number on your own; closest wins the points (a tie scores for both).
// Two per date, and the app always knows the answer. The first is about their area and the second about that
// day in history, written for the plan and checked against a source (lib/localFacts.js). Where there isn't
// one, the first asks the distance from their town to somewhere famous and the second is general knowledge.
import { haversineKm } from '@date-season/engine/geo';
import { BANK } from './guessBank.js';
import { LANDMARKS } from './landmarks.js';

export const GUESS_POINTS = 5;
export const GUESS_SLOTS = ['g1', 'g2'];
const byId = new Map(BANK.map((b) => [b.id, b]));

// Each calendar day has its own pair of questions, and the pairs run in a loop (120 questions is 60 days).
// So nobody meets a question twice within that, in one plan or across several. Keep the number of pairs off
// a multiple of 7: then someone who always goes out on Saturdays sees every pair before one comes back.
const DAYS = Math.floor(BANK.length / 2);
export const dayNumber = (isoDate) => Math.floor(Date.parse(`${isoDate}T12:00:00Z`) / 864e5);
// Steps of 7 keep dates close together from landing on the same topic: the bank is grouped by topic.
const pairFor = (isoDate) => { const i = (dayNumber(isoDate) * 7) % DAYS; return [BANK[i], BANK[DAYS + ((i + 17) % DAYS)]]; };

// The guess-offs for one date. `recs` are the saved ones, keyed "date:slot". Once someone has guessed, the
// record holds the question's id, so the question under a guess can never change.
// `own` are the plan's own questions; `home` is their town: { label, lat, lng }.
export function guessOffsFor(date, recs = {}, { own = [], home = null, before = {} } = {}) {
  const [a, b] = pairFor(date);
  const mine = (kind) => own.find((f) => f.date === date && f.kind === kind);
  const fresh = [mine('area') ?? distance(home, date) ?? a, mine('day') ?? b];
  const find = (id) => own.find((f) => f.id === id) ?? (id?.startsWith('miles-') ? distance(home, date, id) : byId.get(id));
  return GUESS_SLOTS.map((slot, i) => {
    const old = oldGuess(date, i, recs, before);
    if (old) return old;
    const x = find(recs?.[`${date}:${slot}`]?.q) ?? fresh[i];
    return { id: slot, qid: x.id, kind: 'fact', q: x.q, unit: x.unit, answer: x.answer, ...(x.url ? { source: { title: x.source, url: x.url } } : {}) };
  });
}

// "How many miles from The Woodlands to the Eiffel Tower?" Worked out from the map, so it's right for any town.
function distance(home, date, id = null) {
  if (home?.lat == null || home?.lng == null || !home.label) return null;
  const n = LANDMARKS.length, from = (dayNumber(date) * 7) % n;
  const miles = (l) => Math.round(haversineKm(home, l) / 1.609344);
  const l = id ? LANDMARKS.find((x) => `miles-${x.id}` === id) : Array.from({ length: n }, (_, i) => LANDMARKS[(from + i) % n]).find((x) => miles(x) >= 100);
  return l ? { id: `miles-${l.id}`, q: `How many miles is it from ${home.label.split(',')[0]} to ${l.name}, in a straight line?`, unit: 'miles', answer: miles(l) } : null;
}

// At first, one question counted a place's reviews and the other was settled by hand on the day. Those that
// already have a winner stay as they were, so nobody loses points; the rest get new questions.
const OLD_LATER = [
  ['What will the whole outing cost, to the dollar?', '$'],
  ['How many minutes until the first bite or sip arrives?', 'min'],
  ['How many photos will get taken today?', 'photos'],
  ['How many times will someone say “this is so good”?', 'times'],
  ['How many steps will you walk today? (Check a phone tonight.)', 'steps'],
  ['How many minutes will you stay at the last stop?', 'min'],
];
function oldGuess(date, i, recs, { index = 0, stops = [], candidates = [], ids } = {}) {
  const rec = recs?.[`${date}:${i ? 'later' : 'fact'}`];
  if (!rec || !doneGuessing(rec, ids)) return null;
  if (i) return rec.actual == null ? null : { id: 'later', kind: 'later', q: OLD_LATER[index % OLD_LATER.length][0], unit: OLD_LATER[index % OLD_LATER.length][1], answer: null };
  const byKey = new Map(candidates.map((c) => [c.key, c]));
  const place = stops.map((s) => byKey.get(s.venueId)).find((c) => c && c.votes >= 20 && c.name);
  return place ? { id: 'fact', kind: 'fact', q: `How many Google reviews does ${place.name} have?`, unit: 'reviews', answer: place.votes } : null;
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
    id: g.id, kind: g.kind, ...(g.theme ? { theme: g.theme } : {}), q: g.q, unit: g.unit, points: GUESS_POINTS,
    in: Object.fromEntries(ids.map((k) => [k, guesses[k] != null])),
    guesses: done ? Object.fromEntries(ids.filter((k) => guesses[k] != null).map((k) => [k, guesses[k]])) : null,
    answer: done ? answer : null,
    ...(done && g.source ? { source: g.source } : {}),
    winners: done ? winners(rec, answer, ids) : null,
  };
}
