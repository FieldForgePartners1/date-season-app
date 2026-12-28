import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coversWindow, dayName, parseHHMM } from '../src/hours.js';
import { sunsetLocalMinutes } from '../src/sun.js';
import { forbiddenReason } from '../src/rules.js';
import { validateSeason } from '../src/validate.js';

const tt = {
  friday: [{ open: { hour: 17, minute: 0 }, close: { hour: 2, minute: 0 } }], // past midnight
  saturday: [{ open: { hour: 0, minute: 0 }, close: { hour: 0, minute: 0 } }], // 24h
};

test('weekday from ISO date', () => assert.equal(dayName('2027-02-14'), 'sunday'));
test('closing after midnight still covers a late window', () =>
  assert.equal(coversWindow(tt, '2027-02-12', parseHHMM('22:00'), parseHHMM('23:30')).status, 'open'));
test('open-24h day covers anything', () =>
  assert.equal(coversWindow(tt, '2027-02-13', parseHHMM('03:00'), parseHHMM('04:00')).status, 'open'));
test('day missing from a timetable means closed', () =>
  assert.equal(coversWindow(tt, '2027-02-14', 600, 660).status, 'closed'));
test('no timetable at all means unknown, not open', () =>
  assert.equal(coversWindow(null, '2027-02-14', 600, 660).status, 'unknown'));
test('window starting before opening is closed', () =>
  assert.equal(coversWindow(tt, '2027-02-12', parseHHMM('16:30'), parseHHMM('18:00')).status, 'closed'));

test('sunset Houston area in Feb is around 6 PM CST', () => {
  const m = sunsetLocalMinutes(30.17, -95.46, '2027-02-05', -6);
  assert.ok(m > 17 * 60 + 50 && m < 18 * 60 + 15, `got ${m}`);
});

test('drinking venues are screened by name, category and topics', () => {
  assert.ok(forbiddenReason({ name: 'The Blue Lion Pub', category: 'Breakfast restaurant', categoryIds: ['breakfast_restaurant'] }));
  assert.ok(forbiddenReason({ name: 'City Winery', category: 'Live music venue', categoryIds: ['live_music_venue'] }));
  assert.ok(forbiddenReason({ name: 'Wake N Bakery', category: 'Coffee shop', categoryIds: ['coffee_shop'], topics: ['infused drinks'] }));
  assert.equal(forbiddenReason({ name: 'Somisomi', category: 'Dessert shop', categoryIds: ['dessert_shop'], topics: ['taiyaki'] }), null);
});

// Minimal two-stop shortlist for validator tests.
const venue = (key, lat, lng, extra = {}) => ({
  key, venueId: 'id-' + key, name: 'Venue ' + key.toUpperCase() + ' Place', address: 'x', lat, lng,
  minutesFromHome: 5, timetable: { friday: [{ open: { hour: 10, minute: 0 }, close: { hour: 22, minute: 0 } }] },
  hoursThatDay: '10-22', outdoor: false, flags: [], ...extra,
});
const shortlist = { dates: [{ date: '2027-02-05', start: '18:00', end: '22:00', sunset: '18:02', template: 't',
  slots: [{ role: 'a', free: true, candidates: [venue('v1', 30.17, -95.46)] },
          { role: 'b', optionalSpend: true, candidates: [venue('v2', 30.175, -95.465)] }] }] };
const profile = { mode: 'A', travel: { minutes: 25, mode: 'car' } };
const good = { date: '2027-02-05', stops: [
  { venueId: 'v1', arrive: '18:00', leave: '19:00', whatToDo: 'look' },
  { venueId: 'v2', arrive: '19:15', leave: '20:30', whatToDo: 'eat' }],
  teaser: 'something sweet', clue: 'riddle', keyword: 'WORD',
  challenges: [{ text: 'a', points: 3 }, { text: 'b', points: 5 }], bookingTasks: [] };

test('a valid date passes', () => assert.equal(validateSeason(profile, shortlist, { dates: [good] })[0].ok, true));
test('an invented venue fails', () => {
  const bad = structuredClone(good); bad.stops[1].venueId = 'v99';
  assert.match(validateSeason(profile, shortlist, { dates: [bad] })[0].errors.join(), /not a candidate/);
});
test('a stop after closing time fails', () => {
  const bad = structuredClone(good); bad.stops[1].leave = '22:30';
  assert.equal(validateSeason(profile, shortlist, { dates: [bad] })[0].ok, false);
});
test('a teaser naming the venue fails', () => {
  const bad = structuredClone(good); bad.teaser = 'Meet me at Venue V2 Place';
  assert.match(validateSeason(profile, shortlist, { dates: [bad] })[0].errors.join(), /names a venue/);
});
test('alcohol in copy fails, a warm drink does not', () => {
  const bad = structuredClone(good); bad.stops[1].whatToDo = 'order margaritas';
  assert.equal(validateSeason(profile, shortlist, { dates: [bad] })[0].ok, false);
  const ok = structuredClone(good); ok.stops[1].whatToDo = 'grab a warm drink and a shot of espresso';
  assert.equal(validateSeason(profile, shortlist, { dates: [ok] })[0].ok, true);
});
test('mode B with a booking task fails', () => {
  const b = structuredClone(good); b.bookingTasks = ['Reserve a table'];
  assert.equal(validateSeason({ ...profile, mode: 'B' }, shortlist, { dates: [b] })[0].ok, false);
});
test('a skipped date fails', () =>
  assert.match(validateSeason(profile, shortlist, { dates: [] })[0].errors.join(), /skipped/));

// ---- travel allowance, answer leaks, spending choices
import { templatesFor } from '../src/templates.js';

function farShortlist() {
  // Two dates, each with one venue 40+ min from home (beyond a 25-min near limit).
  const mk = (date, key) => ({ date, start: '10:00', end: '14:00', sunset: '18:00', template: 't', travelLimit: 60,
    slots: [{ role: 'a', free: true, candidates: [venue(key, 30.6, -95.46, { minutesFromHome: 45,
      timetable: { saturday: [{ open: { hour: 8, minute: 0 }, close: { hour: 20, minute: 0 } }], sunday: [{ open: { hour: 8, minute: 0 }, close: { hour: 20, minute: 0 } }] } })] }] });
  return { dates: [mk('2027-02-06', 'f1'), mk('2027-02-07', 'f2')] };
}
const farProfile = { mode: 'A', travel: { minutes: 25, farMinutes: 60, farTripsPerMonth: 1, mode: 'car' } };
const farDate = (date, key, kw) => ({ date, stops: [{ venueId: key, arrive: '10:00', leave: '11:00', whatToDo: 'x' }],
  teaser: 't', clue: 'c', hint: 'h', keyword: kw, challenges: [{ text: 'a', points: 3 }, { text: 'b', points: 3 }], bookingTasks: [] });

test('one far trip is allowed, a second needs approval', () => {
  const r = validateSeason(farProfile, farShortlist(), { dates: [farDate('2027-02-06', 'f1', 'ONE'), farDate('2027-02-07', 'f2', 'TWO')] });
  assert.equal(r[0].ok, true);
  assert.match(r[0].warnings.join(), /far trip/);
  assert.equal(r[1].ok, false);
  assert.match(r[1].errors.join(), /approval/);
});

test('the answer leaking into the clue fails', () => {
  const bad = structuredClone(good); bad.clue = 'The answer is WORD, obviously'; bad.hint = 'h';
  assert.match(validateSeason(profile, shortlist, { dates: [bad] })[0].errors.join(), /appears in the teaser or clue/);
});

test('templates needing spending the couple declined are dropped', () => {
  const base = { mode: 'A', budget: 'high', interests: [] };
  const ids = (p) => templatesFor(p).map((t) => t.id);
  assert.ok(ids(base).includes('movie-and-dessert'));
  assert.ok(!ids({ ...base, spendOn: ['restaurants', 'coffee-dessert'] }).includes('movie-and-dessert'));
  assert.ok(!ids({ ...base, spendOn: ['restaurants', 'coffee-dessert'] }).includes('culture-and-coffee'));
  // Optional-spend stops never block a template: a free-only couple still gets the walk-and-treat date.
  assert.ok(ids({ ...base, spendOn: [] }).includes('golden-hour-dessert'));
});

// ---- events
import { fromSeatGeek, fromGoogle, fromTicketmaster, parseGoogleStart, dedupe, eventScreen, kindOf } from '../src/events.js';

test('Google Events dates get the right year, including across New Year', () => {
  assert.deepEqual(parseGoogleStart('Feb 14, 6:45 PM', '2027-02-01'), { date: '2027-02-14', start: '18:45' });
  assert.deepEqual(parseGoogleStart('Jan 3, 12:00 PM', '2026-12-20'), { date: '2027-01-03', start: '12:00' });
  assert.equal(parseGoogleStart('Today', '2027-02-01'), null);
});

test('event kinds map sensibly', () => {
  assert.equal(kindOf('theater classical orchestral'), 'classical');
  assert.equal(kindOf('Candlelight string quartet'), 'classical');
  assert.equal(kindOf('comedy'), 'comedy');
  assert.equal(kindOf('broadway'), 'theater');
  assert.equal(kindOf('mlb'), 'sports');
});

const sg = fromSeatGeek({ id: 1, title: 'Houston Symphony', type: 'orchestral', taxonomies: [{ name: 'classical' }], datetime_local: '2027-02-12T19:30:00', datetime_utc: '2027-02-13T01:30:00', enddatetime_utc: '2027-02-13T03:30:00', venue: { name: 'Jones Hall', address: '615 Louisiana St', city: 'Houston', state: 'TX', latitude: 29.76, longitude: -95.36 }, availability: { lowest_price: 123 }, url: 'u', status: 'normal' });
test('SeatGeek normalises with real duration and price', () => {
  assert.equal(sg.start, '19:30'); assert.equal(sg.durationMin, 120); assert.equal(sg.priceFrom, 123); assert.equal(sg.kind, 'classical');
});

test('Eventbrite events arriving through Google Events are labelled Eventbrite', () => {
  const g = fromGoogle({ title: 'Paint night', start_time: 'Feb 6, 7:00 PM', venue: 'Studio', category: 'Art class', seller: 'eventbrite.com', link: 'x' }, '2027-02-01');
  assert.deepEqual(g.sources, ['eventbrite']);
});

test('the same show from two sources merges, keeping coordinates and the lowest price', () => {
  const tm = fromTicketmaster({ id: 'a', name: 'Houston Symphony', dates: { start: { localDate: '2027-02-12', localTime: '19:30:00' }, status: { code: 'onsale' } }, classifications: [{ segment: { name: 'Music' }, genre: { name: 'Classical' } }], _embedded: { venues: [{ name: 'Jones Hall', location: { latitude: '29.76', longitude: '-95.36' } }] }, priceRanges: [{ min: 99 }], url: 't' });
  const [m] = dedupe([sg, tm]);
  assert.deepEqual(m.sources.sort(), ['seatgeek', 'ticketmaster']);
  assert.equal(m.priceFrom, 99);
});

test('drinking, adult and singles events are screened out', () => {
  const base = { ...sg };
  assert.ok(eventScreen({ ...base, title: 'Drunk Romeo & Juliet' }));
  assert.ok(eventScreen({ ...base, title: 'Singles Meet & Match' }));
  assert.ok(eventScreen({ ...base, venue: { name: "Mahoney's Pub" } }));
  assert.ok(eventScreen({ ...base, timeConfirmed: false }));
  assert.equal(eventScreen(base), null);
});

test('a show stop must arrive before the start, stay to the end and buy tickets', () => {
  const show = venue('v2', 30.175, -95.465, { event: { title: 'Candlelight Valentines', start: '19:30', durationMin: 60, priceFrom: 39, url: 'u' } });
  const sl = structuredClone(shortlist); sl.dates[0].slots[1] = { role: 'show', eventDependent: true, candidates: [show] };
  const ok = structuredClone(good); ok.stops[1] = { venueId: 'v2', arrive: '19:15', leave: '20:30', whatToDo: 'listen' }; ok.bookingTasks = ['Buy 2 tickets'];
  assert.equal(validateSeason(profile, sl, { dates: [ok] })[0].ok, true);
  const late = structuredClone(ok); late.stops[1].arrive = '19:25';
  assert.match(validateSeason(profile, sl, { dates: [late] })[0].errors.join(), /too late/);
  const early = structuredClone(ok); early.stops[1].leave = '20:00';
  assert.match(validateSeason(profile, sl, { dates: [early] })[0].errors.join(), /before the show ends/);
  const noTix = structuredClone(ok); noTix.bookingTasks = [];
  assert.match(validateSeason(profile, sl, { dates: [noTix] })[0].errors.join(), /tickets/);
  const leak = structuredClone(ok); leak.teaser = 'Candlelight awaits';
  assert.match(validateSeason(profile, sl, { dates: [leak] })[0].errors.join(), /gives away the show/);
});

// ---- app pipeline
import { offsetFor } from '../src/tz.js';
import { areaTypeFor } from '../src/places.js';
import { profileFromSignup } from '../src/pipeline.js';

test('time zone offsets follow daylight saving', () => {
  assert.equal(offsetFor('America/Chicago', '2027-01-15'), -6);
  assert.equal(offsetFor('America/Chicago', '2027-07-15'), -5);
  assert.equal(offsetFor('America/Phoenix', '2027-07-15'), -7);
});

test('population decides area type', () => {
  assert.equal(areaTypeFor(11000), 'small-town');
  assert.equal(areaTypeFor(120000), 'suburb');
  assert.equal(areaTypeFor(2700000), 'city');
});

const place = { label: 'Chicago, Illinois', lat: 41.85, lng: -87.65, timezone: 'America/Chicago', areaType: 'city' };
const future = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
test('signup becomes a valid profile', () => {
  const p = profileFromSignup({ mode: 'A', travelMinutes: 20, budget: 'free', spendOn: ['movies'], theme: 'snow', dates: [{ date: future, start: '18:00', end: '22:00' }], keywords: [' maple ', ''] }, place);
  assert.equal(p.timezone, 'America/Chicago');
  assert.deepEqual(p.spendOn, []); // free budget spends on nothing
  assert.deepEqual(p.keywords, ['maple']);
  assert.equal(p.travel.farMinutes, 20);
});

test('signup problems come back in plain English', () => {
  assert.throws(() => profileFromSignup({ mode: 'X', travelMinutes: 200, dates: [{ date: '2020-01-01', start: '18:00', end: '17:00' }] }, null), (e) => e.problems.length >= 4);
});

import { draftSeason } from '../src/pipeline.js';
test('a rejected draft goes back to the AI with the errors, and the fix is kept', async () => {
  const sl = { ...structuredClone(shortlist), version: 'abc' };
  const bad = structuredClone(good); bad.stops[0].venueId = 'v99';
  const replies = [JSON.stringify({ title: 't', dates: [bad] }), `Here you go: ${JSON.stringify({ title: 't', dates: [good] })}`];
  const seen = [];
  const complete = async (_system, messages) => { seen.push(messages.at(-1).content); return replies.shift(); };
  const { draft, results } = await draftSeason({ ...profile, theme: 'snow', home: { label: 'Town' }, interests: [], keywords: [], limits: [] }, sl, complete);
  assert.equal(results[0].ok, true);
  assert.equal(draft.shortlistVersion, 'abc');
  assert.match(seen[1], /v99/); // the second request quoted the validator's error
});

import { geocode as geocodeDirect, forecastFor } from '../src/places.js';
const fakeFetch = (body, seen = []) => async (url) => { seen.push(url); return { ok: true, json: async () => body }; };
test('geocode calls Open-Meteo directly, no Firecrawl key needed', async () => {
  const seen = [];
  const body = { results: [
    { name: 'Springfield', admin1: 'Illinois', country_code: 'US', latitude: 39.8, longitude: -89.6, timezone: 'America/Chicago', population: 114000 },
    { name: 'Springfield', admin1: 'Missouri', country_code: 'US', latitude: 37.2, longitude: -93.3, timezone: 'America/Chicago', population: 170000 },
  ] };
  const p = await geocodeDirect('Springfield, MO', { fetchImpl: fakeFetch(body, seen) });
  assert.match(seen[0], /^https:\/\/geocoding-api\.open-meteo\.com\/v1\/search\?name=Springfield/);
  assert.equal(p.label, 'Springfield, Missouri');
  assert.equal(p.timezone, 'America/Chicago');
});
test('forecast reads Open-Meteo column arrays and marks wet days', async () => {
  const body = { daily: { time: ['2027-01-02', '2027-01-03'], weather_code: [3, 63], temperature_2m_max: [20, 12], temperature_2m_min: [10, 5], precipitation_sum: [0, 8.4] } };
  const out = await forecastFor({ lat: 30, lng: -95 }, ['2027-01-02', '2027-01-03'], 'America/Chicago', { fetchImpl: fakeFetch(body), today: new Date('2026-12-28') });
  assert.deepEqual(out['2027-01-02'], { highF: 68, lowF: 50, rainMm: 0, wet: false, code: 3 });
  assert.equal(out['2027-01-03'].wet, true);
});

test('pickBest keeps 4 of 6, drops unfillable days, spreads weeks', async () => {
  const { pickBest } = await import('../src/pipeline.js');
  const mk = (date, extra = {}) => ({ date, template: 't', slots: [{ candidates: [{}, {}] }], ...extra });
  const sl = { dates: [mk('2027-01-08'), mk('2027-01-09'), { date: '2027-01-10', template: null }, mk('2027-01-15', { slots: [{ candidates: [{ show: {} }] }] }), mk('2027-01-22'), mk('2027-01-29', { needsApproval: true })] };
  const out = pickBest(sl, 4);
  assert.equal(out.dates.length, 4);
  assert.ok(!out.dates.some((d) => d.date === '2027-01-10'));
  assert.ok(out.dates.some((d) => d.date === '2027-01-15'), 'the day with a show is kept');
  assert.equal(out.spareDates.length, 2);
  assert.equal(pickBest({ dates: sl.dates.slice(0, 3) }, 4).dates.length, 3, 'four or fewer: untouched');
  assert.equal(pickBest(sl).dates.length, 2, 'default plan keeps 2: the subscription is 2 dates a month');
});

test('kindOf groups art benches together', async () => {
  const { kindOf } = await import('../src/bonus.js');
  assert.equal(kindOf({ name: 'Proud Souls - Art Bench' }), 'bench');
  assert.equal(kindOf({ name: 'Water Dragon', category: 'Sculpture' }), 'Sculpture');
});

test('at-home dates: candlelit is never for friends, and home stops need no search', async () => {
  const { templatesFor, HOME_TEMPLATES, TEMPLATES } = await import('../src/templates.js');
  const base = { mode: 'A', budget: 'mid', interests: ['food', 'romance'], spendOn: null };
  const ids = (p) => templatesFor(p).map((t) => t.id);
  assert.ok(ids({ ...base, vibe: 'romantic' }).includes('candlelit-at-home'));
  assert.ok(!ids({ ...base, vibe: 'friends' }).includes('candlelit-at-home'));
  assert.ok(ids({ ...base, vibe: 'friends' }).includes('cook-for-each-other'));
  assert.deepEqual([...HOME_TEMPLATES].sort(), ['candlelit-at-home', 'cook-for-each-other']);
  for (const t of TEMPLATES.filter((x) => x.atHome)) assert.ok(t.slots.some((s) => s.home && s.free), `${t.id} has a free home stop`);
  assert.ok(ids({ ...base, mode: 'B', vibe: 'romantic' }).includes('candlelit-at-home'), 'works in both-surprised mode');
});
test('a place needs its state (or a ZIP), and never lands in another state', async () => {
  const { parsePlace, needsState } = await import('../src/places.js');
  for (const q of ['Spring, TX', 'Spring,TX', 'Spring TX', 'spring tx', 'Spring, Texas', 'spring texas', 'Spring, TX 77380', 'Spring, T.X.', 'Spring, TX, USA']) assert.deepEqual({ ...parsePlace(q), name: parsePlace(q).name.toLowerCase() }, { name: 'spring', state: 'Texas' }, q);
  assert.deepEqual(parsePlace('77380-1234'), { zip: '77380' });
  assert.deepEqual(parsePlace('Washington DC'), { name: 'Washington', state: 'District of Columbia' });
  assert.deepEqual(parsePlace('Charleston West Virginia'), { name: 'Charleston', state: 'West Virginia' });
  assert.deepEqual(parsePlace('New York, NY'), { name: 'New York', state: 'New York' });
  for (const q of ['Spring', 'New York', 'Kansas City', 'Spring, ZZ', '']) assert.equal(needsState(q), true, q);
  const us = (name, admin1, population) => ({ name, admin1, population, country_code: 'US', latitude: 1, longitude: 1, timezone: 'America/Chicago' });
  const results = [us('Springfield', 'Missouri', 170000), us('Spring', 'Texas', 54000), us('Spring', 'Texas', 90), us('Foley', 'Minnesota', 2600), us('Hilton Head Island', 'South Carolina', 39000),
    us('Palmyra', 'Missouri', 3600), { ...us('Saint Louis Zoo', 'Missouri', 0), feature_code: 'ZOO' }, us('Saint Louis Park', 'Missouri', 50000), us('St. Louis', 'Missouri', 300000), us('New York', 'New York', 8000000), us('Washington D.C.', 'District of Columbia', 600000)];
  const at = (q) => geocodeDirect(q, { fetchImpl: fakeFetch({ results }) });
  assert.equal((await at('Spring TX')).population, 54000);
  assert.equal(await at('Spring'), null);
  const spring = results.filter((r) => /^Spring|Palmyra/.test(r.name)); // what a search for "Spring" returns
  assert.equal(await geocodeDirect('Spring, MO', { fetchImpl: fakeFetch({ results: spring }) }), null, 'not Springfield, and not Palmyra, once called Spring something');
  assert.equal((await at('Saint Louis, MO')).label, 'St. Louis, Missouri');
  assert.equal((await at('NYC, NY')).label, 'New York, New York');
  assert.equal((await at('Washington DC')).label, 'Washington D.C., District of Columbia');
  assert.equal(await at('Foley, WA'), null, 'not Minnesota');
  assert.equal((await at('Hilton Head, SC')).label, 'Hilton Head Island, South Carolina');
});

// ---- family plans
const FAMILY_BASE = { mode: 'A', budget: 'high', travelMinutes: 25, vibe: 'romantic', spice: 'flirty', interests: ['food'], spendOn: ['restaurants', 'coffee-dessert', 'drinks', 'wellness', 'activities', 'active', 'classes', 'shows', 'movies', 'museums', 'attractions'],
  dates: [{ date: '2099-05-02', start: '13:00', end: '17:30' }] };
const TOWN = { lat: 30, lng: -95, label: 'X', timezone: 'America/Chicago' };

test('family: platonic whatever was asked, and no drinks or spa with anyone under 18', async () => {
  const { profileFromSignup } = await import('../src/pipeline.js');
  const p = (youngest, extra = {}) => profileFromSignup({ ...FAMILY_BASE, family: { youngest }, familySize: 3, ...extra }, TOWN);
  for (const y of ['adults', 'teens', 'kids', 'little']) { assert.equal(p(y).vibe, 'friends'); assert.equal(p(y).spice, 'sweet'); assert.deepEqual(p(y).family, { youngest: y, size: 3 }); }
  assert.ok(p('adults').spendOn.includes('drinks'));
  for (const y of ['teens', 'kids', 'little']) assert.ok(!p(y).spendOn.some((s) => ['drinks', 'wellness'].includes(s)), y);
  assert.throws(() => p('toString'), /youngest/);
  assert.throws(() => p(undefined), /youngest/);
  assert.throws(() => p('kids', { mode: 'B' }), /adult sees the plan first/);
  assert.equal(p('adults', { mode: 'B' }).mode, 'B');
  assert.equal(profileFromSignup(FAMILY_BASE, TOWN).family, undefined);
});

test('family: plans end in time for the youngest', async () => {
  const { profileFromSignup } = await import('../src/pipeline.js');
  const p = (youngest, end) => () => profileFromSignup({ ...FAMILY_BASE, family: { youngest }, dates: [{ date: '2099-05-02', start: '17:00', end }] }, TOWN);
  assert.throws(p('little', '19:45'), /7:30pm/); assert.doesNotThrow(p('little', '19:30'));
  assert.throws(p('kids', '22:00'), /9pm/); assert.doesNotThrow(p('kids', '21:00'));
  assert.throws(p('teens', '23:00'), /10:30pm/); assert.doesNotThrow(p('adults', '23:00'));
});

test('family: recipes suit the youngest, and family recipes stay with families', () => {
  const all = { mode: 'A', budget: 'high', interests: [], vibe: 'friends', spendOn: FAMILY_BASE.spendOn };
  const of = (youngest, size = 3, extra = {}) => templatesFor({ ...all, ...extra, ...(youngest ? { family: { youngest, size } } : {}) });
  const cats = (ts) => ts.flatMap((t) => t.slots.flatMap((s) => s.categories ?? []));
  const ids = (ts) => ts.map((t) => t.id);
  assert.ok(!ids(of(null)).includes('animals-and-ice-cream'));
  for (const y of ['teens', 'kids', 'little']) {
    const c = cats(of(y, 3, { spendOn: null }));
    for (const bad of ['cocktail_bar', 'brewery', 'pool_hall', 'comedy_club', 'jazz_club', 'live_music_venue', 'day_spa', 'winery']) assert.ok(!c.includes(bad), `${y}: ${bad}`);
    assert.ok(ids(of(y)).includes('animals-and-ice-cream'));
    assert.ok(!of(y).some((t) => t.slots.some((s) => /loser/.test(s.role))), 'nobody makes a child buy dinner');
  }
  assert.ok(of('teens').some((t) => t.slots.some((s) => s.events)));
  assert.ok(!of('kids').some((t) => t.slots.some((s) => s.events)));
  for (const bad of ['escape-then-dinner', 'movie-and-dessert', 'make-something', 'whole-day-together']) assert.ok(!ids(of('little')).includes(bad), bad);
  // Five people on $50 to $120: no recipe written for that much per couple.
  assert.ok(!ids(of('kids', 5, { budget: 'mid' })).includes('animals-and-ice-cream'));
  assert.ok(ids(of('kids', 5, { budget: 'mid' })).includes('play-and-pizza'));
  // Every budget still has something to do.
  for (const y of ['adults', 'teens', 'kids', 'little']) for (const budget of ['free', 'low', 'mid', 'high']) assert.ok(of(y, 6, { budget, spendOn: budget === 'free' ? [] : all.spendOn }).length >= 3, `${y} ${budget}`);
});

test('family: copy that sends kids to strangers, or runs late, fails the checks', () => {
  const p = { ...profile, vibe: 'friends', family: { youngest: 'kids', size: 3 } };
  const run = (prof, change, end) => { const d = structuredClone(good); change?.(d); const sl = structuredClone(shortlist); if (end) sl.dates[0].end = end; return validateSeason(prof, sl, { dates: [d] })[0].errors.join(); };
  assert.equal(run(p, null, '21:00'), '');
  assert.match(run(p, (d) => { d.stops[1].whatToDo = 'Ask a stranger for a joke'; }), /stranger/);
  assert.equal(run({ ...p, family: { youngest: 'adults', size: 3 } }, (d) => { d.stops[1].whatToDo = 'Ask a stranger for a joke'; }), '');
  assert.match(run(p, null, '22:00'), /too late for the youngest/);
  assert.match(run(p, (d) => { d.stops[1].whatToDo = 'A romantic toast'; }), /romantic/);
});

test('family: the clue writer is told who is coming, and that the budget covers everyone', async () => {
  const { userMessage } = await import('../src/prompt.js');
  const msg = userMessage({ theme: 'snow', mode: 'A', vibe: 'friends', budget: 'mid', interests: [], limits: [], home: { label: 'X' }, party: { kind: 'group', size: 4 }, family: { youngest: 'little', size: 4 } }, { dates: [] });
  assert.match(msg, /"family":\{"size":4,"youngest":"little","budgetIs":"total for the whole family"\}/);
  assert.ok(!msg.includes('per person'));
});

test('taste: liked recipes lead, similar ones move up, disliked come last, unrated repeats wait', () => {
  const p = { mode: 'A', budget: 'mid', interests: ['food', 'outdoors', 'romance'], vibe: 'romantic' };
  const names = (x) => templatesFor({ ...p, ...x }).map((t) => t.name);
  const plain = names({});
  assert.equal(names({ moreOf: ['Culture hour and coffee'] })[0], 'Culture hour and coffee');
  const similar = 'Game night out', near = 'Friendly rivalry, then the loser buys the drinks';
  assert.ok(names({ moreOf: [similar] }).indexOf(near) < plain.indexOf(near));
  assert.equal(names({ lessOf: [plain[0]] }).at(-1), plain[0]);
  assert.notEqual(names({ did: [plain[0]] })[0], plain[0]);
  // Two they liked: the one done longest ago comes first.
  assert.deepEqual(names({ moreOf: ['Game night out', 'Culture hour and coffee'], did: ['Culture hour and coffee', 'Game night out'] }).slice(0, 2), ['Culture hour and coffee', 'Game night out']);
  // Liking something never gets past what they'll pay for or who it's for.
  assert.ok(!names({ vibe: 'friends', moreOf: ['Candlelit dinner at home'] }).includes('Candlelit dinner at home'));
  assert.deepEqual(names({ moreOf: ['A recipe we renamed'] }), plain);
});

test('taste: a liked day survives the pick, and the AI is told where they have been', async () => {
  const { pickBest } = await import('../src/pipeline.js');
  const { userMessage } = await import('../src/prompt.js');
  const day = (date, x = {}) => ({ date, template: 't', slots: [{ role: 'r', candidates: [{ key: 'v1', name: 'N', visited: true }, { key: 'v2', name: 'M' }] }], ...x });
  const kept = pickBest({ dates: [day('2027-02-01', { disliked: true }), day('2027-02-08'), day('2027-02-15', { liked: true })] }, 2);
  assert.deepEqual(kept.dates.map((d) => d.date), ['2027-02-08', '2027-02-15']);
  const msg = userMessage({ mode: 'A', theme: 'snow', home: { label: 'X' }, been: ['secret-venue-id'] }, kept);
  assert.equal(msg.match(/beenBefore/g).length, 2);
  assert.ok(!msg.includes('secret-venue-id'));
});

test('days offered beyond the plan size are never shown as failed dates', async () => {
  const { pickBest } = await import('../src/pipeline.js');
  const full = (date) => ({ date, template: 't', slots: [] }), empty = (date) => ({ date, template: null, error: 'x' });
  const one = pickBest({ dates: [full('2027-01-10'), empty('2027-01-17'), empty('2027-01-24'), empty('2027-01-31')] }, 1);
  assert.deepEqual(one.dates.map((d) => d.date), ['2027-01-10']);
  assert.equal(one.spareDates.length, 3);
  const two = pickBest({ dates: [empty('2027-01-10'), full('2027-01-17'), empty('2027-01-24')] }, 2);
  assert.deepEqual(two.dates.map((d) => d.date), ['2027-01-10', '2027-01-17'], 'they are owed two, so one gap still shows');
});

// Listings served from a stand-in for the places search: `open` maps a category to the hour it closes.
async function shortlistWith(open, profile) {
  const { buildShortlist } = await import('../src/shortlist.js');
  const real = globalThis.fetch;
  globalThis.fetch = async (_url, { body }) => {
    const [{ categories: [c], location_coordinate }] = JSON.parse(body);
    const [lat, lng] = location_coordinate.split(',').map(Number);
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const timetable = Object.fromEntries(days.map((d) => [d, [{ open: { hour: 10, minute: 0 }, close: { hour: open[c], minute: 0 } }]]));
    const items = open[c] ? [{ place_id: c, title: `Test ${c}${c === 'pet_store' ? ' aquarium' : ''}`, category: c, category_ids: [c], latitude: lat, longitude: lng, rating: { value: 4.7, votes_count: 300 }, work_time: { work_hours: { timetable } } }] : [];
    return new Response(JSON.stringify({ tasks: [{ status_code: 20000, result: [{ items }] }] }));
  };
  try { return await buildShortlist(profile); } finally { globalThis.fetch = real; }
}
const sundays = ['2027-01-10', '2027-01-17', '2027-01-24', '2027-01-31'].map((date) => ({ date, start: '18:00', end: '22:00' }));
// Listings are cached on disk by place, so each run uses its own spot and never reads an older run's answers.
const nudge = Math.random() / 10;
const freeSurprise = (lat) => ({ id: 'x', areaType: 'suburb', home: { lat: lat + nudge, lng: -95.4, label: 'Test' }, timezone: 'America/Chicago', travel: { minutes: 25, mode: 'car' }, mode: 'B', budget: 'free', spendOn: [], interests: ['food', 'outdoors', 'romance'], vibe: 'playful', dates: sundays });

test('a free, both-surprised plan of four winter Sunday evenings is filled, home first and only once', async () => {
  const sl = await shortlistWith({ supermarket: 22, furniture_store: 20, book_store: 19, pet_store: 20, dessert_shop: 21, park: 23 }, freeSurprise(30.1));
  assert.ok(sl.dates.every((d) => d.template), JSON.stringify(sl.dates.map((d) => d.error)));
  assert.equal(sl.dates.filter((d) => /cook|candlelit/.test(d.template)).length, 1, sl.dates.map((d) => d.template).join());
});

test('a second, different at-home date comes after fresh outings and before a repeat', async () => {
  const sl = await shortlistWith({ supermarket: 22, department_store: 21, dessert_shop: 21, diner: 22 }, freeSurprise(33.1));
  assert.deepEqual(sl.dates.map((d) => d.template), ['cook-for-each-other', 'style-each-other', 'candlelit-at-home', 'style-each-other']);
});

test('at-home dates fill the month when nothing else is open', async () => {
  const sl = await shortlistWith({ supermarket: 22, bakery: 21 }, freeSurprise(31.1));
  assert.ok(sl.dates.every((d) => /cook|candlelit/.test(d.template)));
});

test('a day with no places does not send the draft back for a rewrite', async () => {
  const { draftSeason } = await import('../src/pipeline.js');
  let calls = 0;
  const sl = { version: 'v', dates: [{ date: '2027-01-17', start: '18:00', end: '22:00', template: null, error: 'x' }] };
  const { results } = await draftSeason({ ...freeSurprise(30.1), theme: 'snow' }, sl, async () => { calls++; return '{"dates":[]}'; });
  assert.equal(calls, 1);
  assert.equal(results[0].ok, false);
});

test('a month of free winter evenings is four different kinds of date', async () => {
  const open = { supermarket: 22, furniture_store: 20, book_store: 19, pet_store: 20, public_library: 20, department_store: 21, toy_store: 20, music_store: 19, dessert_shop: 21, coffee_shop: 21, diner: 22 };
  const sl = await shortlistWith(open, freeSurprise(32.1));
  assert.equal(new Set(sl.dates.map((d) => d.template)).size, 4);
});

test('meeting the animals needs a store that has some, not a dog bakery', async () => {
  const { TEMPLATES } = await import('../src/templates.js');
  const { needs } = TEMPLATES.find((t) => t.id === 'name-the-animals').slots[0];
  for (const yes of ['Petco', 'Awesome Axolotls', 'Paws fish tanks']) assert.ok(needs.test(yes), yes);
  for (const no of ['Idaho Barkery dog treats', 'Woof Gang grooming']) assert.ok(!needs.test(no), no);
});

test('standby evenings come after every other recipe, unless they were liked', async () => {
  const { templatesFor } = await import('../src/templates.js');
  const p = { mode: 'A', budget: 'mid', vibe: 'romantic', spendOn: null, interests: ['shopping', 'games', 'puzzles', 'arts', 'learning'] };
  const list = templatesFor(p);
  const first = list.findIndex((t) => t.standby);
  assert.ok(first > 0 && list.slice(first).every((t) => t.standby));
  assert.equal(templatesFor({ ...p, moreOf: ['Library treasure hunt, then something warm'] })[0].id, 'library-hunt');
});

// ---------- themes: weather and places ----------
test('warm or cold is the forecast when there is one, else a fair guess from place and month', async () => {
  const { airFor } = await import('../src/climate.js');
  const at = { houston: [29.8, -95.4], savannah: [32.1, -81.1], minneapolis: [45, -93.3], nyc: [40.7, -74], sf: [37.8, -122.4], miami: [25.8, -80.2], denver: [39.7, -105], anchorage: [61.2, -149.9], seattle: [47.6, -122.3], honolulu: [21.3, -157.9] };
  const air = (town, date, weather) => airFor({ lat: at[town][0], lng: at[town][1] }, { date, ...(weather ? { weather } : {}) });
  for (const t of ['houston', 'savannah', 'minneapolis', 'nyc', 'miami', 'denver', 'honolulu']) assert.equal(air(t, '2027-07-17'), 'warm', t);
  for (const t of ['minneapolis', 'nyc', 'denver', 'anchorage']) assert.equal(air(t, '2027-01-16'), 'cold', t);
  for (const t of ['houston', 'savannah', 'sf']) assert.equal(air(t, '2027-01-16'), 'mild', t);
  for (const t of ['sf', 'seattle', 'anchorage']) assert.equal(air(t, '2027-07-17'), 'mild', t);
  assert.notEqual(air('miami', '2027-01-16'), 'cold');
  assert.equal(air('houston', '2027-01-16', { highF: 34 }), 'cold');
  assert.equal(air('minneapolis', '2027-07-17', { highF: 60 }), 'mild');
  assert.equal(airFor({}, { date: '2027-07-17' }), 'mild');
});

test('every theme plays on warm and cold days, and no theme brings winter to a hot one', async () => {
  const { THEMES, themeTwist } = await import('../src/themes.js');
  const { TEMPLATES } = await import('../src/templates.js');
  const { userMessage } = await import('../src/prompt.js');
  const ids = new Set(TEMPLATES.map((t) => t.id));
  for (const [id, t] of Object.entries(THEMES)) {
    assert.ok(themeTwist(id, 'warm') && themeTwist(id, 'cold') && themeTwist(id, 'warm') !== themeTwist(id, 'cold'), id);
    assert.equal(themeTwist(id, 'mild'), null);
    for (const p of [t.places, t.places.warm, t.places.cold].filter(Boolean)) for (const r of p.recipes) assert.ok(ids.has(r), `${id}: ${r}`);
    assert.doesNotMatch(JSON.stringify([t.voice, t.motifs, t.play, t.clues]), /mitten|cocoa|warm hands|christmas|holiday/i, id);
  }
  const msg = (air) => userMessage({ theme: 'snow', mode: 'A', home: { label: 'X' } }, { dates: [{ date: '2027-07-17', air, template: 't', slots: [{ role: 'r', candidates: [{ key: 'v1', name: 'A', suits: true }, { key: 'v2', name: 'B' }] }, { role: 'r', candidates: [{ key: 'v3', name: 'C', suits: true }] }] }] });
  assert.match(msg('warm'), /wrong season/); assert.doesNotMatch(msg('mild'), /themeThatDay/); assert.doesNotMatch(msg(undefined), /themeThatDay/);
  assert.equal(msg('warm').match(/suitsTheme/g).length, 1, 'said only where it tells the choices apart');
});

test('a theme changes which recipe leads, after what they like, will pay for and said they want more of', () => {
  const p = { mode: 'A', budget: 'mid', interests: ['food', 'outdoors', 'romance'], vibe: 'romantic', spendOn: null };
  const order = (x, air) => templatesFor({ ...p, ...x }, air).map((t) => t.id);
  const none = order({});
  for (const theme of ['valentines', 'snow', 'leprechaun', 'jester']) {
    // The same recipes, only in another order. The one snow-only recipe is the exception.
    assert.deepEqual(order({ theme }).filter((id) => id !== 'ice-then-sweet').sort(), [...none].sort(), theme);
    assert.equal(order({ theme }).includes('ice-then-sweet'), theme === 'snow');
    const list = templatesFor({ ...p, theme }); const first = list.findIndex((t) => t.standby);
    assert.ok(list.slice(first).every((t) => t.standby), theme);
    assert.equal(order({ theme, moreOf: ['Culture hour and coffee'] })[0], 'culture-and-coffee', theme);
  }
  assert.ok(order({ theme: 'jester' }).indexOf('dinner-and-a-show') < none.indexOf('dinner-and-a-show'));
  assert.notDeepEqual(order({ theme: 'snow' }, 'warm'), order({ theme: 'snow' }, 'cold'));
  assert.ok(!order({ theme: 'snow', spendOn: ['restaurants'] }).includes('ice-then-sweet'), 'not paid for unless they ticked it');
  assert.ok(!order({ theme: 'snow', mode: 'B' }).includes('ice-then-sweet'));
});

test('a small town with nothing for the theme gets the same date as with no theme', async () => {
  const open = { supermarket: 22, book_store: 19, dessert_shop: 21, diner: 22 };
  const run = async (theme) => (await shortlistWith(open, { ...freeSurprise(34.1), ...(theme ? { theme } : {}), areaType: 'small-town' })).dates;
  const plain = await run();
  assert.ok(plain.every((d) => d.template));
  for (const theme of ['valentines', 'snow', 'leprechaun', 'jester']) {
    const dates = await run(theme);
    assert.ok(dates.every((d) => d.template && d.slots.every((s) => s.candidates.length)), theme);
    assert.ok(dates.every((d) => d.air), theme);
  }
});

test('a place that suits the theme wins between two good ones, not over a far better one', async () => {
  const { suitsTheme, PLACE_NUDGE } = await import('../src/nudge.js');
  const v = (name, topics = [], categoryIds = ['dessert_shop']) => ({ name, topics, categoryIds });
  assert.ok(suitsTheme(v('Pelican Snow Cones'), 'snow', 'warm') && suitsTheme(v('X', ['hot chocolate']), 'snow', 'cold'));
  assert.ok(!suitsTheme(v('X', ['hot chocolate']), 'snow', 'warm') && !suitsTheme(v('X', ['shaved ice']), 'snow', 'cold'));
  assert.ok(!suitsTheme(v('Any Diner'), 'jester', 'mild') && !suitsTheme(v('Any'), undefined, 'warm'));
  const score = (r, n) => (r - 4) * Math.log10(n + 1);
  assert.ok(score(4.6, 500) + PLACE_NUDGE > score(4.7, 600) && score(4.3, 60) + PLACE_NUDGE < score(4.8, 900));
});

test('an answer they have had gets a new puzzle for that date, and a repeat beats a missing date', async () => {
  const { draftSeason } = await import('../src/pipeline.js');
  const p = { ...profile, id: 'p', theme: 'snow', home: { label: 'X' }, interests: [], limits: [], hadAnswers: ['WORDS', 'LETTER'] };
  const plan = JSON.stringify({ title: 'T', opener: { teaser: 'o', keyword: 'LETTER' }, dates: [{ ...good, hint: 'h' }] });
  const run = async (...replies) => { const asked = []; const r = await draftSeason(p, shortlist, async (_s, m) => { asked.push(m.at(-1).content); return replies[Math.min(asked.length, replies.length) - 1]; }); return { ...r, asked }; };
  const fresh = (keyword, x = {}) => JSON.stringify({ puzzles: [{ for: 'opener', teaser: 'new', keyword: 'COCOA' }, { for: good.date, teaser: 'new', clue: 'new riddle', hint: 'h', clueAnswer: keyword, keyword, ...x }] });

  const ok = await run(plan, fresh('LANTERN'));
  assert.equal(ok.draft.dates[0].keyword, 'LANTERN');
  assert.equal(ok.draft.opener.keyword, 'COCOA');
  assert.deepEqual(ok.draft.dates[0].stops, good.stops);
  assert.ok(ok.results[0].ok);
  assert.match(ok.asked[0], /answersAlreadyHad/);
  assert.equal(ok.asked.length, 2);

  // Still a repeat, or a puzzle that breaks a rule, or no usable reply: the plan keeps its working date.
  for (const bad of [fresh('WORD'), fresh('LANTERN', { clue: 'the lantern' }), 'sorry']) {
    const r = await run(plan, bad);
    assert.equal(r.draft.dates[0].keyword, 'WORD');
    assert.ok(r.results[0].ok);
    assert.equal(r.asked.length, 3);
  }
  assert.equal((await run(plan.replace('WORD', 'NEWISH').replace('LETTER', 'SNOWY'))).asked.length, 1, 'nothing repeated, nothing asked');
});

test('a new plan is a different kind of date from last time, until there is no other kind', async () => {
  const names = (sl) => sl.dates.map((d) => d.templateName);
  const open = { park: 23, dessert_shop: 23, book_store: 23, coffee_shop: 23, supermarket: 23, pet_store: 23, toy_store: 23, department_store: 23, diner: 23 };
  const first = names(await shortlistWith(open, freeSurprise(47.1)));
  const lastKinds = first.slice(0, 2);
  const next = names(await shortlistWith(open, { ...freeSurprise(47.1), lastKinds }));
  assert.ok(!lastKinds.includes(next[0]) && !lastKinds.includes(next[1]), `${lastKinds} | ${next}`);
  // One they liked still leads, and a town with one kind of date gives that one again.
  assert.ok(names(await shortlistWith(open, { ...freeSurprise(47.1), lastKinds, moreOf: [lastKinds[0]] })).includes(lastKinds[0]));
  const tiny = await shortlistWith({ park: 23, dessert_shop: 23 }, { ...freeSurprise(48.1), vibe: 'friends', dates: ['2027-06-06', '2027-06-13'].map((date) => ({ date, start: '17:00', end: '21:00' })), lastKinds: ['Golden hour and dessert'] });
  assert.ok(tiny.dates.every((d) => d.templateName === 'Golden hour and dessert'), JSON.stringify(names(tiny)));
});

test('a second whole day is another whole day, not a short evening', async () => {
  const cats = Object.fromEntries(['zoo', 'aquarium', 'american_restaurant', 'park', 'garden', 'dessert_shop', 'coffee_shop', 'book_store', 'museum', 'bakery', 'ice_cream_shop'].map((c) => [c, 23]));
  const p = { ...freeSurprise(46.1), mode: 'A', budget: 'mid', spendOn: null, dates: [{ date: '2027-05-15', start: '10:00', end: '19:00' }] };
  const { TEMPLATES } = await import('../src/templates.js');
  const full = (d) => TEMPLATES.find((t) => t.id === d.template)?.fullDay;
  const [a] = (await shortlistWith(cats, p)).dates;
  const [b] = (await shortlistWith(cats, { ...p, lastKinds: [a.templateName] })).dates;
  assert.ok(full(a) && full(b) && a.template !== b.template, `${a.template} ${b.template}`);
  const [c] = (await shortlistWith(cats, { ...p, lastKinds: TEMPLATES.filter((t) => t.fullDay).map((t) => t.name) })).dates;
  assert.ok(full(c), c.template);
});
