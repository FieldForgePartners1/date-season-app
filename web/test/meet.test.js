// "Pick a spot for us": the matching rules and the two-person flow, with no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.chdir(mkdtempSync(path.join(tmpdir(), 'meet-test-')));
delete process.env.BLOB_READ_WRITE_TOKEN;
const { createMeet, meetAction, meetView, stage, choose, kindsFor } = await import('../lib/meet.js');

const PLACES = {
  'The Woodlands, TX': { label: 'The Woodlands, Texas', lat: 30.158, lng: -95.489, timezone: 'America/Chicago', areaType: 'suburb' },
  'Spring, TX': { label: 'Spring, Texas', lat: 30.08, lng: -95.417, timezone: 'America/Chicago', areaType: 'suburb' },
  'Austin, TX': { label: 'Austin, Texas', lat: 30.267, lng: -97.743, timezone: 'America/Chicago', areaType: 'city' },
};
const geocodeImpl = async (q) => PLACES[q] ?? null;
const open = (o, c) => ({ open: { hour: o, minute: 0 }, close: { hour: c, minute: 0 } });
const week = (o, c) => Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map((d) => [d, [open(o, c)]]));
const venue = (id, cat, over = {}) => ({ id, name: id, category: cat, categoryIds: [cat], address: '1 Main St', lat: 30.12, lng: -95.45, rating: 4.6, votes: 500, priceLevel: 'moderate', timetable: week(7, 22), topics: [], mapsUrl: null, ...over });
const VENUES = {
  coffee_shop: [venue('Early Coffee', 'coffee_shop', { timetable: week(6, 17), votes: 2000 }), venue('Late Coffee', 'coffee_shop', { priceLevel: 'inexpensive' })],
  pizza_restaurant: [venue('Pricey Pizza', 'pizza_restaurant', { priceLevel: 'expensive', votes: 3000 }), venue('Good Pizza', 'pizza_restaurant')],
  dessert_shop: [venue('Far Sweets', 'dessert_shop', { lat: 30.4, lng: -95.7 })],
};
let searches = 0;
const search = async ({ primary = [] }) => { searches++; return primary.flatMap((c) => VENUES[c] ?? []); };
const maps = async () => { searches++; return Object.values(VENUES).flat(); };
const deps = { geocodeImpl, search, maps };
const day = (() => { const d = new Date(Date.now() + 3 * 864e5); return d.toISOString().slice(0, 10); })();

test('kinds: shared picks win, drinks only if nobody ruled out bars', () => {
  assert.deepEqual(kindsFor({ likes: ['coffee', 'food'] }, { likes: ['food'] }).kinds, ['food']);
  assert.deepEqual(kindsFor({ likes: ['drinks'] }, { likes: [], noBars: true }).kinds, ['coffee', 'sweet', 'food']);
  assert.equal(kindsFor({ likes: ['coffee'] }, { likes: ['sweet'] }).shared, false);
});

test('choose: lower budget, both travel limits, open the whole hour', () => {
  const a = { area: PLACES['The Woodlands, TX'], travel: 20, budget: 40, likes: [], areaType: 'suburb' };
  const b = { area: PLACES['Spring, TX'], travel: 20, budget: 25, likes: [], areaType: 'suburb' };
  const pool = Object.values(VENUES).flat().map((v) => ({ ...v, kind: v.categoryIds[0] === 'coffee_shop' ? 'coffee' : v.categoryIds[0] === 'dessert_shop' ? 'sweet' : 'food' }));
  const got = choose(pool, a, b, { date: day, time: '18:00' });
  // Early Coffee closes at 5, Pricey Pizza is over $25, Far Sweets is too far: Good Pizza or Late Coffee.
  assert.ok(['Good Pizza', 'Late Coffee'].includes(got.pick.venue.name), got.pick.venue.name);
  assert.ok(got.pick.est[1] <= 25);
  assert.match(got.pick.why, /fits both budgets/);
  assert.doesNotMatch(got.pick.why, /\$/);
  assert.equal(choose(pool, a, { ...b, budget: 10 }, { date: day, time: '18:00' }).none, 'budget');
});

test('the whole flow: invite, private inputs, swap needs two fresh yeses, calendar', async () => {
  const { meet: m } = await createMeet({ name: 'Wes', area: 'The Woodlands, TX', travel: 20, budget: 40, likes: [], date: day, time: '18:00' }, deps);
  assert.equal(stage(m), 'invite');
  assert.equal(meetView(m, 'a').invite, m.tokens.b);
  assert.equal(meetView(m, 'b').invite, undefined);
  assert.equal((await meetAction(m, 'b', { action: 'prefs', name: 'Jo', area: 'Nowhere, TX', travel: 20, budget: 25 }, deps)).error?.includes('couldn’t find'), true);
  assert.match((await meetAction(m, 'b', { action: 'prefs', area: '12 Oak Street, Spring', travel: 20, budget: 25 }, deps)).error, /street address/);
  await meetAction(m, 'b', { action: 'prefs', name: 'Jo', area: 'Spring, TX', travel: 20, budget: 25, likes: [], timeOk: true }, deps);
  assert.equal(stage(m), 'pick');
  const va = meetView(m, 'a'), vb = meetView(m, 'b');
  assert.equal(va.pick.venue.id, vb.pick.venue.id);
  assert.ok(va.pick.est[1] <= 25);
  // Neither view carries the other person's area, travel limit or budget.
  assert.doesNotMatch(JSON.stringify(va), /Spring|"budget":25/);
  assert.doesNotMatch(JSON.stringify(vb), /Woodlands|"budget":40/);
  const first = va.pick.venue.id;
  await meetAction(m, 'a', { action: 'yes', round: 1 }, deps);
  const n = searches;
  await meetAction(m, 'b', { action: 'another', round: 1 }, deps);
  assert.equal(searches, n, 'a second pick reuses the saved places');
  assert.notEqual(m.pick.venue.id, first);
  assert.deepEqual(m.accept, { a: false, b: false });
  assert.equal(meetView(m, 'a').pick.askedBy, 'them');
  assert.equal((await meetAction(m, 'a', { action: 'yes', round: 1 }, deps)).stale, true, 'a yes to the old pick does not count');
  await meetAction(m, 'a', { action: 'yes', round: 2 }, deps);
  assert.equal(stage(m), 'pick');
  await meetAction(m, 'b', { action: 'yes', round: 2 }, deps);
  assert.equal(stage(m), 'confirmed');
  const { meetIcs } = await import('../lib/meet.js');
  const ics = meetIcs(m, 'b', 'https://mallowdates.com');
  assert.match(ics, new RegExp(`SUMMARY:Meet Wes at ${m.pick.venue.name}`));
  assert.match(ics, new RegExp(`/m/${m.tokens.b}`));
  assert.doesNotMatch(ics, new RegExp(m.tokens.a));
  assert.equal(stage(m, new Date(Date.now() + 10 * 864e5)), 'after');
});

test('a different time needs the organizer to agree before anything is picked', async () => {
  const { meet: m } = await createMeet({ area: 'The Woodlands, TX', travel: 20, budget: 40, date: day, time: '18:00' }, deps);
  await meetAction(m, 'b', { action: 'prefs', area: 'Spring, TX', travel: 20, budget: 25, timeOk: false, counter: { date: day, time: '19:00' } }, deps);
  assert.equal(stage(m), 'time');
  assert.equal(m.pick, null);
  assert.match((await meetAction(m, 'b', { action: 'time', accept: true }, deps)).error, /Waiting on them/);
  await meetAction(m, 'a', { action: 'time', accept: true }, deps);
  assert.equal(stage(m), 'pick');
  assert.equal(m.time.time, '19:00');
});

test('too far apart: say so, and let either side change their own preferences', async () => {
  const { meet: m } = await createMeet({ area: 'The Woodlands, TX', travel: 20, budget: 40, date: day, time: '18:00' }, deps);
  await meetAction(m, 'b', { action: 'prefs', area: 'Austin, TX', travel: 20, budget: 25, timeOk: true }, deps);
  assert.equal(stage(m), 'none');
  assert.equal(meetView(m, 'b').none, 'apart');
});

test('reminder: one email at a polite hour, then the address is gone; survey after', async () => {
  const { deliverMeetReminders, remindAt } = await import('../lib/meet.js');
  const { meet: m } = await createMeet({ name: 'Wes', area: 'The Woodlands, TX', travel: 20, budget: 40, date: day, time: '18:00' }, deps);
  await meetAction(m, 'b', { action: 'prefs', name: 'Jo', area: 'Spring, TX', travel: 20, budget: 25, timeOk: true }, deps);
  assert.match((await meetAction(m, 'a', { action: 'remind', email: 'w@example.com' }, deps)).error, /both set/);
  await meetAction(m, 'a', { action: 'yes', round: m.pick.round }, deps);
  await meetAction(m, 'b', { action: 'yes', round: m.pick.round }, deps);
  assert.match((await meetAction(m, 'a', { action: 'remind', email: 'nope' }, deps)).error, /doesn’t look right/);
  await meetAction(m, 'a', { action: 'remind', email: 'Wes@Example.com' }, deps);
  assert.equal(meetView(m, 'a').remind.to, 'w•••@example.com');
  assert.equal(meetView(m, 'b').remind, null);
  assert.doesNotMatch(JSON.stringify(meetView(m, 'b')), /example\.com/);
  // 6 PM + 90 min + 3 h = 10:30 PM, too late: it waits for 10 AM the next morning.
  const due = remindAt(m);
  assert.equal(due.toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: m.tz }), '10');
  const sent = [];
  const send = async (x) => sent.push(x);
  let r = await deliverMeetReminders({ send, origin: 'https://mallowdates.com', now: new Date(due.getTime() - 6e4) });
  assert.equal(sent.length, 0);
  r = await deliverMeetReminders({ send, origin: 'https://mallowdates.com', now: due });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'wes@example.com');
  assert.match(sent[0].subject, /How did it go at/);
  assert.match(sent[0].text, new RegExp(`/m/${m.tokens.a}`));
  const { meetStore } = await import('../lib/meetStore.js');
  const saved = await meetStore.get(m.id);
  assert.equal(saved.remind.a.email, null, 'address deleted once sent');
  await deliverMeetReminders({ send, origin: 'x', now: new Date(due.getTime() + 36e5) });
  assert.equal(sent.length, 1, 'never twice');
  // After the meet: did you meet, then how's Mallow.
  const later = saved; later.time = { ...later.time, date: '2020-01-03' };
  assert.equal(stage(later), 'after');
  await meetAction(later, 'b', { action: 'met', yes: true }, deps);
  assert.match((await meetAction(later, 'b', { action: 'survey', rating: 9 }, deps)).error, /face/);
  await meetAction(later, 'b', { action: 'survey', rating: 4, text: 'Great spot, a bit far' }, deps);
  assert.equal(meetView(later, 'b').survey.rating, 4);
  assert.equal(meetView(later, 'a').survey, null);
});

test('longer date: up to two more stops nearby, different kinds, needs the other yes, calendar runs longer', async () => {
  const near = { lat: 30.121, lng: -95.451 };
  const more = {
    ...VENUES,
    dessert_shop: [venue('Near Sweets', 'dessert_shop', near), venue('Far Sweets', 'dessert_shop', { lat: 30.4, lng: -95.7 })],
    wine_bar: [venue('Wine Here', 'wine_bar', { ...near, timetable: week(16, 23) })],
    bakery: [], tea_house: [], cocktail_bar: [], mexican_restaurant: [], american_restaurant: [],
  };
  const s2 = async ({ primary = [] }) => primary.flatMap((c) => more[c] ?? []);
  const d2 = { geocodeImpl, search: s2, maps: async () => Object.values(more).flat() };
  const { meet: m } = await createMeet({ name: 'Wes', area: 'The Woodlands, TX', travel: 20, budget: 40, likes: ['coffee'], date: day, time: '18:00' }, d2);
  await meetAction(m, 'b', { action: 'prefs', name: 'Jo', area: 'Spring, TX', travel: 20, budget: 40, likes: ['coffee'], timeOk: true }, d2);
  assert.match((await meetAction(m, 'a', { action: 'longer' }, d2)).error, /both set/);
  await meetAction(m, 'a', { action: 'yes', round: 1 }, d2); await meetAction(m, 'b', { action: 'yes', round: 1 }, d2);
  assert.equal(m.pick.venue.name, 'Late Coffee');
  await meetAction(m, 'a', { action: 'longer' }, d2);
  const L = meetView(m, 'b').longer;
  assert.equal(L.askedBy, 'them');
  assert.equal(L.stops.length, 2);
  assert.ok(!L.stops.some((s) => s.venue.name === 'Far Sweets'), 'only places near the first spot');
  assert.equal(new Set(['coffee', ...L.stops.map((s) => s.kind)]).size, 3, 'each stop a different kind of place');
  assert.deepEqual(L.stops.map((s) => s.at), ['7:10 PM', '8:20 PM']);
  assert.equal(meetView(m, 'a').ends, '7:00 PM', 'not longer until they say yes');
  assert.match((await meetAction(m, 'a', { action: 'longerYes' }, d2)).error, /Waiting on them/);
  await meetAction(m, 'b', { action: 'longerYes' }, d2);
  assert.equal(meetView(m, 'a').ends, '9:20 PM');
  const { meetIcs } = await import('../lib/meet.js');
  assert.match(meetIcs(m, 'a', 'https://mallowdates.com'), /Then: 7:10 PM .+, then 8:20 PM /);
  // Someone who ruled out bars never gets one.
  m.extend = null; m.people.b.noBars = true; m.morePool = { key: m.pick.venue.id, venues: m.morePool.venues.filter((v) => v.kind !== 'food') };
  await meetAction(m, 'b', { action: 'longer' }, d2);
  assert.ok(!m.extend.stops.some((s) => s.kind === 'drinks'));
  // A new pick clears the add-on.
  await meetAction(m, 'a', { action: 'another', round: 1 }, d2);
  assert.equal(m.extend, null);
});

test('longer date can still be asked for during the hour after the first spot ends, not after', async () => {
  const { canLonger, LONGER_GRACE_MINUTES, MEET_MINUTES } = await import('../lib/meet.js');
  const { localAt } = await import('../lib/schedule.js');
  const m = { people: { a: {}, b: {} }, time: { date: day, time: '18:00', agreed: true }, tz: 'America/Chicago', pick: { venue: {} }, accept: { a: true, b: true }, extend: null };
  const start = localAt(day, '18:00', m.tz).getTime();
  assert.equal(canLonger(m, new Date(start - 6e4)), true, 'before');
  assert.equal(canLonger(m, new Date(start + (MEET_MINUTES + 30) * 6e4)), true, 'half an hour after the hour');
  assert.equal(canLonger(m, new Date(start + (MEET_MINUTES + LONGER_GRACE_MINUTES + 1) * 6e4)), false, 'too late');
});

test('more stops asked for late start from now, and the end time follows the last stop', async () => {
  const { chooseMore, endMinutes } = await import('../lib/meet.js');
  const pool = [{ ...venue('Near Sweets', 'dessert_shop', { lat: 30.121, lng: -95.451 }), kind: 'sweet' }];
  const first = { kind: 'coffee', venue: { id: 'x', lat: 30.12, lng: -95.45 } };
  const p = { budget: 40, areaType: 'suburb' };
  const late = chooseMore(pool, first, p, p, { date: day, time: '18:00' }, { from: 19 * 60 + 30 });
  assert.equal(late[0].at, '7:40 PM');
  assert.equal(endMinutes({ time: { time: '18:00' }, extend: { agreed: true, stops: late } }), 160);
});

test('meet window: person 1 offers a window, person 2 picks a start inside it', async () => {
  const day = new Date(Date.now() + 5 * 864e5).toLocaleDateString('en-CA');
  const { startsIn } = await import('../lib/meet.js');
  assert.ok((await createMeet({ area: 'The Woodlands, TX', travel: 20, budget: 40, date: day, time: '17:00', until: '17:30' }, deps)).error, 'under an hour is refused');
  const { meet: m } = await createMeet({ area: 'The Woodlands, TX', travel: 20, budget: 40, date: day, time: '17:00', until: '19:00' }, deps);
  assert.deepEqual(startsIn(m.time), ['17:00', '17:30', '18:00']);
  assert.deepEqual(meetView(m, 'b').time.starts, ['17:00', '17:30', '18:00']);
  assert.ok((await meetAction(m, 'b', { action: 'prefs', area: 'Spring, TX', travel: 20, budget: 25, start: '18:30' }, deps)).error, 'a start that would run past the window is refused');
  await meetAction(m, 'b', { action: 'prefs', area: 'Spring, TX', travel: 20, budget: 25, start: '17:30' }, deps);
  assert.equal(m.time.time, '17:30'); assert.equal(m.time.agreed, true);
  assert.equal(meetView(m, 'a').time.starts, null);
});

test('solo: a spot straight away, no second link, and nothing to send that names Mallow', async () => {
  const { meetByToken, meetIcs } = await import('../lib/meet.js');
  const { store } = await import('../lib/store.js');
  const pairs = (await store.flagged('meet-created')).length;
  const { meet: m } = await createMeet({ solo: true, theirName: 'Jo', theirArea: 'Spring, TX', area: 'The Woodlands, TX', travel: 20, budget: 40, likes: [], date: day, time: '18:00' }, deps);
  assert.equal(stage(m), 'pick');
  const v = meetView(m, 'a');
  assert.equal(v.solo, true); assert.equal(v.invite, undefined);
  assert.ok(!JSON.stringify(v).includes(m.tokens.b));
  assert.equal(await meetByToken(m.tokens.b), null);
  assert.equal((await meetByToken(m.tokens.a)).id, m.id);
  assert.match(v.pick.why, /fits your budget/); assert.doesNotMatch(v.pick.why, /both budgets/);
  assert.ok(v.pick.theirMinutes > 0);
  assert.equal((await store.flagged('meet-created')).length, pairs, 'counted apart from pairs');
  await meetAction(m, 'a', { action: 'yes', round: 1 }, deps);
  assert.equal(stage(m), 'confirmed');
  const place = m.pick.venue.id;
  // Another time they suggest: same place while it's open, a new one when it isn't.
  await meetAction(m, 'a', { action: 'time', date: day, time: '19:00' }, deps);
  assert.equal(m.pick.venue.id, place); assert.equal(stage(m), 'confirmed'); assert.equal(m.time.time, '19:00');
  assert.doesNotMatch(meetIcs(m, 'a', 'https://mallowdates.com'), /mallow/i);
  await meetAction(m, 'a', { action: 'time', date: day, time: '06:00' }, deps);
  assert.notEqual(m.pick?.venue.id, place);
  assert.equal(stage(m), m.pick ? 'pick' : 'none');
});

test('solo: works without their town, and says so when a town is not found or places are down', async () => {
  const base = { solo: true, area: 'The Woodlands, TX', travel: 20, budget: 40, likes: [], date: day, time: '12:00' };
  const { meet: m } = await createMeet(base, deps);
  assert.equal(meetView(m, 'a').pick.theirMinutes, null);
  assert.doesNotMatch(m.pick.why, /trip for both/);
  await meetAction(m, 'a', { action: 'prefs', area: 'Spring, TX', travel: 20, budget: 25, likes: ['coffee'] }, deps);
  assert.equal(m.people.b.area.label, 'Spring, Texas'); assert.equal(m.pick.kind, 'coffee');
  assert.match((await createMeet({ ...base, theirArea: 'Nowhere, TX' }, deps)).error, /leave it empty/);
  const err = console.error; console.error = () => {};
  const down = await createMeet(base, { geocodeImpl, maps: async () => { throw new Error('down'); }, search: async () => { throw new Error('down'); } }); console.error = err;
  assert.equal(meetView(down.meet, 'a').none, 'busy');
  await meetAction(down.meet, 'a', { action: 'retry' }, deps);
  assert.equal(stage(down.meet), 'pick');
});

test('another spot never loses the one they had: go back, with fresh yeses', async () => {
  const { meet: m } = await createMeet({ name: 'Wes', area: 'The Woodlands, TX', travel: 20, budget: 40, likes: [], date: day, time: '18:00' }, deps);
  await meetAction(m, 'b', { action: 'prefs', name: 'Jo', area: 'Spring, TX', travel: 20, budget: 25, likes: [], timeOk: true }, deps);
  const first = m.pick.venue.id;
  assert.equal(meetView(m, 'a').prev, null);
  await meetAction(m, 'a', { action: 'another', round: 1 }, deps);
  const second = m.pick.venue.id;
  assert.equal(meetView(m, 'b').prev.name, first);
  await meetAction(m, 'b', { action: 'yes', round: 2 }, deps);
  await meetAction(m, 'a', { action: 'back', round: 2 }, deps);
  assert.equal(m.pick.venue.id, first); assert.equal(meetView(m, 'a').prev.name, second);
  assert.deepEqual(m.accept, { a: false, b: false });
  assert.equal(meetView(m, 'b').pick.back, true); assert.equal(meetView(m, 'b').pick.askedBy, 'them');
  assert.equal((await meetAction(m, 'b', { action: 'yes', round: 2 }, deps)).stale, true, 'a yes to the spot they left does not count');
  // Run out of spots: the last one is still there.
  await meetAction(m, 'a', { action: 'another' }, deps);
  assert.equal(stage(m), 'none');
  assert.equal(m.none, 'seen');
  await meetAction(m, 'a', { action: 'back' }, deps);
  assert.equal(stage(m), 'pick'); assert.equal(m.pick.venue.id, first);
  // New preferences start afresh.
  await meetAction(m, 'a', { action: 'prefs', area: 'The Woodlands, TX', travel: 20, budget: 25, likes: ['coffee'] }, deps);
  assert.equal(m.prev, null);
  assert.match((await meetAction(m, 'a', { action: 'back' }, deps)).error, /no earlier spot/);
});

test('every budget on offer can match a place', async () => {
  const { BUDGETS, estimate } = await import('../lib/meet.js');
  for (const b of BUDGETS) assert.ok(estimate('coffee', null)[1] <= b, `$${b}`);
});

test('plan our next date: carries their own town, one date', async () => {
  const { meet: m } = await createMeet({ solo: true, area: 'The Woodlands, TX', travel: 20, budget: 40, likes: [], date: day, time: '18:00' }, deps);
  assert.equal((await meetAction(m, 'a', { action: 'next' }, deps)).go, '/start?dates=1&area=The%20Woodlands%2C%20TX');
});

test('picks suit a date: a place to sit beats a better-rated drive-through or snow cone stand', () => {
  const a = { area: PLACES['The Woodlands, TX'], travel: 20, budget: 25, likes: [], areaType: 'suburb' };
  const b = { ...a, area: PLACES['Spring, TX'] };
  const at = { date: day, time: '18:00' };
  const mk = (id, cat, kind, over) => ({ ...venue(id, cat, over), kind });
  const cozy = mk('Cozy Coffee', 'coffee_shop', 'coffee', { rating: 4.5, tags: ['lattes', 'patio', 'live music'] });
  const drive = mk('Zoom Coffee', 'coffee_shop', 'coffee', { rating: 4.9, votes: 4000, tags: ['drive thru', 'mobile ordering'] });
  const cones = mk('Icy', 'dessert_shop', 'sweet', { rating: 4.9, votes: 4000, tags: ['snow cones'] });
  const chain = mk('7 Brew Coffee', 'coffee_shop', 'coffee', { rating: 5, votes: 4000, tags: ['drive-thru'] });
  const taco = mk('Taco Patio', 'mexican_restaurant', 'food', { rating: 4.4, priceLevel: null, tags: ['patio'] });
  const got = choose([chain, drive, cones, cozy, taco], a, b, at).pick;
  assert.equal(got.venue.name, 'Cozy Coffee');
  assert.match(got.why, /Reviewers bring up the live music and the patio\.$/);
  // Passing on it brings a different kind of place, and only then more of the same.
  const after = { kind: 'coffee', category: 'coffee_shop' };
  const next = choose([chain, drive, cozy, taco], a, b, at, { exclude: ['Cozy Coffee'], after }).pick;
  assert.equal(next.venue.name, 'Taco Patio');
  // No price listed: never claim it fits the budget.
  assert.doesNotMatch(next.why, /budget/); assert.match(next.checks.join(' '), /doesn’t list a price/);
  assert.equal(choose([chain, drive, cozy], a, b, at, { exclude: ['Cozy Coffee'], after }).pick.venue.name, 'Zoom Coffee');
  assert.equal(choose([{ ...taco, tags: ['feels_upscale'] }], a, b, at).none, 'budget', 'upscale with no listed price is not a $25 night');
  assert.equal(choose([chain], a, b, at).none, 'quality', 'a drive-through chain is never the pick');
});

test('the message says the name the way a person would', async () => {
  const { sayName } = await import('../lib/venueFit.js');
  const say = (name, address = '1 Main St, Spring, TX 77388') => sayName({ name, address });
  assert.equal(say('Crust Pizza Co. - Gosling Pines'), 'Crust Pizza Co.');
  assert.equal(say('Gringo’s Mexican Kitchen {Champions}'), 'Gringo’s Mexican Kitchen');
  assert.equal(say('Adriatic Cafe Italian Grill Spring TX'), 'Adriatic Cafe Italian Grill');
  assert.equal(say('Kung-Fu Tea'), 'Kung-Fu Tea');
  assert.equal(say('Via 313 Pizza'), 'Via 313 Pizza');
  assert.equal(say('TX - Grill'), 'TX - Grill');
});

test('closed places never reach the pool, and a side category does not count', async () => {
  const list = [venue('Gone', 'coffee_shop', { closed: true, rating: 5 }), venue('Superstore', 'department_store', { rating: 5 }), venue('Here', 'coffee_shop')];
  const { meet: m } = await createMeet({ solo: true, area: 'The Woodlands, TX', travel: 20, budget: 40, likes: ['coffee'], date: day, time: '18:00' }, { geocodeImpl, maps: async () => list, search: async () => [] });
  assert.deepEqual(m.pool.venues.map((v) => v.name), ['Here']);
});

test('any town: Google’s date ranking leads, reviews and descriptions fill in what a place is like', async () => {
  const { kindOf } = await import('../lib/venueFit.js');
  assert.deepEqual(['Coffee shop', 'Dessert restaurant', 'Wine bar', 'New American restaurant', 'Espresso bar', 'Bubble tea store'].map(kindOf), ['coffee', 'sweet', 'drinks', 'food', 'coffee', 'coffee']);
  assert.deepEqual(['Grocery store', 'Coffee stand', 'Sports bar', 'Bar & grill', 'Fast food restaurant'].map(kindOf), [null, null, null, null, null]);
  const asked = [];
  const place = (id, rank, over) => ({ ...venue(id, 'Coffee shop', { priceLevel: null, tags: [], ...over }), rank });
  const found = [place('Date Cafe', 0), place('Counter', 1, { rating: 4.9 }), place('Unranked', 39, { rating: 4.8, votes: 900 })];
  const d = {
    geocodeImpl,
    maps: async ({ keyword }) => { asked.push(keyword); return found; },
    search: async ({ ids }) => (ids ? [{ id: 'Date Cafe', tags: ['board games'], description: 'Snug cafe' }, { id: 'Counter', tags: [], description: 'Counter-serve chain with drinks to go' }] : []),
  };
  const base = { solo: true, area: 'The Woodlands, TX', travel: 20, budget: 25, likes: ['coffee'], date: day, time: '18:00' };
  const { meet: m } = await createMeet(base, d);
  assert.equal(asked.length, 2); assert.ok(asked.some((q) => /open late/.test(q)), 'an evening asks for places open late');
  assert.equal(m.pick.venue.name, 'Date Cafe'); assert.match(m.pick.why, /the board games/);
  await meetAction(m, 'a', { action: 'another', round: 1 }, d);
  assert.equal(m.pick.venue.name, 'Unranked', 'a counter-serve chain is not a date');
  // No review topics, or no date spots at all: there is still a pick.
  const err = console.error; console.error = () => {};
  const bare = await createMeet(base, { ...d, search: async () => { throw new Error('down'); } }); console.error = err;
  assert.ok(bare.meet.pick);
  const wide = await createMeet(base, { geocodeImpl, maps: async () => [], search: async ({ primary }) => (primary ? [venue('Backup', 'coffee_shop')] : []) });
  assert.equal(wide.meet.pick.venue.name, 'Backup');
});

test('a place that calls itself upscale is not a $25 night, even listed as moderate', () => {
  const a = { area: PLACES['The Woodlands, TX'], travel: 20, budget: 25, likes: [], areaType: 'suburb' };
  const v = { ...venue('Waterway | Upscale Dining', 'american_restaurant'), kind: 'food' };
  assert.equal(choose([v], a, a, { date: day, time: '18:00' }).none, 'budget');
});

test('a city without its state is asked for the state, for both people', async () => {
  const base = { solo: true, area: 'The Woodlands, TX', travel: 20, budget: 40, likes: [], date: day, time: '18:00' };
  assert.match((await createMeet({ ...base, area: 'Spring' }, deps)).error, /Which state is “Spring” in/);
  assert.match((await createMeet({ ...base, theirArea: 'Spring' }, deps)).error, /leave it empty/);
});

test('one meeting place: the invited person is never asked for a location or budget, and sees both', async () => {
  const asked = [];
  const near = { ...deps, maps: async (q) => { asked.push(q); return maps(q); } };
  const { meet: m } = await createMeet({ oneArea: true, name: 'Wes', area: 'The Woodlands, TX', travel: 20, budget: 25, likes: ['food'], date: day, time: '18:00' }, near);
  assert.deepEqual(meetView(m, 'b').plan, { area: 'The Woodlands, Texas', travel: 20, budget: 25 });
  // Anything they send about a place or budget is ignored.
  assert.equal((await meetAction(m, 'b', { action: 'prefs', name: 'Jo', likes: ['food'], timeOk: true, area: 'Austin, TX', travel: 45, budget: 100 }, near)).ok, true);
  assert.equal(stage(m), 'pick');
  const { lat, lng } = PLACES['The Woodlands, TX'];
  assert.ok(asked.length && asked.every((q) => q.lat === lat && q.lng === lng), 'searches around the place person 1 chose');
  assert.ok(m.pick.est[1] <= 25);
  assert.match(m.pick.why, /it fits the budget/); assert.doesNotMatch(m.pick.why, /both budgets|same trip/);
  // The invited person can still change their mood; the place and budget stay.
  await meetAction(m, 'b', { action: 'prefs', name: 'Jo', likes: ['coffee', 'food'], noBars: true }, near);
  assert.deepEqual([m.people.b.name, m.people.b.noBars, m.people.b.area.label, m.people.b.budget], ['Jo', true, 'The Woodlands, Texas', 25]);
  // When person 1 moves the place or budget, it moves for both, and person 2 keeps their own answers.
  await meetAction(m, 'a', { action: 'prefs', name: 'Wes', area: 'Spring, TX', travel: 30, budget: 40, likes: [] }, near);
  assert.deepEqual(meetView(m, 'b').plan, { area: 'Spring, Texas', travel: 30, budget: 40 });
  assert.deepEqual([m.people.b.name, m.people.b.noBars, m.people.b.likes, m.people.b.budget], ['Jo', true, ['coffee', 'food'], 40]);
  assert.deepEqual(m.accept, { a: false, b: false });
  // A new place with nothing in it says so, not "you’ve seen every place".
  await meetAction(m, 'a', { action: 'prefs', area: 'Austin, TX', travel: 20, budget: 40 }, { ...near, maps: async () => [], search: async () => [] });
  assert.equal(m.none, 'empty');
});

test('links made before one meeting place still ask the invited person, and still keep both sides private', async () => {
  const { meet: m } = await createMeet({ area: 'The Woodlands, TX', travel: 20, budget: 40, date: day, time: '18:00' }, deps);
  assert.equal(meetView(m, 'b').oneArea, false); assert.equal(meetView(m, 'b').plan, null);
  assert.doesNotMatch(JSON.stringify(meetView(m, 'b')), /Woodlands/);
  assert.match((await meetAction(m, 'b', { action: 'prefs', timeOk: true }, deps)).error, /city and state/);
});
