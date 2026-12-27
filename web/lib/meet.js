// "Pick a spot for us": two people who already plan to meet each share a few preferences on a
// private link, then Mallow picks one public place that fits both. Person "a" started the link,
// "b" was invited. Person a says where to meet, how far from there is fine, and the budget. b sees those
// and is never asked again (`oneArea`): b only adds a time and what they're in the mood for.
// Links made before that (no `oneArea`) have two home areas and two budgets, which were promised to stay
// private: b is still asked, and views only ever carry the viewer's own inputs.
// Solo ("keep it to myself"): person "a" gets the pick straight away and suggests it as their own idea.
// There is no second link; person "b" is a stand-in with a's preferences (and b's town, on older links).
import { randomBytes, randomUUID } from 'node:crypto';
import { geocode, needsState } from '@date-season/engine';
import { searchListings, searchMaps } from '@date-season/engine/dfs';
import { travelMinutes, radiusKm, haversineKm } from '@date-season/engine/geo';
import { openOverlap, hoursSummary, fmt as fmtMin, parseHHMM } from '@date-season/engine/hours';
import { forbiddenReason, MIN_RATING } from '@date-season/engine/rules';
import { dateScore, dateSearches, fitScore, isQuick, kindOf, looksUpscale, moodWords, neverADate, sayName, starScore } from './venueFit.js';
import { localAt, shiftDays } from './schedule.js';
import { notifyDeveloper } from './mail.js';
import { meetStore } from './meetStore.js';
import { store } from './store.js';
import { nextDateHref } from './draft.js';

export const KINDS = {
  coffee: { label: 'Coffee or tea', ids: ['coffee_shop', 'tea_house', 'cafe'], spend: [5, 12], noun: 'coffee spot' },
  sweet: { label: 'Something sweet', ids: ['dessert_shop', 'bakery', 'ice_cream_shop', 'creperie'], spend: [5, 12], noun: 'dessert spot' },
  food: { label: 'Casual food', ids: ['mexican_restaurant', 'italian_restaurant', 'mediterranean_restaurant', 'thai_restaurant', 'american_restaurant', 'pizza_restaurant'], spend: [12, 25], noun: 'casual restaurant' },
  drinks: { label: 'Drinks', ids: ['wine_bar', 'cocktail_bar'], spend: [15, 30], noun: 'bar', drinks: true },
};
const slug = (c) => String(c ?? '').toLowerCase().replace(/ /g, '_');
const toVenue = (v, kind) => ({ id: v.id, kind, name: v.name, category: /espresso bar/i.test(v.category ?? '') ? 'Coffee shop' : v.category, categoryIds: [/espresso.bar/i.test(v.category ?? '') ? 'coffee_shop' : slug(v.category)], address: v.address, lat: v.lat, lng: v.lng, rating: v.rating, votes: v.votes, priceLevel: v.priceLevel, timetable: v.timetable, lastUpdated: v.lastUpdated, mapsUrl: v.mapsUrl, topics: v.topics, tags: v.tags, description: v.description, rank: v.rank, hits: 1 });
const OPEN_TO_ANYTHING = ['coffee', 'sweet', 'food'];
// Google's price level, per person. Coffee and dessert at "inexpensive" or unlisted use their own range.
const PRICE = { inexpensive: [8, 15], moderate: [15, 25], expensive: [30, 50], very_expensive: [50, 100] };
export const TRAVEL = [10, 15, 20, 30, 45];
// The cheapest spend estimate tops out at $12, so anything under $15 could never match a place.
export const BUDGETS = [15, 25, 40, 60, 100];
export const MEET_MINUTES = 60; // the $10 first try: one spot, about an hour
// The $19 "make it longer" add-on: up to two more stops after the first, each a short hop away.
export const STOP_MINUTES = 60, HOP_MINUTES = 10, MAX_EXTRA = 2, HOP_KM = 2.5;
export const PRICES = { meet: 10, longer: 19 }; // after the pilot; nothing is charged during it
// "Going well?" usually gets asked during the meet, so the add-on stays open until an hour after
// the first spot's planned end.
export const LONGER_GRACE_MINUTES = 60;
export function canLonger(m, now = new Date()) {
  const st = stage(m, now);
  if (st === 'confirmed') return true;
  if (st !== 'after' || m.extend?.agreed) return false;
  return now.getTime() < localAt(m.time.date, m.time.time, m.tz).getTime() + (MEET_MINUTES + LONGER_GRACE_MINUTES) * 6e4;
}
export const endMinutes = (m) => (m.extend?.agreed && m.extend.stops.length ? m.extend.stops.at(-1).start + STOP_MINUTES - parseHHMM(m.time.time) : MEET_MINUTES);
export const MAX_PICKS = 6;
const DAILY_SEARCHES = 160; // a free, no-account link: cap the paid rounds of venue searches per day (5 to 15 cents each)

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const other = (r) => (r === 'a' ? 'b' : 'a');
const token = () => randomBytes(12).toString('base64url');
const round5 = (m) => Math.max(5, Math.round(m / 5) * 5);

// ---------- input ----------

// Area is a town or a ZIP, never a street address: the pick card shows each person their own
// travel time, and a coarse area keeps that from pinpointing anyone's home.
async function readPrefs(input, { geocodeImpl = geocode } = {}) {
  const area = clip(input.area, 60);
  if (!area || /\d+\s+\w+\s+(st|street|ave|avenue|rd|road|dr|drive|ln|lane|blvd|ct|way)\b/i.test(area)) {
    return { error: area ? 'Just a city and state, or a ZIP code. No street address needed.' : 'Add a city and state, or a ZIP code.' };
  }
  if (needsState(area)) return { error: `Which state is “${area}” in? Add it, like “Spring, TX”, or use a ZIP code.` };
  const place = await geocodeImpl(area).catch(() => null);
  if (!place) return { error: `We couldn’t find “${area}”. Check the city and state, or use a ZIP code.` };
  const travel = Number(input.travel);
  const budget = Number(input.budget);
  if (!TRAVEL.includes(travel)) return { error: 'Pick how far you’re happy to travel.' };
  if (!BUDGETS.includes(budget)) return { error: 'Pick what you’re comfortable spending.' };
  return {
    prefs: {
      area: { label: place.label, lat: place.lat, lng: place.lng, typed: area },
      tz: place.timezone, areaType: place.areaType,
      travel, budget, ...readTaste(input),
    },
  };
}

// The part that is each person's own on every link.
const readTaste = (input) => ({
  name: clip(input.name, 30) || null,
  likes: [...new Set((input.likes ?? []).filter((k) => KINDS[k]))],
  noBars: !!input.noBars, at: new Date().toISOString(),
});
// On a one-area link the invited person takes the place, distance and budget from the person who asked.
const joinArea = (a, taste) => ({ ...a, name: taste.name, likes: taste.likes, noBars: taste.noBars, at: taste.at, shared: true });

function readTime(t, tz, now = new Date()) {
  if (!ISO_DAY.test(t?.date ?? '') || !HHMM.test(t?.time ?? '')) return { error: 'Pick a day and a time.' };
  const at = localAt(t.date, t.time, tz);
  if (at < now) return { error: 'That time has already passed. Pick a later one.' };
  if (at - now > 90 * 864e5) return { error: 'Pick a day in the next three months.' };
  return { date: t.date, time: t.time };
}

// Person 1 offers a window ("free 5 to 9 PM"); person 2 picks a start inside it. The window must hold the full hour.
export const WINDOW_STEP = 30;
function readWindow(t, tz, now = new Date()) {
  const base = readTime(t, tz, now);
  if (base.error || !t?.until) return base;
  if (!HHMM.test(t.until)) return { error: 'Pick when you’re free until.' };
  if (parseHHMM(t.until) - parseHHMM(t.time) < MEET_MINUTES) return { error: `Give at least an hour between from and until.` };
  return { ...base, until: t.until };
}
// Start times person 2 can choose, every 30 minutes, each leaving the full hour before the window ends.
export function startsIn(time) {
  if (!time?.until) return [time.time];
  const out = [];
  for (let x = parseHHMM(time.from ?? time.time); x + MEET_MINUTES <= parseHHMM(time.until); x += WINDOW_STEP) out.push(fmtHHMM(x));
  return out;
}
const fmtHHMM = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;

// ---------- the pick ----------

export function kindsFor(a, b) {
  const want = (p) => (p.likes.length ? p.likes : OPEN_TO_ANYTHING);
  const wa = want(a), wb = want(b);
  let kinds = wa.filter((k) => wb.includes(k));
  const shared = kinds.length > 0;
  if (!shared) kinds = [...new Set([...wa, ...wb])];
  const drinksOk = !a.noBars && !b.noBars;
  return { kinds: kinds.filter((k) => drinksOk || !KINDS[k].drinks), shared, drinksOk };
}

export function estimate(kind, priceLevel) {
  if (!priceLevel || (priceLevel === 'inexpensive' && (kind === 'coffee' || kind === 'sweet'))) return KINDS[kind].spend;
  return PRICE[priceLevel] ?? KINDS[kind].spend;
}

// A place that calls itself upscale costs more than "moderate", whatever the listing says. Reviewers
// or a tag saying so only decide it when no price is listed.
const priceOf = (v) => {
  if (v.kind !== 'food' && v.kind !== 'drinks') return v.priceLevel;
  const claims = looksUpscale({ name: v.name, category: v.category, description: v.description });
  return (claims && v.priceLevel !== 'very_expensive') || (!v.priceLevel && looksUpscale(v)) ? 'expensive' : v.priceLevel;
};

// Pure: choose the best venue in a pool for both people. Returns { pick } or { none: reason }.
export function choose(pool, a, b, time, { exclude = [], after = null, now = new Date() } = {}) {
  const { kinds, shared, drinksOk } = kindsFor(a, b);
  const solo = !!b.standIn; // say "your budget", and only compare trips we know about
  if (!kinds.length) return { none: 'kinds' };
  const start = parseHHMM(time.time), end = start + MEET_MINUTES;
  const ceiling = Math.min(a.budget, b.budget);
  const minVotes = a.areaType === 'small-town' || b.areaType === 'small-town' ? 15 : 40;
  const tally = { travel: 0, budget: 0, hours: 0, quality: 0 };
  let best = null, change = null; // change: the best place that's a different kind from the last pick
  for (const v of pool) {
    if (!kinds.includes(v.kind) || exclude.includes(v.id)) continue;
    if (forbiddenReason(v, { drinks: drinksOk })) continue;
    if ((v.rating ?? 0) < MIN_RATING || v.votes < minVotes || neverADate(v)) { tally.quality++; continue; }
    if (v.lastUpdated && now - Date.parse(v.lastUpdated.replace(' +00:00', 'Z')) > 365 * 864e5) { tally.quality++; continue; }
    const ta = travelMinutes(a.area, v), tb = travelMinutes(b.area, v);
    if (ta > a.travel || tb > b.travel) { tally.travel++; continue; }
    const est = estimate(v.kind, priceOf(v));
    if (est[1] > ceiling) { tally.budget++; continue; }
    const overlap = openOverlap(v.timetable, time.date, start, end);
    if (overlap === null || overlap < MEET_MINUTES) { tally.hours++; continue; }
    // Good for a date first, then stars, then an easy and fair trip.
    const score = dateScore(v) + starScore(v) - 0.04 * Math.max(ta, tb) - 0.04 * Math.abs(ta - tb)
      + fitScore(v, time.date) - (after?.category && after.category === v.category ? 0.6 : 0);
    if (!best || score > best.score) best = { v, ta, tb, est, score };
    if (after && v.kind !== after.kind && !isQuick(v) && (!change || score > change.score)) change = { v, ta, tb, est, score };
  }
  if (!best) {
    const top = Object.entries(tally).sort((x, y) => y[1] - x[1])[0];
    return { none: top[1] ? top[0] : 'empty' };
  }
  const { v, ta, tb, est } = change ?? best;
  const mood = moodWords(v);
  const close = v.timetable?.[new Date(`${time.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }).toLowerCase()]
    ?.map((s) => (s.close.hour * 60 + s.close.minute) || 1440).find((c) => c >= end);
  // Without a listed price, a restaurant or bar's cost is our guess: say so instead of promising it fits.
  const priced = !!v.priceLevel || v.kind === 'coffee' || v.kind === 'sweet';
  const why = [
    `${v.rating.toFixed(1)}★ from ${v.votes.toLocaleString('en-US')} reviews`,
    close ? `open until ${fmtMin(close % 1440)} that ${start >= 17 * 60 ? 'night' : 'day'}` : 'open the whole time you’ll be there',
    !b.shared && (!solo || b.townKnown) && Math.abs(ta - tb) <= 6 ? 'about the same trip for both of you' : null,
    priced && (solo ? 'it fits your budget' : b.shared ? 'it fits the budget' : 'it fits both budgets'),
  ].filter(Boolean);
  if (why.length > 1) why.push(`and ${why.pop()}`);
  const checks = [];
  if (v.kind === 'food' && (start >= 17 * 60 || v.priceLevel === 'expensive')) checks.push('Dinner time can get busy. Worth calling ahead to ask about a table.');
  if (!priced) checks.push('Google doesn’t list a price here, so the spend is a typical range. Look at the menu first.');
  if (!shared) checks.push('You two picked different things, so this one is a bit of both lists.');
  checks.push('Hours come from Google Maps. A quick check before you go never hurts.');
  return {
    pick: {
      venue: { id: v.id, name: v.name, category: v.category, address: v.address, lat: v.lat, lng: v.lng, rating: v.rating, votes: v.votes, mapsUrl: v.mapsUrl, hoursThatDay: hoursSummary(v.timetable, time.date) },
      kind: v.kind, est, minutes: { a: ta, b: tb },
      why: `A well-loved ${KINDS[v.kind].noun}: ${why.join(', ')}.${mood.length ? ` Reviewers bring up ${mood.join(' and ')}.` : ''}`,
      checks,
    },
  };
}

// Pure: the stops after the first one. Each is a different kind of place from the stops before it,
// within HOP_KM of the previous stop, open for the whole STOP_MINUTES, well reviewed and inside both budgets.
export function chooseMore(pool, first, a, b, time, { now = new Date(), from = 0 } = {}) {
  const drinksOk = !a.noBars && !b.noBars;
  const ceiling = Math.min(a.budget, b.budget);
  const minVotes = a.areaType === 'small-town' || b.areaType === 'small-town' ? 15 : 30;
  const stops = [];
  let prev = { lat: first.venue.lat, lng: first.venue.lng }, used = [first.kind], ids = [first.venue.id];
  let at = Math.max(parseHHMM(time.time) + MEET_MINUTES, from); // asked late: start from now, not the planned end
  for (let i = 0; i < MAX_EXTRA; i++) {
    const start = at + HOP_MINUTES, end = start + STOP_MINUTES;
    if (end > 23 * 60 + 30) break;
    let best = null;
    for (const v of pool) {
      if (ids.includes(v.id) || used.includes(v.kind)) continue;
      if (KINDS[v.kind].drinks && !drinksOk) continue;
      if (forbiddenReason(v, { drinks: drinksOk })) continue;
      if ((v.rating ?? 0) < MIN_RATING || v.votes < minVotes || neverADate(v)) continue;
      if (v.lastUpdated && now - Date.parse(v.lastUpdated.replace(' +00:00', 'Z')) > 365 * 864e5) continue;
      const km = haversineKm(prev, v);
      if (km > HOP_KM) continue;
      const est = estimate(v.kind, priceOf(v));
      if (est[1] > ceiling) continue;
      const overlap = openOverlap(v.timetable, time.date, start, end);
      if (overlap === null || overlap < STOP_MINUTES) continue;
      const score = dateScore(v) + starScore(v) - 0.4 * km + fitScore(v, time.date);
      if (!best || score > best.score) best = { v, km, est, score };
    }
    if (!best) break;
    const { v, km, est } = best;
    stops.push({
      at: fmtMin(start), start, kind: v.kind, kindLabel: KINDS[v.kind].label, est,
      hop: km <= 1 ? 'a short walk' : `about ${Math.max(5, Math.round(km * 3))} minutes away`,
      venue: { id: v.id, name: v.name, category: v.category, address: v.address, lat: v.lat, lng: v.lng, rating: v.rating, votes: v.votes, mapsUrl: v.mapsUrl, hoursThatDay: hoursSummary(v.timetable, time.date) },
    });
    prev = v; used.push(v.kind); ids.push(v.id); at = end;
  }
  return stops;
}

// Places Google ranks for a date around a point, with what their reviewers mention. Costs about 5 cents.
async function datePool(kinds, at, { evening, ceiling }, { maps = searchMaps, search = searchListings } = {}) {
  const asks = kinds.flatMap((kind) => dateSearches(kind, { evening, ceiling }));
  const got = await Promise.allSettled(asks.map((keyword) => maps({ keyword, ...at })));
  if (got.every((g) => g.status === 'rejected')) throw got[0].reason;
  const byId = new Map();
  for (const g of got) for (const v of g.value ?? []) {
    const kind = kindOf(v.category);
    if (!v.id || v.lat == null || v.closed || !kinds.includes(kind) || (v.rating ?? 0) < MIN_RATING) continue;
    const had = byId.get(v.id);
    if (had) { had.hits += 1; had.rank = Math.min(had.rank ?? 99, v.rank ?? 99); } else byId.set(v.id, toVenue(v, kind));
  }
  const venues = [...byId.values()].sort((x, y) => (x.rank ?? 99) - (y.rank ?? 99)).slice(0, 100);
  // Maps doesn't say what reviewers mention. The listings do. Without them the ranking still stands.
  const more = venues.length ? await search({ ids: venues.map((v) => v.id), limit: 100 }).catch((e) => { console.error('review topics failed', e?.message); return []; }) : [];
  for (const x of more) {
    const v = byId.get(x.id);
    if (v) Object.assign(v, { tags: x.tags, topics: x.topics, description: x.description, priceLevel: v.priceLevel ?? x.priceLevel });
  }
  return venues;
}

// The safety net: every well-reviewed place of these kinds, for when the date spots don't fit.
async function widePool(kinds, at, have, { search = searchListings } = {}) {
  const lists = await Promise.all(kinds.map((kind) => search({ primary: KINDS[kind].ids, minRating: MIN_RATING, ...at, limit: 60 }).then((items) => [kind, items])));
  const venues = [];
  for (const [kind, items] of lists) for (const v of items) {
    if (!v.id || v.lat == null || v.closed || kindOf(v.category) !== kind || [...have, ...venues].some((x) => x.id === v.id)) continue;
    venues.push(toVenue(v, kind));
  }
  return venues;
}

// One flag per paid round of searches, so a day's spend has a ceiling.
async function spend(m, what) {
  const day = new Date().toISOString().slice(0, 10);
  const used = await store.flagged(`meet-search-${day}`).catch(() => []);
  if (used.length >= DAILY_SEARCHES) return false;
  await store.flag(`meet-search-${day}`, `${m.id}-${what}`).catch(() => {});
  return true;
}

// The add-on looks at every kind of place around the first spot, once per first spot.
async function morePoolFor(m, deps) {
  const v = m.pick.venue, { a, b } = m.people;
  if (m.morePool?.key === v.id) return { pool: m.morePool.venues };
  if (!(await spend(m, `more-${v.id}`))) return { busy: true };
  const near = await datePool(Object.keys(KINDS), { lat: v.lat, lng: v.lng, radiusKm: 3 }, { evening: parseHHMM(m.time.time) >= 16 * 60, ceiling: Math.min(a.budget, b.budget) }, deps);
  const venues = [...near, ...(m.pool?.venues ?? []).filter((x) => !near.some((y) => y.id === x.id))];
  m.morePool = { key: v.id, venues };
  return { pool: venues };
}

// Search once per area pair and keep the pool on the link, so "Pick another spot" costs nothing.
async function poolFor(m, deps, { wide = false } = {}) {
  const { a, b } = m.people;
  const { kinds } = kindsFor(a, b);
  const d = haversineKm(a.area, b.area);
  const ra = radiusKm(a.travel), rb = radiusKm(b.travel);
  if (d > ra + rb) return { none: 'apart' };
  const at = { lat: (a.area.lat + b.area.lat) / 2, lng: (a.area.lng + b.area.lng) / 2, radiusKm: Math.min(40, Math.ceil(d / 2 + Math.min(ra, rb))) };
  const evening = parseHHMM(m.time.time) >= 17 * 60, ceiling = Math.min(a.budget, b.budget);
  const key = ['v3', at.lat.toFixed(3), at.lng.toFixed(3), at.radiusKm, kinds.join('+'), evening, ceiling].join();
  if (m.pool?.key === key && (!wide || m.pool.wide)) return { pool: m.pool.venues };
  if (!(await spend(m, key + wide))) return { busy: true };
  if (wide) {
    m.pool.venues.push(...await widePool(kinds, at, m.pool.venues, deps));
    m.pool.wide = true;
  } else m.pool = { key, venues: await datePool(kinds, at, { evening, ceiling }, deps), at: new Date().toISOString() };
  return { pool: m.pool.venues };
}

async function runPick(m, deps, { after = null } = {}) {
  m.pick = null; m.prev = null; m.none = null; m.accept = { a: false, b: false }; m.extend = null;
  const res = await poolFor(m, deps);
  if (res.busy) { m.none = 'busy'; return; }
  if (res.none) { m.none = res.none; return; }
  let got = choose(res.pool, m.people.a, m.people.b, m.time, { exclude: m.seen, after });
  if (got.none && !m.pool.wide) {
    const more = await poolFor(m, deps, { wide: true }).catch((e) => { console.error('wide search failed', e?.message); return {}; });
    if (more.pool) got = choose(more.pool, m.people.a, m.people.b, m.time, { exclude: m.seen, after });
  }
  if (got.none) { m.none = got.none === 'empty' && m.pool.venues.some((v) => m.seen.includes(v.id)) ? 'seen' : got.none; return; }
  m.round += 1;
  m.pick = { ...got.pick, round: m.round, at: new Date().toISOString() };
  m.seen.push(got.pick.venue.id);
  await track(m, 'shown');
}

const ready = (m) => m.people.b && m.time.agreed;

// ---------- tracking ----------
// Each funnel step is a flag per link, so the team page can count links that reached it.
export const STEPS = ['created', 'prefs', 'shown', 'replaced', 'both', 'longer-asked', 'longer', 'remind', 'reminded', 'met', 'survey', 'next',
  'solo-created', 'solo-replaced', 'solo-both', 'solo-met'];
async function track(m, step) {
  m.events[step] ??= new Date().toISOString();
  if (m.solo && step !== 'survey') step = `solo-${step}`; // counted apart, so solo picks don't skew the pairs' numbers
  await store.flag(`meet-${step}`, m.id).catch(() => {});
}
export async function funnel() {
  const out = {};
  for (const s of STEPS) out[s] = (await store.flagged(`meet-${s}`).catch(() => [])).length;
  // Survey answers: read only the links that have one.
  out.ratings = []; out.comments = [];
  for (const id of await store.flagged('meet-survey').catch(() => [])) {
    const m = await meetStore.get(id).catch(() => null);
    for (const r of ['a', 'b']) {
      const sv = m?.survey?.[r];
      if (!sv) continue;
      out.ratings.push(sv.rating);
      if (sv.text) out.comments.push({ rating: sv.rating, text: sv.text, met: m.met?.[r], at: sv.at });
    }
  }
  out.comments.sort((x, y) => y.at.localeCompare(x.at));
  return out;
}

// ---------- create, read, act ----------

// The other person in a solo pick: same tastes and limits as the planner, from their own town if it's known.
async function standIn(a, input, { geocodeImpl = geocode } = {}) {
  const town = clip(input.theirArea, 60);
  let area = a.area, townKnown = false;
  if (town) {
    if (needsState(town)) return { error: `Which state is “${town}” in? Add it, like “Spring, TX”, use a ZIP code, or leave it empty.` };
    const place = await geocodeImpl(town).catch(() => null);
    if (!place) return { error: `We couldn’t find “${town}”. Check the city and state, use a ZIP code, or leave it empty.` };
    area = { label: place.label, lat: place.lat, lng: place.lng, typed: town }; townKnown = true;
  }
  return { b: { ...a, name: clip(input.theirName, 30) || null, area, standIn: true, townKnown } };
}

export async function createMeet(input, deps = {}) {
  const got = await readPrefs(input, deps);
  if (got.error) return { error: got.error };
  const solo = input.solo === true;
  const t = solo ? readTime(input, got.prefs.tz) : readWindow(input, got.prefs.tz);
  if (t.error) return { error: t.error };
  const them = solo ? await standIn(got.prefs, input, deps) : { b: null };
  if (them.error) return { error: them.error };
  if (t.until) t.from = t.time;
  const m = {
    id: randomUUID(), createdAt: new Date().toISOString(), tz: got.prefs.tz,
    tokens: { a: token(), b: token() },
    ...(solo ? { solo: true } : {}),
    ...(input.oneArea === true ? { oneArea: true } : {}),
    people: { a: got.prefs, b: them.b },
    time: { ...t, by: 'a', agreed: solo },
    round: 0, seen: [], pick: null, none: null, accept: { a: false, b: false },
    met: { a: null, b: null }, remind: { a: null, b: null }, survey: { a: null, b: null }, events: {}, log: [],
  };
  await track(m, 'created');
  // If the places list is down, the page still opens and offers "Try again".
  if (solo) await runPick(m, deps).catch((e) => { console.error('solo pick failed', e?.message); m.none = 'busy'; });
  await meetStore.put(m);
  return { meet: m };
}

export const roleOf = (m, tok) => (m.tokens.a === tok ? 'a' : m.tokens.b === tok ? 'b' : null);

export function stage(m, now = new Date()) {
  if (!m.people.b) return 'invite';
  if (!m.time.agreed) return 'time';
  if (m.pick && m.accept.a && m.accept.b) return localAt(m.time.date, m.time.time, m.tz).getTime() + endMinutes(m) * 6e4 < now.getTime() ? 'after' : 'confirmed';
  if (m.pick) return 'pick';
  return 'none';
}

const ownPrefs = (p) => p && { name: p.name, area: p.area.typed, areaLabel: p.area.label, travel: p.travel, budget: p.budget, likes: p.likes, noBars: p.noBars };

export function meetView(m, role, now = new Date()) {
  const them = other(role);
  const p = m.pick;
  return {
    role, solo: !!m.solo, stage: stage(m, now), tz: m.tz,
    me: ownPrefs(m.people[role]),
    oneArea: !!m.oneArea,
    plan: m.oneArea ? { area: m.people.a.area.label, travel: m.people.a.travel, budget: m.people.a.budget } : null, // both see it
    them: { name: m.people[them]?.name ?? null, joined: !!m.people[them] },
    time: { date: m.time.date, time: m.time.time, agreed: m.time.agreed, mine: m.time.by === role, from: m.time.from ?? null, until: m.time.until ?? null, starts: m.time.until && !m.time.agreed ? startsIn(m.time) : null },
    pick: p && {
      round: p.round, venue: p.venue, sayName: sayName(p.venue), kind: p.kind, kindLabel: KINDS[p.kind].label, est: p.est,
      minutes: round5(p.minutes[role]), why: p.why, checks: p.checks, theirMinutes: m.solo && m.people.b.townKnown ? round5(p.minutes.b) : null,
      back: !!p.back, askedBy: p.askedBy ? (p.askedBy === role ? 'me' : 'them') : null,
      directions: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.venue.name}, ${p.venue.address ?? ''}`)}`,
    },
    accept: { me: m.accept[role], them: m.accept[them] },
    longer: m.extend && { stops: m.extend.stops, agreed: m.extend.agreed, askedBy: m.extend.by === role ? 'me' : 'them' },
    canLonger: canLonger(m, now), starts: fmtMin(parseHHMM(m.time.time)), ends: fmtMin((parseHHMM(m.time.time) + endMinutes(m)) % 1440), prices: PRICES, meetMinutes: MEET_MINUTES,
    prev: m.prev ? { name: m.prev.venue.name } : null,
    none: m.none, picksLeft: MAX_PICKS - m.round,
    met: { me: m.met[role], them: m.met[them] },
    remind: m.remind?.[role] ? { to: mask(m.remind[role].email), sent: !!m.remind[role].sentAt } : null,
    survey: m.survey?.[role] ? { rating: m.survey[role].rating } : null,
    invite: role === 'a' && !m.solo ? m.tokens.b : undefined,
  };
}

export async function meetAction(m, role, input, deps = {}) {
  const me = role, them = other(role);
  const act = input.action;
  const save = async (extra = {}) => { await meetStore.put(m); return { ok: true, ...extra }; };
  const stale = () => input.round != null && m.pick && Number(input.round) !== m.pick.round;

  if (m.solo && act === 'time') {
    // "Can we do 7 instead?" Keep the same place if it still works then; otherwise find another.
    if (stage(m) === 'after') return { error: 'That date has already happened.' };
    const t = readTime(input, m.tz);
    if (t.error) return { error: t.error };
    m.time = { ...t, by: 'a', agreed: true };
    m.extend = null; m.prev = null;
    const same = m.pick && choose((m.pool?.venues ?? []).filter((v) => v.id === m.pick.venue.id), m.people.a, m.people.b, m.time);
    if (same?.pick) { m.pick = { ...m.pick, ...same.pick }; return save(); }
    await runPick(m, deps);
    return save();
  }
  if (act === 'prefs') {
    if (stage(m) === 'confirmed' || stage(m) === 'after') return { error: 'You’re both set. To change it, ask for another spot first.' };
    const guest = m.oneArea && me === 'b';
    const got = guest ? { prefs: joinArea(m.people.a, readTaste(input)) } : await readPrefs(input, deps);
    if (got.error) return { error: got.error };
    const first = !m.people[me];
    // Check the time before saving anything, so a refused try can simply be sent again.
    let nextTime = null;
    if (first && me === 'b') {
      if (input.timeOk === false) {
        const t = readTime(input.counter ?? {}, m.tz);
        if (t.error) return { error: t.error };
        nextTime = { ...t, by: 'b', agreed: false }; // their own specific time replaces the window
      } else if (m.time.until) {
        const start = input.start ?? m.time.from;
        if (!startsIn(m.time).includes(start)) return { error: 'Pick a start time inside their window.' };
        const t = readTime({ date: m.time.date, time: start }, m.tz);
        if (t.error) return { error: t.error };
        nextTime = { ...m.time, time: start, agreed: true };
      } else nextTime = { ...m.time, agreed: true };
    }
    m.people[me] = got.prefs;
    if (m.oneArea && !m.solo && me === 'a' && m.people.b) m.people.b = joinArea(got.prefs, m.people.b);
    if (m.solo) { const { name, area, townKnown } = m.people.b; m.people.b = { ...got.prefs, name, area: townKnown ? area : got.prefs.area, standIn: true, townKnown }; }
    if (nextTime) { await track(m, 'prefs'); m.time = nextTime; }
    if (ready(m)) await runPick(m, deps);
    return save();
  }
  if (act === 'time') {
    if (!m.people.b) return { error: 'They haven’t joined yet.' };
    if (input.accept) {
      if (m.time.by === me) return { error: 'Waiting on them for this one.' };
      m.time.agreed = true;
    } else {
      const t = readTime(input, m.tz);
      if (t.error) return { error: t.error };
      m.time = { ...t, by: me, agreed: false };
      m.pick = null; m.prev = null; m.none = null; m.accept = { a: false, b: false }; m.extend = null;
      return save();
    }
    if (ready(m)) await runPick(m, deps);
    return save();
  }
  if (act === 'yes') {
    if (!m.pick) return { error: 'There’s no spot to say yes to yet.' };
    if (stale()) return { error: 'There’s a newer pick. Take a look first.', stale: true };
    m.accept[me] = true;
    if (m.solo) m.accept[them] = true;
    if (m.accept[them]) await track(m, 'both');
    return save();
  }
  if (act === 'another') {
    if (!m.pick && m.none !== 'busy') return { error: 'There’s no spot to swap yet.' };
    if (stale()) return { error: 'There’s already a newer pick. Take a look first.', stale: true };
    if (m.round >= MAX_PICKS) return { error: `That’s all ${MAX_PICKS} picks for this link. Changing your preferences opens up new places.` };
    await track(m, 'replaced');
    const prev = m.pick ?? m.prev; // asking for another never loses the one they had
    // They passed on this one, so try a different kind of place first.
    await runPick(m, deps, { after: m.pick && { kind: m.pick.kind, category: m.pick.venue.category } });
    m.prev = prev;
    if (m.pick) { m.pick.askedBy = me; m.pick.back = false; }
    else if (m.none !== 'busy') m.none = 'seen'; // the last one fit, so everything that fits has been shown
    return save();
  }
  if (act === 'back') {
    if (!m.prev || !['pick', 'none'].includes(stage(m))) return { error: 'There’s no earlier spot to go back to.' };
    if (stale()) return { error: 'There’s already a newer pick. Take a look first.', stale: true };
    // It keeps its own round number, so a yes to the spot they just left doesn't count for this one.
    const from = m.pick;
    m.pick = { ...m.prev, askedBy: me, back: true };
    m.prev = from; m.none = null; m.accept = { a: false, b: false }; m.extend = null;
    return save();
  }
  if (act === 'retry') {
    if (!ready(m) || m.pick) return { error: 'Nothing to retry.' };
    m.seen = m.none === 'seen' ? [] : m.seen;
    const prev = m.prev;
    await runPick(m, deps);
    if (prev && prev.venue.id !== m.pick?.venue.id) m.prev = prev;
    return save();
  }
  if (act === 'longer') {
    if (!canLonger(m)) return { error: stage(m) === 'after' ? 'That date has already wrapped up.' : 'Once you’re both set on the first spot, you can make it longer.' };
    if (m.extend) return { error: m.extend.agreed ? 'It’s already a longer date.' : 'There’s already a longer plan waiting for a yes.' };
    const res = await morePoolFor(m, deps);
    if (res.busy) return { error: 'Mallow is busy right now. Try again in a bit.' };
    const today = new Date().toLocaleDateString('en-CA', { timeZone: m.tz });
    const nowMin = today === m.time.date ? Math.ceil(parseHHMM(new Date().toLocaleTimeString('en-GB', { timeZone: m.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })) / 5) * 5 : 0;
    const stops = chooseMore(res.pool, m.pick, m.people.a, m.people.b, m.time, { from: nowMin });
    if (!stops.length) return { error: `Nothing good near ${m.pick.venue.name} is open after you finish. The first spot is still on.` };
    m.extend = { by: me, stops, agreed: !!m.solo, at: new Date().toISOString() };
    await track(m, 'longer-asked');
    return save();
  }
  if (act === 'longerYes') {
    if (!m.extend || m.extend.agreed) return { error: 'Nothing waiting for a yes.' };
    if (m.extend.by === me) return { error: 'Waiting on them for this one.' };
    if (!canLonger(m)) return { error: 'That date has already wrapped up.' };
    m.extend.agreed = true;
    await track(m, 'longer');
    return save();
  }
  if (act === 'longerNo') {
    if (!m.extend) return { error: 'Nothing to cancel.' };
    if (stage(m) === 'after') return { error: 'That date has already happened.' };
    m.extend = null;
    return save();
  }
  if (act === 'remind') {
    if (!['confirmed', 'after'].includes(stage(m))) return { error: 'Once you’re both set, Mallow can remind you.' };
    m.remind ??= { a: null, b: null };
    if (!input.email) { m.remind[me] = null; return save(); }
    const email = clip(input.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: 'That email doesn’t look right.' };
    m.remind[me] = { email, at: new Date().toISOString(), sentAt: null };
    await store.flag('meet-remind-due', m.id);
    await track(m, 'remind');
    return save();
  }
  if (act === 'met') {
    if (stage(m) !== 'after') return { error: 'Ask me after you’ve met.' };
    m.met[me] = !!input.yes;
    if (m.remind?.[me]?.email) m.remind[me] = { ...m.remind[me], email: null, sentAt: m.remind[me].sentAt ?? 'answered' }; // no need to email them now
    if (input.yes) await track(m, 'met');
    return save();
  }
  if (act === 'survey') {
    if (stage(m) !== 'after') return { error: 'Ask me after you’ve met.' };
    const rating = Number(input.rating);
    if (!(rating >= 1 && rating <= 5 && Number.isInteger(rating))) return { error: 'Tap a face first.' };
    const text = clip(input.text, 500) || null;
    m.survey ??= { a: null, b: null };
    m.survey[me] = { rating, text, at: new Date().toISOString() };
    await track(m, 'survey');
    // The note to the team never holds up the person's tap for more than 2.5 seconds.
    if (text || rating <= 3) await Promise.race([new Promise((r) => setTimeout(r, 2500)), notifyDeveloper(`Pick a spot: ${rating}/5`, `${text ?? '(no comment)'}\nMet: ${m.met[me] == null ? 'didn’t say' : m.met[me] ? 'yes' : 'no'}\nVenue: ${m.pick?.venue.name ?? '-'}`)]);
    return save();
  }
  if (act === 'next') {
    await track(m, 'next');
    const town = m.people[me]?.area.typed; // their own answer, so they don't type it twice
    return save({ go: nextDateHref(town) });
  }
  return { error: 'Unknown action.' };
}

export async function meetByToken(t) {
  const m = await meetStore.byToken(t);
  return m?.solo && roleOf(m, t) !== 'a' ? null : m; // a solo pick has no second person's page
}

const mask = (e) => (e ? e.replace(/^(.)[^@]*(@.*)$/, '$1•••$2') : null);

// ---------- the reminder email ----------
// One email per person who asked, three hours after the meet ends. If that lands outside 9 AM–8 PM
// where they are, it waits for 10 AM. The address is deleted once it's sent (or no longer needed).
export const REMIND_AFTER_H = 3;
export function remindAt(m) {
  const due = new Date(localAt(m.time.date, m.time.time, m.tz).getTime() + endMinutes(m) * 6e4 + REMIND_AFTER_H * 36e5);
  const hour = Number(due.toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: m.tz }));
  const day = due.toLocaleDateString('en-CA', { timeZone: m.tz });
  if (hour < 9) return localAt(day, '10:00', m.tz);
  if (hour >= 20) return localAt(shiftDays(day, 1), '10:00', m.tz);
  return due;
}

export function reminderEmail(m, role, origin) {
  const name = m.people[role]?.name;
  const them = m.people[other(role)]?.name;
  const venue = m.pick.venue.name;
  const url = `${origin}/m/${m.tokens[role]}`;
  const subject = `How did it go at ${venue}?`;
  const text = `${name ? `Hi ${name},` : 'Hi,'}\n\nYou were meeting ${them ?? 'up'} at ${venue}. Did it happen? Two taps tell Mallow, and you can say how Mallow did:\n\n${url}\n\nThis is the only email about it. We've now deleted your address.\n\nMallow`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;color:#2B1A22;line-height:1.5"><p>${esc(name ? `Hi ${name},` : 'Hi,')}</p><p>You were meeting ${esc(them ?? 'up')} at <strong>${esc(venue)}</strong>. Did it happen? Two taps tell Mallow, and you can say how Mallow did.</p><p><a href="${esc(url)}" style="display:inline-block;background:#C84267;color:#fff;padding:11px 18px;border-radius:999px;text-decoration:none">Tell Mallow how it went</a></p><p style="font-size:13px;color:#6b5a62">This is the only email about it. We've now deleted your address.</p></div>`;
  return { subject, text, html };
}

export async function deliverMeetReminders({ send, origin, now = new Date() }) {
  const report = { links: 0, sent: 0, skipped: 0, errors: 0 };
  for (const id of await store.flagged('meet-remind-due')) {
    const m = await meetStore.get(id);
    if (!m) { await store.unflag('meet-remind-due', id); continue; }
    report.links++;
    let changed = false;
    for (const role of ['a', 'b']) {
      const r = m.remind?.[role];
      if (!r?.email || r.sentAt) continue;
      const due = remindAt(m);
      if (now < due) continue;
      if (now - due > 3 * 864e5 || m.met?.[role] != null || !m.pick) { m.remind[role] = { ...r, email: null, sentAt: 'skipped' }; report.skipped++; changed = true; continue; }
      try {
        await send({ to: r.email, ...reminderEmail(m, role, origin) });
        m.remind[role] = { ...r, email: null, sentAt: now.toISOString() };
        report.sent++; changed = true;
        await track(m, 'reminded');
      } catch (e) { report.errors++; console.error('meet reminder', id, e?.message); }
    }
    if (changed) await meetStore.put(m);
    if (!['a', 'b'].some((r) => m.remind?.[r]?.email)) await store.unflag('meet-remind-due', id);
  }
  return report;
}

// One calendar event for the confirmed spot. The link in it goes back to the reader's own page.
export function meetIcs(m, role, origin) {
  const p = m.pick;
  const start = localAt(m.time.date, m.time.time, m.tz);
  const end = new Date(start.getTime() + endMinutes(m) * 6e4);
  const stops = m.extend?.agreed ? m.extend.stops : [];
  const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const themName = m.people[other(role)]?.name;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', m.solo ? 'PRODID:-//Calendar//meet//EN' : 'PRODID:-//Mallow//meet//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    // The UID keeps the first domain for good: changing it would duplicate events already in people's calendars.
    `UID:${m.id}-${p.round}${m.solo ? '@meet' : '@mallowdates.com'}`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(`${themName ? `Meet ${themName}` : 'Meet up'} at ${p.venue.name}`)}`,
    `LOCATION:${esc([p.venue.name, p.venue.address].filter(Boolean).join(', '))}`,
    `DESCRIPTION:${esc([m.solo ? '' : 'Picked by Mallow.', stops.length ? `Then: ${stops.map((s) => `${s.at} ${s.venue.name}`).join(', then ')}.` : '', m.solo ? '' : `Your page: ${origin}/m/${m.tokens[role]}`].filter(Boolean).join(' '))}`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
