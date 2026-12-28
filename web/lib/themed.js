// What a plan's theme adds to each date, besides its look and the clue writer's voice:
//   - a game that runs through the whole date (a challenge with `game` set)
//   - a guess-off of its own, at the last stop
//   - a fact that arrives with the first clue
// and, on one date per plan, the theme's own coded message. All of it is saved on the date (`d.themed`), so it
// stays put when dates are moved or the page is reloaded. Only plans made since this existed have it
// (season.themed); earlier ones stay as they were sent.
import { createHash } from 'node:crypto';
import { THEMES } from '@date-season/engine/themes';
import { GAMES, GAME_POINTS, SPARE, DROP_NAMES } from './themeData.js';
import { namesPlace } from './localFacts.js';

const letters = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '');
const seedOf = (s) => parseInt(createHash('sha1').update(String(s)).digest('hex').slice(0, 8), 16);
const turn = (list, seed) => list.map((_, i) => list[(i + seed) % list.length]);
const datePlaces = (season, date) => (season.shortlist?.dates?.find((x) => x.date === date)?.slots ?? []).flatMap((s) => (s.candidates ?? []).map((c) => c.name)).filter(Boolean);

// A fact is read before the date is solved, so it may hold neither the answer nor a place they might be going.
const safe = (season, d, text) => !(letters(d.keyword) && letters(text).includes(letters(d.keyword))) && !namesPlace(text, datePlaces(season, d.date));
// A theme leans toward places that suit it, so a fact about ice skates on the way to a rink would be a clue.
// Checked when a fact is picked, against the kinds of place the date could hold.
const PLAIN_KINDS = /^(shop|store|center|centre|restaurant|american|place|service|public|house|performing)$/;
const kindsOf = (season, date) => [...new Set((season.shortlist?.dates?.find((x) => x.date === date)?.slots ?? []).flatMap((s) => (s.candidates ?? []).flatMap((c) => String(c.category ?? '').toLowerCase().match(/[a-z]{5,}/g) ?? [])))].filter((w) => !PLAIN_KINDS.test(w)).map((w) => w.replace(/(ing|er|re|s)$/, ''));
export const namesKind = (season, date, text) => kindsOf(season, date).some((w) => new RegExp(`\\b${w}`, 'i').test(text));
export function dropFor(season, d) {
  const x = d.themed?.drop;
  return x && safe(season, d, x.text) ? { title: DROP_NAMES[season.profile.theme], text: x.text, source: { title: x.source, url: x.url } } : null;
}
export function themeAsk(season, d) {
  const x = d.themed?.ask;
  return x && !namesPlace(x.q, datePlaces(season, d.date)) ? x : null;
}

// Everything themed these people have met in a plan, so the next one in the same theme brings other things.
export const themedSeen = (season) => [...(season?.themedHad ?? []), ...(season?.draft?.dates ?? []).flatMap((d) => [d.themed?.ask?.q, d.themed?.drop?.text, ...(d.challenges ?? []).map((c) => c.game)])].filter(Boolean).slice(-120);

// Gives every date that hasn't got them its game, question and fact. Safe to run again after any edit.
export function addTheme(season) {
  const { theme } = season.profile;
  if (!season.themed || !GAMES[theme] || !season.draft?.dates) return season;
  const dates = [...season.draft.dates].sort((a, b) => a.date.localeCompare(b.date));
  const seen = new Set(themedSeen(season));
  const seed = seedOf(season.id);
  // Something new if there is any. Failing that, a repeat from an earlier plan, but not one already in this plan.
  const next = (list, key, ok = () => true) => {
    const here = new Set(themedSeen({ draft: season.draft }));
    const open = list.filter((x) => !here.has(key(x)) && ok(x));
    return open.find((x) => !seen.has(key(x))) ?? open[0] ?? null;
  };
  const own = season.themeFacts ?? {};
  // The theme's own code goes on the first date that passed its checks, so the plan opens with it.
  const bare = dates.filter((d) => !d.themed);
  const coded = dates.some((d) => d.themed?.code) ? null : bare.find((d) => season.results?.find((r) => r.date === d.date)?.ok) ?? bare[0];
  for (const d of dates) {
    if (d.themed) continue;
    const ask = next([...(own.asks ?? []), ...turn(SPARE[theme].asks, seed)], (x) => x.q, (x) => !namesPlace(x.q, datePlaces(season, d.date)));
    const drop = next([...(own.drops ?? []), ...turn(SPARE[theme].drops, seed)], (x) => x.text, (x) => safe(season, d, x.text) && !namesKind(season, d.date, `${x.text} ${x.source ?? ''}`));
    const game = next(turn(GAMES[theme], seed), ([name]) => name);
    d.themed = {
      ...(ask ? { ask: { id: `theme-${createHash('sha1').update(ask.q).digest('hex').slice(0, 10)}`, ...ask } } : {}),
      ...(drop ? { drop } : {}),
      ...(d === coded ? { code: true } : {}),
    };
    if (game) d.challenges = [...(d.challenges ?? []), { text: game[1], points: GAME_POINTS, capture: null, stop: 1, game: game[0] }];
  }
  return season;
}

// For "Try another theme": the ones these people haven't had, or, once they've had them all, the others.
export function themesToTry(season) {
  const now = season.profile.theme;
  const had = new Set([...(season.learned?.themes ?? []), now]);
  const ids = Object.keys(THEMES);
  const fresh = ids.filter((id) => !had.has(id));
  return (fresh.length ? fresh : ids.filter((id) => id !== now)).map((id) => ({ id, name: THEMES[id].name, pitch: THEMES[id].pitch }));
}
