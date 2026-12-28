// Failed dates: fixed automatically once, then the planner's call. No network: the listings and
// the clue writer are stand-ins.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.env.ENGINE_CACHE_DIR = mkdtempSync(path.join(tmpdir(), 'fix-cache-')); // never an older run's listings
process.chdir(mkdtempSync(path.join(tmpdir(), 'fix-test-')));
const { plannerView, coupleView, approve, generate } = await import('../lib/seasons.js');
const { editSeason, revalidate, overrideKind } = await import('../lib/edits.js');
const { claimFix, autoFix, datesToFix } = await import('../lib/fix.js');
const { store } = await import('../lib/store.js');

const realFetch = globalThis.fetch;
// Every kind of place is right there and open late. Anything but a listing search (weather, bonus spots) is offline.
before(() => {
  globalThis.fetch = async (url, init) => {
    if (!String(url).includes('business_listings')) throw new Error('offline');
    const [{ categories: [c], location_coordinate }] = JSON.parse(init.body);
    const [lat, lng] = location_coordinate.split(',').map(Number);
    const items = [{ place_id: c, title: `Test ${c}`, category: c, category_ids: [c], latitude: lat, longitude: lng, rating: { value: 4.7, votes_count: 300 }, work_time: { work_hours: { timetable: open(23) } } }];
    return new Response(JSON.stringify({ tasks: [{ status_code: 20000, result: [{ items }] }] }));
  };
});
after(() => { globalThis.fetch = realFetch; });

const GOOD = '2099-01-03', BAD = '2099-01-10';
const words = { teaser: 'Snow is coming', clue: 'What falls and never breaks?', hint: 'Cold and white', clueAnswer: 'x', keyword: 'MITTEN' };
const challenges = [{ text: 'pose', points: 5 }, { text: 'laugh', points: 3 }];
const open = (close) => Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map((d) => [d, [{ open: { hour: 8, minute: 0 }, close: { hour: close, minute: 0 } }]]));
const day = (date, close) => ({ date, start: '18:00', end: '22:00', template: 'secret-supper', templateName: 'Secret supper', sunset: '17:40', travelLimit: 25,
  slots: [{ role: 'dinner', free: true, candidates: [{ key: 'v1', venueId: `x${date}`, name: 'Secret Bistro', category: 'Cafe', lat: 30, lng: -95, minutesFromHome: 5, outdoor: false, timetable: open(close), flags: [] }] }] });
const draftOf = (date, x = {}) => ({ date, template: 'secret-supper', ...words, challenges, bookingTasks: [], stops: [{ venueId: 'v1', arrive: '18:15', leave: '20:00', whatToDo: 'Have fun' }], ...x });

function season({ mode = 'A', close = 19, bad = {}, ...profile } = {}) {
  const s = { id: 'f1', plannerToken: 'p', coupleToken: 'c', status: 'ready', names: {}, log: [], createdAt: new Date().toISOString(),
    profile: { id: 'f1', mode, theme: 'snow', timezone: 'America/Chicago', label: 'Town', home: { lat: 30, lng: -95 }, travel: { minutes: 25, mode: 'car', farMinutes: 25, farTripsPerMonth: 1 }, budget: 'free', spendOn: [], interests: [], keywords: [], limits: [], vibe: 'playful', spice: 'sweet', keepDates: 2, dates: [GOOD, BAD].map((date) => ({ date, start: '18:00', end: '22:00' })), ...profile },
    shortlist: { version: 'x', dates: [day(GOOD, 23), day(BAD, close)] },
    draft: { title: 'Month', dates: [draftOf(GOOD, { keyword: 'SLEIGH' }), draftOf(BAD, bad)] },
    progress: { opened: false, unlocked: {}, hints: {}, challenges: {}, guesses: [] } };
  return revalidate(s);
}
// Writes a valid plan for whatever dates it is asked about. `spoil` makes every clue give the answer away.
const writer = ({ spoil = false, calls = [] } = {}) => async (_system, messages) => {
  const t = messages[0].content;
  calls.push(t.includes('DATES AND CANDIDATES:') ? 'plan' : 'words');
  const w = spoil ? { ...words, clue: 'It is a mitten' } : words;
  if (!t.includes('DATES AND CANDIDATES:')) return JSON.stringify(w);
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const dates = JSON.parse(t.slice(t.indexOf('DATES AND CANDIDATES:') + 22)).map((d) => {
    let at = 18 * 60 + 5;
    return { date: d.date, template: d.template, ...w, challenges, bookingTasks: [], stops: d.slots.map((s) => { const a = at; at += 50; return { venueId: s.candidates[0].venueId, arrive: hhmm(a), leave: hhmm(a + 45), whatToDo: 'Have fun', optionalSpend: true }; }) };
  });
  return JSON.stringify({ title: 'Month', dates });
};
const fix = async (s, complete) => { await store.put(s); const claim = await claimFix(s); await autoFix(s.id, claim, { complete }); return store.get(s.id); };
const card = (s, date = BAD) => plannerView(s).dates.find((d) => d.date === date);

test('a failed date is planned again by itself, says so while it runs, and says what it fixed', async () => {
  const s = season();
  assert.equal(card(s).ok, false);
  assert.deepEqual(datesToFix(s), [BAD]);
  await store.put(s);
  const claim = await claimFix(s);
  assert.deepEqual(plannerView(s).fixing, [BAD]);
  assert.equal(await claimFix(s), null, 'a second page does not start a second fix');
  assert.match((await editSeason(s, { kind: 'remove', date: BAD })).errors[0], /still fixing/);
  await assert.rejects(approve(s), /still fixing/);
  await autoFix(s.id, claim, { complete: writer() });
  const done = await store.get(s.id);
  assert.equal(card(done).ok, true);
  assert.equal(card(done).fix.outcome, 'fixed');
  assert.match(card(done).fix.why[0], /is open 8:00 AM-7:00 PM on Saturdays/);
  assert.equal(plannerView(done).fixing, null);
  assert.deepEqual(done.draft.dates.find((d) => d.date === GOOD), s.draft.dates[0], 'the other date is untouched');
});

test('when only the words are wrong, the places stay', async () => {
  const calls = [];
  const s = await fix(season({ close: 23, bad: { clue: 'It is a mitten' } }), writer({ calls }));
  assert.equal(card(s).ok, true);
  assert.equal(card(s).stops[0].name, 'Secret Bistro');
  assert.deepEqual(calls, ['words']);
});

test('a fix that fails is not tried forever, and keeps the original plan', async () => {
  for (const complete of [writer({ spoil: true }), async () => { throw new Error('down'); }]) {
    const s = await fix(season(), complete);
    assert.equal(card(s).ok, false);
    assert.equal(card(s).fix.outcome, 'failed');
    assert.equal(card(s).stops[0].name, 'Secret Bistro');
    assert.deepEqual(datesToFix(s), []);
    assert.equal(card(s).canOverride, 'use');
  }
});

test('a fix never lands on a plan that was replaced, and a cut-off one gets one more try', async () => {
  const s = season(); await store.put(s);
  const claim = await claimFix(s);
  const replaced = { ...structuredClone(s), fixing: undefined, title: 'new' };
  await store.put(replaced);
  await autoFix(s.id, claim, { complete: writer() });
  assert.equal(card(await store.get(s.id)).ok, false);
  const cut = season(); cut.fixing = { id: 'z', at: new Date(Date.now() - 6 * 6e4).toISOString(), dates: [BAD] };
  cut.fixes = { [BAD]: { tries: 1 } };
  assert.deepEqual(datesToFix(cut), [BAD]); assert.equal(plannerView(cut).fixing, null);
  cut.fixes[BAD].tries = 2;
  assert.deepEqual(datesToFix(cut), []);
});

test('something saved while a fix runs is kept', async () => {
  const s = season(); await store.put(s);
  const claim = await claimFix(s);
  const slow = writer();
  await autoFix(s.id, claim, { complete: async (...a) => { const x = await store.get(s.id); x.names.partner = 'Sam'; await store.put(x); return slow(...a); } });
  const done = await store.get(s.id);
  assert.equal(done.names.partner, 'Sam'); assert.equal(card(done).ok, true);
});

test('a shared plan is never changed on its own', () => {
  const s = season(); s.status = 'live';
  assert.deepEqual(datesToFix(s), []);
});

test('using a date anyway needs a reason, reaches the partner, and can be undone', async () => {
  const s = season();
  assert.match((await editSeason(s, { kind: 'override', date: BAD, reason: '  ' })).errors[0], /reason/);
  assert.equal((await editSeason(s, { kind: 'override', date: BAD, reason: 'I called, they are open late' })).ok, true);
  assert.equal(card(s).ok, true);
  assert.equal(card(s).override.reason, 'I called, they are open late');
  assert.match(card(s).override.accepted[0], /is open/);
  assert.equal((await editSeason(s, { kind: 'text', date: GOOD, field: 'hint', value: 'colder' })).ok, true);
  assert.equal(card(s).ok, true, 'survives the next check');
  await approve(s); s.progress.opened = true;
  const seen = coupleView(s, { now: new Date() });
  assert.deepEqual(seen.dates.map((d) => d.date), [GOOD, BAD]);
  assert.ok(!JSON.stringify(seen).includes('I called'), 'the reason stays with the planner');
  assert.equal((await editSeason(s, { kind: 'unoverride', date: BAD })).ok, true);
  assert.equal(card(s).ok, false);
});

test('an override covers only what the planner was shown', async () => {
  const s = season();
  await editSeason(s, { kind: 'override', date: BAD, reason: 'They told me it is fine' });
  const r = await editSeason(s, { kind: 'text', date: BAD, field: 'clue', value: 'A MITTEN, obviously' });
  assert.equal(r.ok, false); assert.match(r.errors.join(' '), /gives it away/);
  await editSeason(s, { kind: 'move', date: BAD }, { complete: writer() });
  assert.equal(s.overrides[BAD], undefined, 'a new plan starts clean');
});

test('broken plans and rules about kids cannot be overridden', async () => {
  const broken = season({ bad: { stops: [{ venueId: 'made-up', arrive: '18:15', leave: '20:00', whatToDo: 'x' }] } });
  const kids = season({ close: 23, vibe: 'friends', family: { youngest: 'kids', size: 3 } }); // runs past 9pm
  const talk = season({ close: 23, vibe: 'friends', family: { youngest: 'teens', size: 3 }, bad: { clue: 'Ask a stranger' } });
  for (const s of [broken, kids, talk]) {
    assert.equal(overrideKind(s, BAD), null);
    assert.match((await editSeason(s, { kind: 'override', date: BAD, reason: 'It is fine' })).errors[0], /can’t be skipped/);
  }
});

test('a both-surprised planner is told what failed without places or answers', async () => {
  const s = season({ mode: 'B', bad: { clue: 'It is a mitten at Secret Bistro' } });
  const before = card(s).errors;
  assert.deepEqual(before, ['One of the stops looks closed then.', 'The clue gives too much away.']);
  await editSeason(s, { kind: 'override', date: BAD, reason: 'We like it' });
  assert.ok(!/Bistro|mitten/i.test(JSON.stringify([before, card(s)])));
});

test('a day with no places: the reason buys a longer drive', async () => {
  const s = season();
  s.shortlist.dates[1] = { date: BAD, start: '18:00', end: '22:00', template: null, error: 'Nothing good enough is open near you at that time.' };
  s.draft.dates.pop(); revalidate(s);
  assert.equal(card(s).canOverride, 'farther');
  const r = await editSeason(s, { kind: 'override', date: BAD, reason: 'We like driving' }, { complete: writer() });
  assert.equal(r.ok, true, r.errors?.join());
  assert.equal(s.shortlist.dates[1].travelLimit, 40);
  assert.deepEqual(card(s).override, { reason: 'We like driving', farther: true, accepted: [] });
  // The agreed drive passes the next check, and doesn't use up the month's far trip.
  s.shortlist.dates[1].slots[0].candidates[0].minutesFromHome = 38;
  revalidate(s); assert.equal(card(s).ok, true);
});

test('a plan where nothing passes is shown and fixed, not thrown away', async () => {
  const base = { id: 'f2', plannerToken: 'p2', coupleToken: 'c2', createdAt: new Date().toISOString(), names: {}, log: [], status: 'new', overrides: { [GOOD]: {} }, progress: { opened: false, unlocked: {}, hints: {}, challenges: {}, guesses: [] } };
  let n = 0; const good = writer(), spoil = writer({ spoil: true });
  await store.put({ ...base, profile: { ...season().profile, keepDates: 1, dates: [{ date: GOOD, start: '18:00', end: '22:00' }] } });
  await generate('f2', { complete: async (...a) => { n++; if (n === 1) throw new Error('busy'); return (n <= 3 ? spoil : good)(...a); } });
  const s = await store.get('f2');
  assert.equal(s.status, 'ready'); assert.equal(s.overrides, undefined); assert.equal(s.fixing, undefined);
  assert.equal(card(s, GOOD).ok, true); assert.equal(card(s, GOOD).fix.outcome, 'fixed');
});
