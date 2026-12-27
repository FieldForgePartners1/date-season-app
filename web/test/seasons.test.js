// Run from a temp folder so the file store writes there, not into the real .data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.chdir(mkdtempSync(path.join(tmpdir(), 'season-test-')));
const { coupleView, plannerView, tryUnlock, useHint, toggleChallenge, points, previewGuess } = await import('../lib/seasons.js');
const { scheduleFor } = await import('../lib/schedule.js');
const { store } = await import('../lib/store.js');

function season(mode = 'A') {
  return {
    id: 't1', plannerToken: 'p', coupleToken: 'c', status: 'live', names: {}, log: [],
    profile: { mode, theme: 'snow', timezone: 'America/Chicago', label: 'Town' },
    shortlist: { version: 'x', dates: [{ date: '2027-01-02', start: '18:00', end: '22:00', templateName: 'T' }, { date: '2027-01-09', start: '18:00', end: '22:00' }] },
    draft: {
      title: 'Season', opener: { teaser: 'Open me', keyword: 'MITTENS' },
      dates: [
        { date: '2027-01-02', teaser: 'tease', clue: 'DIAL POOR', hint: 'camera', keyword: 'POLAROID', challenges: [{ text: 'kiss', points: 5 }], bookingTasks: ['Book Secret Bistro'] },
        { date: '2027-01-09', teaser: 'tease2', clue: 'c2', hint: 'h2', keyword: 'LANTERN', challenges: [] },
      ],
      finale: { text: 'The end', nextSeasonTeaser: 'More' },
    },
    results: [
      { date: '2027-01-02', ok: true, errors: [], warnings: [], stops: [{ name: 'Secret Bistro', address: '1 Main', arrive: '18:00', leave: '19:00', whatToDo: 'eat' }] },
      { date: '2027-01-09', ok: false, errors: ['closed'], warnings: [], stops: [] },
    ],
    progress: { opened: false, unlocked: {}, hints: {}, challenges: {}, guesses: [] },
  };
}
const before = new Date('2027-01-02T12:59:00Z'); // 6:59am Chicago
const after = new Date('2027-01-02T13:01:00Z');  // 7:01am Chicago

test('the couple never receives answers, venues or booking tasks before unlocking', () => {
  const s = season(); s.progress.opened = true;
  const text = JSON.stringify(coupleView(s, { now: after }));
  for (const secret of ['POLAROID', 'MITTENS', 'Secret Bistro', 'Book Secret']) assert.ok(!text.includes(secret), secret);
  assert.ok(text.includes('DIAL POOR')); // clue is open after 7am
  assert.ok(!JSON.stringify(coupleView(s, { now: before })).includes('DIAL POOR')); // not before
});

test('failed dates are never shown to the couple', () => {
  const s = season(); s.progress.opened = true;
  assert.deepEqual(coupleView(s, { now: after }).dates.map((d) => d.date), ['2027-01-02']);
});

test('a date cannot be unlocked before 7am on the day, even with the right word', async () => {
  const s = season(); await store.put(s);
  assert.equal((await tryUnlock(s, '2027-01-02', 'polaroid', before)).reason, 'not-open');
  assert.equal((await tryUnlock(s, '2027-01-02', 'Pola-roid!', after)).ok, true); // case and punctuation forgiven
  const v = coupleView(s, { now: after });
  assert.equal(v.dates[0].stops[0].name, 'Secret Bistro');
  assert.ok(!JSON.stringify(v).includes('Book Secret')); // booking tasks stay with the planner
});

test('guesses are rate limited', async () => {
  const s = season(); await store.put(s);
  let last;
  for (let i = 0; i < 31; i++) last = await tryUnlock(s, 'opener', `wrong${i}`, after);
  assert.equal(last.reason, 'slow-down');
  assert.equal((await tryUnlock(s, 'opener', 'MITTENS', after)).reason, 'slow-down'); // even the right one, until the hour passes
});

test('points: unlock +10, hint -2, challenges add their value', async () => {
  const s = season(); await store.put(s);
  await useHint(s, '2027-01-02', after);
  await tryUnlock(s, '2027-01-02', 'POLAROID', after);
  await toggleChallenge(s, '2027-01-02', 0);
  assert.equal(points(s), 10 - 2 + 5);
  assert.equal(await toggleChallenge(s, '2027-01-09', 0), false); // failed date
});

test('finale appears only when every date is opened', async () => {
  const s = season(); s.progress.opened = true;
  assert.equal(coupleView(s, { now: after }).finale, null);
  s.progress.unlocked['2027-01-02'] = 'x';
  assert.equal(coupleView(s, { now: after }).finale.text, 'The end');
});

test('mode B planner view hides answers and venues: both are surprised', () => {
  const v = JSON.stringify(plannerView(season('B')));
  for (const secret of ['POLAROID', 'MITTENS', 'Secret Bistro']) assert.ok(!v.includes(secret), secret);
  assert.ok(JSON.stringify(plannerView(season('A'))).includes('POLAROID'));
});

test('mode B notes say what to know without naming a place', () => {
  const s = season('B');
  s.results[0].warnings = ['no hours listed (outdoor, assumed open); recheck 48h before', "needs a confirmed show that night (listing hours can't prove one)", 'should be presented as optional spending', 'ticket price unknown', 'listing not refreshed in 200 days', 'some new kind of note'].map((w) => `Far Trip: Secret Bistro: ${w}`)
    .concat('far trip (52 min from home): this season\'s one longer outing', 'bonus spots without a challenge: v3');
  const shown = plannerView(s).dates[0].warnings;
  assert.equal(shown.length, 7);
  assert.ok(!/Bistro|v3/.test(JSON.stringify(plannerView(s))));
  assert.ok(shown.includes('One stop depends on a show we couldn’t confirm.') && shown.some((w) => /^far trip/.test(w)));
  s.profile.mode = 'A';
  assert.match(plannerView(s).dates[0].warnings[0], /Secret Bistro/, 'a planner who knows the plan still gets the name');
});

test('nothing is visible or unlockable until the planner approves', async () => {
  const s = season(); s.status = 'ready'; await store.put(s);
  assert.deepEqual(coupleView(s, { now: after }).dates, []);
  assert.equal((await tryUnlock(s, 'opener', 'MITTENS', after)).reason, 'not-live');
});

// ---------- reminders ----------
const { reminderDates, subscribe } = await import('../lib/seasons.js');
const { dueReminders, deliver, cleanSubscription } = await import('../lib/reminders.js');
const SUB = (n = 1) => ({ endpoint: `https://push.example.com/send/abc${n}`, keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } });

test('reminders: 6pm the evening before, then at 7am when the clue opens, local time', () => {
  const s = season(); const dates = reminderDates(s);
  assert.deepEqual(dates.map((d) => d.date), ['2027-01-02']); // the failed date is never mentioned
  assert.equal(dueReminders(s, dates, new Date('2027-01-01T23:59:00Z')).length, 0); // 5:59pm Chicago
  const eve = dueReminders(s, dates, new Date('2027-01-02T00:05:00Z')); // 6:05pm Chicago, Jan 1
  assert.deepEqual(eve.map((r) => r.kind), ['eve']);
  assert.match(eve[0].title, /keep 6pm to 10pm free/);
  assert.equal(dueReminders(s, dates, before).length, 0); // 6:59am: eve is too stale, clue not open yet
  assert.deepEqual(dueReminders(s, dates, after).map((r) => r.kind), ['open']);
  assert.equal(dueReminders(s, dates, new Date('2027-01-02T22:00:00Z')).length, 0); // 7h late: skipped
});

test('reminders never name the place, the clue, the hint, the teaser or the answer', () => {
  const s = season(); const dates = reminderDates(s);
  const text = JSON.stringify([...dueReminders(s, dates, new Date('2027-01-02T00:05:00Z')), ...dueReminders(s, dates, after)]);
  for (const secret of ['POLAROID', 'MITTENS', 'Secret Bistro', '1 Main', 'DIAL POOR', 'camera', 'tease']) assert.ok(!text.includes(secret), secret);
});

test('reminders: none once a date is solved, none before approval', () => {
  const s = season(); s.progress.unlocked['2027-01-02'] = 'x';
  assert.equal(dueReminders(s, reminderDates(s), after).length, 0);
  const r = season(); r.status = 'ready';
  assert.equal(dueReminders(r, reminderDates(r), after).length, 0);
});

test('reminders go out once per device, and dead devices are dropped', async () => {
  const s = season(); await store.put(s);
  assert.equal(await subscribe(s, SUB(1)), true);
  assert.equal(await subscribe(s, SUB(2)), true);
  assert.equal(await subscribe(s, SUB(2)), true); // same phone twice is still one
  assert.equal(s.push.subs.length, 2);
  assert.ok((await store.flagged('push')).includes('t1'));
  const calls = [];
  const send = async (sub, payload) => { calls.push([sub.endpoint, JSON.parse(payload)]); if (sub.endpoint.endsWith('abc2')) throw Object.assign(new Error('gone'), { statusCode: 410 }); };
  const r1 = await deliver(s, reminderDates(s), { send, now: after, url: 'https://x/s/c' });
  assert.deepEqual([r1.sent, r1.dropped], [1, 1]);
  assert.equal(calls[0][1].url, 'https://x/s/c');
  assert.equal(s.push.subs.length, 1);
  const r2 = await deliver(s, reminderDates(s), { send, now: new Date(after.getTime() + 15 * 6e4), url: 'u' });
  assert.equal(r2.sent, 0); // the next cron run does not repeat it
});

test('subscriptions are checked before they are stored', async () => {
  assert.equal(cleanSubscription({ endpoint: 'http://push.example.com/x', keys: SUB().keys }), null);
  assert.equal(cleanSubscription({ endpoint: 'https://push.example.com/x', keys: { p256dh: '<script>', auth: 'a' } }), null);
  assert.equal(cleanSubscription('nonsense'), null);
  const s = season(); s.status = 'ready';
  assert.equal(await subscribe(s, SUB()), false); // not shared yet
});

// ---------- planner edits ----------
const { editSeason, revalidate } = await import('../lib/edits.js');
function editable() {
  const s = season(); s.status = 'ready';
  s.profile.dates = [{ date: '2027-01-02', start: '18:00', end: '22:00' }];
  s.profile.travel = { minutes: 25, mode: 'car', farMinutes: 25, farTripsPerMonth: 1 };
  s.profile.keywords = []; s.profile.difficulty = 'cryptic';
  const always = { sunday: [], monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [] };
  for (const k of Object.keys(always)) always[k] = [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }];
  const v = (key, name, lat) => ({ key, venueId: key, name, address: '1 Main', lat, lng: -95.5, minutesFromHome: 10, outdoor: false, timetable: always, flags: [], category: 'Cafe', rating: 4.6 });
  s.shortlist.dates = [{ date: '2027-01-02', start: '18:00', end: '22:00', templateName: 'Dinner', template: 'dinner', sunset: '17:30', travelLimit: 25,
    slots: [{ role: 'dinner', candidates: [v('v1', 'Secret Bistro', 30.1), v('v2', 'Other Place', 30.1001)] }] }];
  s.draft.dates = [{ date: '2027-01-02', template: 'dinner', teaser: 'tease', clue: 'DIAL POOR', hint: 'camera', keyword: 'POLAROID',
    stops: [{ slot: 'dinner', venueId: 'v1', arrive: '18:30', leave: '20:00', whatToDo: 'eat' }], challenges: [{ text: 'kiss', points: 5 }, { text: 'hug', points: 3 }], bookingTasks: [] }];
  return revalidate(s);
}

test('edit: swap a stop for another checked option, re-checked before saving', async () => {
  const s = editable(); assert.equal(s.results[0].ok, true, s.results[0].errors.join());
  const r = await editSeason(s, { kind: 'swap', date: '2027-01-02', stop: 0, venueId: 'v2' });
  assert.equal(r.ok, true, r.errors?.join());
  assert.equal(s.results[0].stops[0].name, 'Other Place');
  assert.equal((await editSeason(s, { kind: 'swap', date: '2027-01-02', stop: 0, venueId: 'made-up' })).ok, false);
});

test('edit: a time change that breaks the date is refused and nothing changes', async () => {
  const s = editable();
  s.shortlist.dates[0].slots[0].candidates[0].timetable = { saturday: [{ open: { hour: 17, minute: 0 }, close: { hour: 21, minute: 0 } }] };
  revalidate(s); assert.equal(s.results[0].ok, true, s.results[0].errors.join());
  const r = await editSeason(s, { kind: 'time', date: '2027-01-02', start: '19:30' }); // dinner 20:00-21:30, closes 21:00
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /does not work/);
  assert.equal(s.shortlist.dates[0].start, '18:00'); // untouched
  assert.equal((await editSeason(s, { kind: 'time', date: '2027-01-02', start: '17:30' })).ok, true);
  assert.equal(s.draft.dates[0].stops[0].arrive, '18:00');
});

test('edit: words, answer, and a giveaway answer is refused', async () => {
  const s = editable();
  assert.equal((await editSeason(s, { kind: 'text', date: '2027-01-02', field: 'keyword', value: 'snap shot!' })).ok, true);
  assert.equal(s.draft.dates[0].keyword, 'SNAPSHOT');
  const r = await editSeason(s, { kind: 'text', date: '2027-01-02', field: 'clue', value: 'It is a SNAPSHOT, obviously' });
  assert.equal(r.ok, false);
});

test('edit: remove and put back; the last date cannot be removed; opened dates are locked', async () => {
  const s = editable();
  assert.equal((await editSeason(s, { kind: 'remove', date: '2027-01-02' })).ok, false); // only date
  s.status = 'live';
  const opened = await editSeason(s, { kind: 'text', date: '2027-01-02', field: 'hint', value: 'x' }, { now: new Date('2027-01-02T13:01:00Z') });
  assert.equal(opened.ok, false);
  assert.match(opened.errors[0], /locked/);
});

// ---------- clue sequences ----------
const { cipherFor, KINDS, stageTimes } = await import('../lib/cipher.js');
const seq = () => { const s = season(); s.progress.opened = true; s.profile.clueStyle = 'sequence'; return s; };

test('cipher: every kind decodes back to the answer, and never shows it plainly', () => {
  for (const date of ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06']) {
    const c = cipherFor('POLAROID', date);
    assert.equal(KINDS[c.kind].decode(c.text, c.n), 'POLAROID', `${c.kind} on ${date}`);
    assert.ok(!c.text.includes('POLAROID'));
  }
  for (const k of Object.keys(KINDS)) for (const w of ['SEAL', 'POLAROID', 'Z', 'QUIZ']) assert.equal(KINDS[k].decode(KINDS[k].make(w, 5), 5), w, `${k} ${w}`);
  assert.equal(Object.keys(KINDS).length, 5);
});

test('codes, newer set: always solvable, never plain, and a new kind each time', async () => {
  const { PUZZLES, ORDER2 } = await import('../lib/cipher.js');
  const { MORSE, PAIRS, MIDDLES, FIRSTS, LINES } = await import('../lib/codeWords.js');
  const { shiftDays } = await import('../lib/schedule.js');
  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const L of AZ) {
    for (const [a, b] of PAIRS[L]) assert.deepEqual([...new Set(a.toUpperCase())].filter((c) => !b.toUpperCase().includes(c)), [L], `${a} and ${b}`);
    for (const m of MIDDLES[L]) assert.ok(m.length === 5 && m[2] === L, m);
    for (const [, a] of FIRSTS[L]) assert.equal(a[0], L, a);
    for (const l of LINES[L]) assert.equal(l[0], L, l);
  }
  // Solve each one from its text alone.
  const body = (t) => t.split('\n').slice(1);
  const answers = new Map(Object.values(FIRSTS).flat());
  const solve = {
    morse: (t) => t.split(' / ').map((x) => { const m = x.replace(/•/g, '.').replace(/—/g, '-'); return AZ.split('').find((c) => MORSE[c] === m); }).join(''),
    riddle: (t) => body(t).slice(0, -1).map((l) => { const [, a, b] = l.match(/is in (\w+) but not in (\w+)/); return [...a].find((c) => !b.includes(c)); }).join('').toUpperCase(),
    trivia: (t) => body(t).map((l) => answers.get(l.replace(/^\d+\. /, ''))[0]).join(''),
    note: (t) => body(t).map((l) => l[0]).join(''),
    middle: (t) => body(t).map((l) => l[2]).join(''),
    missing: (t) => body(t).map((l) => { const r = l.split(' ').map((c) => AZ.indexOf(c)); const i = r.findIndex((x, k) => k && (x - r[k - 1] + 26) % 26 === 2); return AZ[(r[i] + 25) % 26]; }).join(''),
  };
  assert.deepEqual(Object.keys(solve).sort(), Object.keys(PUZZLES).sort());
  for (const w of [AZ, 'PIZZA', 'COCOA', 'LEMON', 'MOON', 'ANSWER', 'BANANA', 'ZZ', 'AB']) for (let i = 0; i < 22; i++) {
    const c = cipherFor(w, shiftDays('2027-01-02', i), 2);
    assert.equal(KINDS[c.kind] ? KINDS[c.kind].decode(c.text, c.n) : solve[c.kind](c.text), w, `${c.kind} ${w}`);
    assert.ok(!c.text.toUpperCase().replace(/[^A-Z]/g, '').includes(w), `${c.kind} shows ${w}`);
  }
  for (const step of [1, 7]) assert.equal(new Set(Array.from({ length: 11 }, (_, i) => cipherFor('LANTERN', shiftDays('2027-01-02', i * step), 2).kind)).size, ORDER2.length, `every ${step} days`);
  // A plan made before this keeps the code it was already sent.
  assert.deepEqual(cipherFor('LANTERN', '2027-01-02'), cipherFor('LANTERN', '2027-01-02', 1));
  assert.ok(['shift', 'keypad', 'mirror', 'zigzag', 'numbers'].includes(cipherFor('LANTERN', '2027-01-02').kind));
});

test('sequence: code 2 days before, cryptic at 7am, easy 3h before start', () => {
  const t = stageTimes('2027-01-02', '18:00', 'America/Chicago');
  assert.equal(t.cipher.toISOString(), '2026-12-31T13:00:00.000Z');
  assert.equal(t.cryptic.toISOString(), '2027-01-02T13:00:00.000Z');
  assert.equal(t.easy.toISOString(), '2027-01-02T21:00:00.000Z'); // 3pm Chicago
  // Morning date (before noon): riddle at 7am and easy clue at 7pm the day before.
  const m = stageTimes('2027-01-02', '10:00', 'America/Chicago');
  assert.equal(m.cryptic.toISOString(), '2027-01-01T13:00:00.000Z');
  assert.equal(m.easy.toISOString(), '2027-01-02T01:00:00.000Z'); // 7pm Jan 1 Chicago
  for (const start of ['07:00', '08:30', '09:00', '10:00', '11:30', '12:00', '13:00', '18:00', '21:30']) {
    const t = stageTimes('2027-01-02', start, 'America/Chicago');
    assert.ok(t.cipher < t.cryptic && t.cryptic < t.easy, `order holds for ${start}`);
    const s2 = scheduleFor('2027-01-02', start, 'America/Chicago');
    assert.ok(s2.place < s2.start && s2.auto < s2.start, `place opens before ${start}`);
    assert.ok(s2.auto - s2.easy >= 90 * 6e4, `at least 90 minutes to answer before the place opens by itself, ${start}`);
  }
  const s = seq();
  const stage = (now) => coupleView(s, { now }).dates[0].stage;
  assert.equal(stage(new Date('2026-12-31T12:59:00Z')), 'sealed');
  assert.equal(stage(new Date('2026-12-31T13:01:00Z')), 'cipher');
  assert.equal(stage(after), 'cryptic');
  assert.equal(stage(new Date('2027-01-02T21:01:00Z')), 'easy');
});

test('sequence: the cipher stage shows only the code, never the clue, hint or answer', () => {
  const v = coupleView(seq(), { now: new Date('2027-01-01T15:00:00Z') }).dates[0];
  assert.equal(v.stage, 'cipher'); assert.ok(v.cipher.text); assert.deepEqual(Object.keys(v.cipher), ['text'], 'no method or name sent to the couple');
  assert.equal(v.clue, undefined); assert.equal(v.hint, undefined);
  assert.ok(!JSON.stringify(v).includes('POLAROID'));
  assert.ok(!JSON.stringify(v).includes('Secret Bistro'));
});

test('sequence: hint after hint, and no answer counts until the last clue is out', async () => {
  const s = seq(), D = '2027-01-02';
  const code = new Date('2027-01-01T15:00:00Z'), almost = new Date('2027-01-02T20:59:00Z'), easy = new Date('2027-01-02T21:00:00Z');
  for (const t of [code, after, almost]) {
    assert.equal(coupleView(s, { now: t }).dates[0].canAnswer, false);
    const r = await tryUnlock(s, D, 'polaroid', t);
    assert.equal(r.ok, false); assert.equal(r.reason, 'not-open', 'the same answer for right and wrong guesses');
    assert.equal(await useHint(s, D, t), false, 'the last clue cannot be pulled forward');
  }
  assert.equal(points(s), 0);
  const v = coupleView(s, { now: easy }).dates[0];
  assert.equal(v.canAnswer, true); assert.equal(v.hint, 'camera'); assert.equal(v.unlocked, false);
  const r = await tryUnlock(s, D, 'polaroid', easy);
  assert.equal(r.ok, true); assert.equal(r.points, 10); assert.equal(points(s), 10);
  const done = coupleView(s, { now: easy }).dates[0];
  assert.equal(done.canAnswer, false); assert.equal(done.stops[0].name, 'Secret Bistro');
});

test('sequence: a date solved early under the old rule keeps its points and opens at 7am', () => {
  const s = seq();
  s.progress.unlocked['2027-01-02'] = '2027-01-01T15:00:00Z'; s.progress.stage = { '2027-01-02': 'cipher' };
  assert.equal(points(s), 20); assert.ok(coupleView(s, { now: after }).maxPoints >= 20);
  assert.equal(coupleView(s, { now: before }).dates[0].unlocked, false);
  assert.equal(coupleView(s, { now: after }).dates[0].unlocked, true);
});

test('one clue: the answer box comes with it', () => {
  assert.equal(coupleView(season(), { now: before }).dates[0].canAnswer, false);
  assert.equal(coupleView(season(), { now: after }).dates[0].canAnswer, true);
});

test('sequence reminders say when they can answer, never sooner', () => {
  const s = seq(); const dates = reminderDates(s);
  const at = (iso) => dueReminders(s, dates, new Date(iso)).map((r) => `${r.title} ${r.body}`).join(' ');
  assert.match(at('2026-12-31T13:05:00Z'), /first hint/); assert.match(at('2027-01-02T00:05:00Z'), /last clue at 3pm/);
  assert.match(at('2027-01-02T13:05:00Z'), /can answer when the last clue lands at 3pm/); assert.match(at('2027-01-02T21:05:00Z'), /Time to answer/);
});

test('sequence: a date whose code has gone out is locked for editing', async () => {
  const s = editable(); s.status = 'live'; s.profile.clueStyle = 'sequence';
  const r = await editSeason(s, { kind: 'text', date: '2027-01-02', field: 'hint', value: 'x' }, { now: new Date('2027-01-01T15:00:00Z') });
  assert.equal(r.ok, false); assert.match(r.errors[0], /coded message/);
});

// ---------- memories, feedback, verdicts ----------
const { addMemory, addFeedback, teamInbox } = await import('../lib/memories.js');
const { setVerdict } = await import('../lib/seasons.js');

test('memories: only this season’s folder, photos and videos, and a challenge photo ticks the challenge', async () => {
  const s = season(); s.progress.opened = true; s.progress.unlocked['2027-01-02'] = 'x';
  s.draft.dates[0].challenges.push({ text: 'Photo of the steam', points: 4, capture: 'photo' });
  assert.equal((await addMemory(s, { pathname: 'memories/other/x.jpg', contentType: 'image/jpeg', size: 10 })).ok, false);
  assert.equal((await addMemory(s, { pathname: 'memories/t1/x.pdf', contentType: 'application/pdf', size: 10 })).ok, false);
  assert.equal((await addMemory(s, { pathname: 'memories/t1/big.jpg', contentType: 'image/jpeg', size: 30e6 })).ok, false);
  const r = await addMemory(s, { pathname: 'memories/t1/a.jpg', contentType: 'image/jpeg', size: 1000 }, { date: '2027-01-02', challenge: 1 });
  assert.equal(r.ok, true);
  assert.equal(s.progress.challenges['2027-01-02:1'], true);
  assert.equal(points(s), 10 + 4);
  s.status = 'ready';
  assert.equal((await addMemory(s, { pathname: 'memories/t1/b.jpg', contentType: 'image/jpeg', size: 1 })).ok, false);
});

test('feedback reaches the team inbox; private memories do not', async () => {
  const s = season(); s.id = 'fb1';
  await addMemory(s, { pathname: 'memories/fb1/p.jpg', contentType: 'image/jpeg', size: 1 });
  assert.equal((await addFeedback(s, 'couple', {})).ok, false);
  assert.equal((await addFeedback(s, 'couple', { rating: 5, text: 'Loved it' })).ok, true);
  const inbox = await teamInbox();
  const mine = inbox.find((x) => x.id === 'fb1');
  assert.equal(mine.feedback[0].text, 'Loved it');
  assert.equal(mine.shared.length, 0);
});

test('more of / less of feeds the profile, by date type', async () => {
  const s = season(); s.progress.opened = true;
  assert.equal(await setVerdict(s, '2027-01-02', 'more', after), false); // not done yet
  s.progress.unlocked['2027-01-02'] = 'x';
  assert.equal(await setVerdict(s, '2027-01-02', 'more'), true);
  assert.deepEqual(s.profile.moreOf, ['T']);
  await setVerdict(s, '2027-01-02', 'less');
  assert.deepEqual(s.profile.moreOf, []); assert.deepEqual(s.profile.lessOf, ['T']);
  const missed = season(); // nobody solved it, so it opened by itself: they still went
  assert.equal(await setVerdict(missed, '2027-01-02', 'more', new Date('2027-01-03T12:00:00Z')), true);
});

test('vibe: a friends season rejects romantic language; settings switch the vibe', async () => {
  const s = editable(); s.profile.vibe = 'friends'; s.draft.dates[0].challenges = [{ text: 'race', points: 5 }, { text: 'sing', points: 3 }]; revalidate(s);
  assert.equal(s.results[0].ok, true, s.results[0].errors.join());
  const r = await editSeason(s, { kind: 'text', date: '2027-01-02', field: 'clue', value: 'A kiss under the lights' });
  assert.equal(r.ok, false); assert.match(r.errors.join(' '), /platonic/);
  const { updateSettings } = await import('../lib/seasons.js');
  assert.equal((await updateSettings(s, { vibe: 'romantic' })).ok, true);
  assert.equal((await editSeason(s, { kind: 'text', date: '2027-01-02', field: 'clue', value: 'A kiss under the lights' })).ok, true);
  assert.equal((await updateSettings(s, { vibe: 'lovers' })).ok, false);
});

// ---------- Ask Mallow ----------
const { askMallow, applyActions } = await import('../lib/ask.js');

test('Ask Mallow proposes, filters unsafe actions, and applies through the checks', async () => {
  const s = editable();
  const fake = async () => JSON.stringify({ reply: 'Sure! Earlier start and a cosier spot.', actions: [
    { kind: 'time', date: '2027-01-02', start: '17:30' },
    { kind: 'swap', date: '2027-01-02', stop: 0, venueId: 'v2' },
    { kind: 'deleteEverything' },
    { kind: 'remove', date: '1999-01-01' },
  ] });
  const r = await askMallow(plannerView(s), 'start earlier and somewhere cosier', fake);
  assert.equal(r.ok, true);
  assert.equal(r.actions.length, 2);
  assert.match(r.actions[0].label, /5:30pm/);
  assert.match(r.actions[1].label, /Other Place/);
  const before = s.shortlist.dates[0].start;
  const res = await applyActions(s, [...r.actions, { kind: 'time', date: '2027-01-02', start: '23:00', label: 'too late' }], null);
  assert.deepEqual(res.map((x) => x.ok), [true, true, false]);
  assert.notEqual(s.shortlist.dates[0].start, before);
  assert.equal(s.results[0].stops[0].name, 'Other Place');
  assert.equal((await askMallow(plannerView(s), 'hi', async () => 'not json')).ok, false);
});

test('pilot feedback keeps its kind and page; Ask Mallow routes app feedback to a team note', async () => {
  const s = season(); s.id = 'fb2';
  assert.equal((await addFeedback(s, 'planner', { kind: 'bug', text: 'Swap button did nothing', page: 'planner page' })).ok, true);
  assert.equal(s.feedback[0].kind, 'bug'); assert.equal(s.feedback[0].page, 'planner page');
  await addFeedback(s, 'couple', { kind: 'hack', text: 'x' });
  assert.equal(s.feedback[1].kind, 'other');
  const r = await askMallow(plannerView(editable()), 'the swap button is confusing', async () => JSON.stringify({ reply: 'Thanks! Want me to tell the team?', actions: [], teamNote: { kind: 'confusing', text: 'Swap button is confusing' } }));
  assert.deepEqual(r.teamNote, { kind: 'confusing', text: 'Swap button is confusing' });
  assert.equal(r.actions.length, 0);
});

const { deleteSeason } = await import('../lib/seasons.js');
test('deleting a season removes it and its token lookups', async () => {
  const s = season(); s.id = 'del1'; s.plannerToken = 'delplanner0001'; s.coupleToken = 'delcouple00001';
  await store.put(s); await store.flag('feedback', s.id);
  assert.ok(await store.byToken('plannerToken', 'delplanner0001'));
  await deleteSeason(s);
  assert.equal(await store.get('del1'), null);
  assert.equal(await store.byToken('coupleToken', 'delcouple00001'), null);
  assert.ok(!(await store.flagged('feedback')).includes('del1'));
});

test('signup keeps "whose idea was this?" and the team page can count it', async () => {
  const { profileFromSignup } = await import('@date-season/engine');
  const base = { mode: 'A', travelMinutes: 25, travelMode: 'car', budget: 'mid', theme: 'snow', interests: ['food'], difficulty: 'cryptic', dates: [{ date: '2027-03-06', start: '18:00', end: '22:00' }, { date: '2027-03-13', start: '18:00', end: '22:00' }, { date: '2027-03-20', start: '18:00', end: '22:00' }], area: 'x' };
  assert.equal(profileFromSignup({ ...base, buyer: 'together' }, { lat: 30, lon: -95, label: 'X' }).buyer, 'together');
  assert.equal(profileFromSignup({ ...base, buyer: 'boss' }, { lat: 30, lon: -95, label: 'X' }).buyer, null);
  const s = season(); s.id = 'sg1'; s.profile.buyer = 'me-for-partner';
  await store.put(s); await store.flag('signups', s.id);
  const { signupStats } = await import('../lib/memories.js');
  const st = await signupStats();
  assert.equal(st.buyer['me-for-partner'] >= 1, true);
});

test('weather re-check flags an outdoor stop on a wet day within 7 days, and can be dismissed', async () => {
  const { refreshWeather, weatherNotes, dismissWeather, issueFor } = await import('../lib/weather.js');
  const s = editable(); s.id = 'wx1'; s.profile.home = { lat: 30.2, lng: -95.4, label: 'Town' };
  const d0 = s.draft.dates[0];
  const win = s.shortlist.dates.find((x) => x.date === d0.date);
  const i = 0; const cur = win.slots[i].candidates.find((c) => c.key === d0.stops[i].venueId);
  cur.outdoor = true;
  const now = new Date(Date.parse(`${d0.date}T12:00:00Z`) - 4 * 864e5);
  let calls = 0;
  const fetchForecast = async (_h, dates) => { calls++; return Object.fromEntries(dates.map((x) => [x, { highF: 48, lowF: 39, rainMm: 12, wet: true }])); };
  assert.equal(await refreshWeather(s, { now, fetchForecast }), true);
  assert.equal(await refreshWeather(s, { now, fetchForecast }), false); // cached
  assert.equal(calls, 1);
  const w = weatherNotes(s, now)[d0.date];
  assert.equal(w.issue.kind, 'wet'); assert.equal(w.daysAhead, 4); assert.equal(w.outdoor[0].name, cur.name);
  await dismissWeather(s, d0.date, 'wet');
  assert.equal(weatherNotes(s, now)[d0.date].dismissed, true);
  assert.equal(issueFor({ highF: 99, lowF: 75, wet: false }).kind, 'hot');
  assert.equal(issueFor({ highF: 40, lowF: 28, wet: false }).kind, 'cold');
  assert.equal(issueFor({ highF: 70, lowF: 55, wet: false }), null);
});

test('whole-day recipes exist and only suit long windows', async () => {
  const { TEMPLATES } = await import('@date-season/engine/templates');
  const full = TEMPLATES.filter((t) => t.fullDay);
  assert.ok(full.length >= 3);
  for (const t of full) assert.ok(t.slots.reduce((m, x) => m + x.minutes, 0) >= 240, t.id);
  assert.ok(full.some((t) => t.mode.includes('B') && t.slots.some((x) => x.free)));
});

test('partner gets a what-to-bring note, planner gets weather and booking reminders', async () => {
  const { wearNote } = await import('../lib/weather.js');
  const { plannerReminders, dueReminders, eveAt } = await import('../lib/reminders.js');
  assert.match(wearNote({ wet: true, rainMm: 4, highF: 60, lowF: 50 }).text, /umbrella/);
  assert.match(wearNote({ wet: false, highF: 40, lowF: 28 }).text, /Freezing/);
  assert.equal(wearNote({ wet: false, highF: 75, lowF: 60 }).text, null);
  for (const f of [{ wet: true, highF: 60, lowF: 50 }, { wet: false, highF: 99, lowF: 80 }]) {
    assert.doesNotMatch(wearNote(f).text, /outdoor|park|garden|walk/i, 'never hints at the plan');
  }

  const s = editable(); s.status = 'live'; s.push = { subs: [], sent: {} };
  const d = s.draft.dates[0];
  // The evening-before reminder carries the note.
  const eve = new Date(eveAt(d.date, s.profile.timezone).getTime() + 30 * 6e4);
  const due = dueReminders(s, [{ date: d.date, start: '18:00', end: '22:00', wear: 'Bring an umbrella.' }], eve);
  assert.ok(due.some((r) => r.kind === 'eve' && /umbrella/.test(r.body)));

  // Planner: a weather problem while the date can still change, once.
  const notes = { [d.date]: { issue: { kind: 'wet', text: 'Rain or snow forecast' }, dismissed: false, locked: false } };
  const noon = new Date(eveAt(d.date, s.profile.timezone).getTime() - 3 * 864e5 - 4 * 36e5); // 2pm local, 4 days before
  const pr = plannerReminders(s, notes, noon);
  assert.ok(pr.some((r) => r.kind === 'weather' && /outdoors/.test(r.body)));
  s.push.sent[pr.find((r) => r.kind === 'weather').key] = 'x';
  assert.ok(!plannerReminders(s, notes, noon).some((r) => r.kind === 'weather'));
  assert.ok(!plannerReminders(s, { [d.date]: { ...notes[d.date], locked: true } }, noon).some((r) => r.kind === 'weather' && r.date === d.date && !s.push.sent[r.key]));
});

test('bonus spots: near the route, planner picks first, and they become photo challenges', async () => {
  const { addBonusSpots } = await import('@date-season/engine/bonus');
  const { forbiddenReason } = await import('@date-season/engine/rules');
  // Drink venues: blocked unless the couple ticked "Drinks out"; clubs and liquor stores never.
  assert.ok(forbiddenReason({ name: 'Hop Brewery', categoryIds: ['brewery'], category: 'Brewery' }));
  assert.equal(forbiddenReason({ name: 'Hop Brewery', categoryIds: ['brewery'], category: 'Brewery' }, { drinks: true }), null);
  assert.ok(forbiddenReason({ name: 'Club X', categoryIds: ['night_club'], category: 'Night club' }, { drinks: true }));

  const s = editable();
  const sl = structuredClone(s.shortlist);
  const firstVenue = sl.dates[0].slots[0].candidates[0];
  assert.ok(firstVenue.lat != null, 'fixture venue has coordinates');
  // Offline: the finder's searches fail and it must still return the shortlist untouched.
  const out = await addBonusSpots({ ...s.profile, home: s.profile.home ?? { lat: firstVenue.lat, lng: firstVenue.lng } }, sl, 5);
  assert.equal(out, sl);
});

test('save my place: email + code finds the link; wrong code or partner email does not', async () => {
  const { emailLink, recoverLinks } = await import('../lib/links.js');
  const s = editable(); s.id = 'mail1'; s.status = 'live';
  await store.put(s);
  assert.equal((await emailLink(s, 'planner', 'Plan@Example.com', '4821', 'http://x')).ok, true);
  assert.equal((await emailLink(s, 'couple', 'partner@example.com', '1111', 'http://x')).ok, true);
  assert.ok(!JSON.stringify(await store.get('mail1')).includes('example.com'), 'the address itself is never stored');
  assert.equal((await recoverLinks('plan@example.com', '0000', 't1')).ok, false);
  const r = await recoverLinks(' plan@example.com', '4821', 't1');
  assert.deepEqual(r.items.map((x) => x.kind), ['planner']);
  const p = await recoverLinks('partner@example.com', '1111', 't1');
  assert.deepEqual(p.items.map((x) => x.kind), ['couple']);
  assert.equal((await emailLink(s, 'planner', 'not-an-email', '4821', 'http://x')).ok, false);
  assert.equal((await emailLink(s, 'planner', 'a@b.co', '12', 'http://x')).ok, false);
});

test('guess-offs: closest wins, ties score both, nothing is revealed early', async () => {
  const { winners, guessView, guessOffsFor } = await import('../lib/guessoff.js');
  assert.deepEqual(winners({ guesses: { planner: 300, partner: 700 } }, 650), ['partner']);
  assert.deepEqual(winners({ guesses: { planner: 600, partner: 700 } }, 650), ['planner', 'partner']);
  assert.equal(winners({ guesses: { planner: 600 } }, 650), null);
  const [fact] = guessOffsFor('2027-01-09');
  const half = guessView(fact, { guesses: { planner: 500 } });
  assert.equal(half.guesses, null); assert.equal(half.answer, null); assert.equal(half.in.planner, true);
  const done = guessView(fact, { guesses: { planner: fact.answer + 1, partner: fact.answer + 900 } });
  assert.equal(done.answer, fact.answer); assert.deepEqual(done.winners, ['planner']);
});

test('guess-offs: general knowledge only, and no repeats for 60 days or 60 Saturdays', async () => {
  const { guessOffsFor } = await import('../lib/guessoff.js');
  const { BANK } = await import('../lib/guessBank.js');
  assert.equal(new Set(BANK.map((b) => b.id)).size, BANK.length); assert.equal(new Set(BANK.map((b) => b.q)).size, BANK.length);
  for (const b of BANK) {
    assert.ok(Number.isFinite(b.answer) && b.answer >= 0 && b.answer <= 1e7 && b.unit && b.source, b.id);
    assert.doesNotMatch(b.q, /\$|\b(cost|price|dollars?|spend|paid|worth|cents?|money|tonight|today)\b/i, b.id);
  }
  const { shiftDays } = await import('../lib/schedule.js');
  for (const step of [1, 7]) {
    const seen = Array.from({ length: 60 }, (_, i) => guessOffsFor(shiftDays('2027-01-02', i * step))).flat().map((g) => g.qid);
    assert.equal(new Set(seen).size, 120, `every ${step} days`);
  }
});

test('guess-offs: a guess pins its question, and old settled ones keep their winner', async () => {
  const { guessOff, guessScore } = await import('../lib/seasons.js');
  const { guessOffsFor } = await import('../lib/guessoff.js');
  const s = season(), D = '2027-01-02';
  s.progress.unlocked[D] = 'x';
  assert.equal((await guessOff(s, D, 'g1', { who: 'planner', value: 4 })).ok, true);
  const rec = s.progress.guessOffs[`${D}:g1`];
  assert.equal(rec.q, guessOffsFor(D)[0].qid);
  rec.q = 'jenga'; // as if the bank had been reordered since
  assert.equal(guessOffsFor(D, s.progress.guessOffs)[0].answer, 54);
  assert.equal((await guessOff(s, D, 'g1', { who: 'partner', value: 50 })).ok, true);
  assert.deepEqual(guessScore(s).tally, { planner: 0, partner: 1 });
  // The money question goes unless it was already settled.
  const both = { planner: 40, partner: 90 };
  assert.equal(guessOffsFor(D, { [`${D}:later`]: { guesses: both } })[1].id, 'g2');
  s.progress.guessOffs[`${D}:later`] = { guesses: both, actual: 45 };
  assert.deepEqual(guessScore(s).tally, { planner: 1, partner: 1 });
});

test('guess-offs: a plan’s own area and day questions come first, then distance, then general', async () => {
  const { guessOffsFor, guessView } = await import('../lib/guessoff.js');
  const D = '2027-01-02', home = { label: 'The Woodlands, Texas', lat: 30.1658, lng: -95.4613 };
  const own = [{ id: 'own-a', kind: 'area', date: D, q: 'How deep is the lake?', unit: 'feet', answer: 75, source: 'Lake Conroe', url: 'https://en.wikipedia.org/wiki/Lake_Conroe' }];
  const [a, b] = guessOffsFor(D, {}, { own, home });
  assert.equal(a.qid, 'own-a'); assert.match(b.qid, /^(?!own|miles)/);
  assert.equal(guessView(a, { guesses: { planner: 5 } }).source, undefined, 'the source would give the answer away');
  assert.equal(guessView(a, { guesses: { planner: 5, partner: 70 } }).source.title, 'Lake Conroe');
  const [m] = guessOffsFor(D, {}, { home });
  assert.match(m.q, /^How many miles is it from The Woodlands to /); assert.ok(m.answer >= 100);
  assert.deepEqual(guessOffsFor('2027-01-05', { '2027-01-05:g1': { q: m.qid, guesses: {} } }, { home })[0].answer, m.answer, 'a guess pins its distance too');
  const { haversineKm } = await import('@date-season/engine/geo');
  assert.ok(Math.abs(haversineKm({ lat: 40.7128, lng: -74.006 }, { lat: 34.0522, lng: -118.2437 }) / 1.609344 - 2446) < 5, 'New York to Los Angeles');
});

test('guess-offs: only quoted, double-checked, harmless facts that name no stop get in', async () => {
  const { localFacts, plainText } = await import('../lib/localFacts.js');
  const pages = {
    'Town, Texas': 'The [[Lake One]] is {{convert|75|ft|m}} deep at its lowest point, near the dam.<ref>x 99</ref>\nThe zoo opened in 1922 as a park attraction housing 40 animals.\nIt was the 116th store of its kind to open anywhere on Earth.\nIn 1950 a battle here killed 12 people in the old town square.\nThe Secret Bistro opened with 14 tables in the old post office.\nThe town has a population of 5,000 people living inside its limits.',
    'January 2': '==Events==\n*[[1959]] &ndash; [[Luna 1]] is launched toward the Moon.\n*[[1900]] &ndash; A war begins somewhere.\n==Births==\n*[[1920]] &ndash; Someone',
  };
  assert.match(plainText(pages['Town, Texas']), /^The Lake One is 75 ft deep/);
  const lake = { q: 'How many feet deep is Lake One at its lowest point?', unit: 'feet', answer: 75, quote: 'The Lake One is 75 ft deep at its lowest point, near the dam.' };
  const luna = { date: '2027-01-02', q: 'On this day, what year was Luna 1 launched?', unit: 'year', answer: 1959, quote: '1959 – Luna 1 is launched toward the Moon.' };
  const run = async (area, day, second) => localFacts({ label: 'Town, Texas', dates: ['2027-01-02'], names: ['Secret Bistro'], avoid: ['Old one?'] }, {
    read: async (t) => (pages[t] ? { title: t, url: `https://en.wikipedia.org/wiki/${t}`, text: pages[t] } : null),
    complete: async (sys, m) => (sys.startsWith('Name 6') ? '["Nowhere Hall"]' : sys.startsWith('You check') ? JSON.stringify(JSON.parse(m[0].content).map((x, i) => ({ n: second ? second[i] : [...area, ...day].find((f) => f.q === x.question).answer }))) : JSON.stringify({ area, day })),
  });
  const good = await run([lake], [luna]);
  assert.deepEqual(good.map((f) => [f.kind, f.date, f.answer]), [['area', '2027-01-02', 75], ['day', '2027-01-02', 1959]]);
  assert.deepEqual(await run([lake], [], [80]), [], 'the second read disagrees');
  const bad = [
    { ...lake, answer: 76 }, // not in the quote
    { ...lake, quote: 'Lake One is 75 ft deep and very blue.' }, // not in the article
    { q: 'How many people fell in the old town square in 1950?', unit: 'people', answer: 12, quote: 'In 1950 a battle here killed 12 people in the old town square.' },
    { q: 'How many tables did Secret Bistro open with?', unit: 'tables', answer: 14, quote: 'The Secret Bistro opened with 14 tables in the old post office.' },
    { q: 'How many people live here?', unit: 'people', answer: 5000, quote: 'The town has a population of 5,000 people living inside its limits.' },
    { ...lake, q: 'Is Lake One 75 feet deep?' }, // gives it away
  ];
  for (const f of bad) assert.deepEqual(await run([f], []), [], f.q);
  assert.deepEqual(await run([], [{ ...luna, date: '2027-01-03' }]), [], 'the wrong day');
  assert.equal((await run([{ q: 'What number store was it?', unit: 'stores', answer: 116, quote: 'It was the 116th store of its kind to open anywhere on Earth.' }], []))[0].answer, 116);
  assert.deepEqual(await localFacts({ label: 'X', dates: ['2027-01-02'] }, { read: async () => { throw new Error('down'); }, complete: async () => { throw new Error('down'); } }), [], 'never throws');
});

test('favor shop: earn by winning, cannot overspend, friends get friendly favors', async () => {
  const { favorAction, favorView, catalogue, START, PER_WIN } = await import('../lib/favors.js');
  const s = { profile: { vibe: 'romantic' }, progress: {} };
  const tally = { planner: 2, partner: 0 };
  assert.deepEqual(favorView(s, tally).balance, { planner: START + 2 * PER_WIN, partner: START });
  const rub = catalogue(s).find((x) => /back rub/.test(x.text));
  assert.equal(favorAction(s, tally, { action: 'buy', who: 'partner', item: rub.id }).ok, false, 'partner cannot afford it');
  assert.equal(favorAction(s, tally, { action: 'buy', who: 'planner', item: rub.id }).ok, true);
  assert.equal(favorView(s, tally).balance.planner, START + 2 * PER_WIN - rub.price);
  const t = s.progress.favors.tickets[0];
  assert.equal(favorAction(s, tally, { action: 'done', ticket: t.id }).ok, true);
  assert.equal(s.progress.favors.tickets[0].done, true);
  assert.equal(favorAction(s, tally, { action: 'add', text: 'Pick the ice cream', price: 2 }).ok, true);
  assert.equal(favorAction(s, tally, { action: 'add', text: 'x', price: 2 }).ok, false);
  assert.equal(favorAction(s, tally, { action: 'add', text: 'Too pricey', price: 99 }).ok, false);
  assert.ok(catalogue(s).some((x) => x.custom));
  assert.ok(!catalogue({ profile: { vibe: 'friends' }, progress: {} }).some((x) => /back rub|bed/.test(x.text)));
});

test('sign-in links: valid link becomes a session, forged or expired ones do not', async () => {
  const { seal, unseal, sessionFromLink, mask } = await import('../lib/session.js');
  const link = seal({ k: 'login', h: 'abc', m: 'we**@x.com', exp: Date.now() + 60e3 });
  const sess = unseal(sessionFromLink(link));
  assert.equal(sess.k, 'session'); assert.equal(sess.h, 'abc');
  assert.equal(sessionFromLink(link.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))), null, 'tampered signature');
  assert.equal(sessionFromLink(seal({ k: 'login', h: 'abc', exp: Date.now() - 1 })), null, 'expired');
  assert.equal(sessionFromLink(seal({ k: 'session', h: 'abc', exp: Date.now() + 60e3 })), null, 'a session is not a login link');
  assert.equal(mask('wesley@gmail.com'), 'we****@gmail.com');
});

test('preview: a guess always gets an answer, right opens the itinerary, nothing is saved', () => {
  const s = season();
  const wrong = previewGuess(s, '2027-01-02', 'WHISK');
  assert.equal(wrong.ok, false); assert.equal(wrong.reason, 'wrong');
  const right = previewGuess(s, '2027-01-02', 'polaroid');
  assert.equal(right.ok, true);
  assert.ok(JSON.stringify(right.view).includes('Secret Bistro'));
  assert.deepEqual(s.progress.unlocked, {}); // the real season is untouched
  const shown = previewGuess(s, '2027-01-02', '', { reveal: true });
  assert.equal(shown.ok, false); assert.ok(JSON.stringify(shown.view).includes('Secret Bistro'));
});

test('preview: when the planner is surprised too, the place stays hidden even on a right answer', () => {
  const s = season('B');
  const r = previewGuess(s, '2027-01-02', 'POLAROID', { reveal: true });
  assert.equal(r.ok, true); assert.ok(!JSON.stringify(r.view).includes('Secret Bistro'));
});

test('to-dos: reservations and prep at home are separate, times use one format and flag differences', async () => {
  const { planTasks } = await import('../lib/tasks.js');
  const t = planTasks({
    bookingTasks: ['Reserve a table for 2 at 18:30 at Luigi Trattoria', 'Buy 2 tickets for the 7:30 PM show at Main Street Theater', 'Gather two candles and a cloth for dinner at home'],
    stops: [{ name: 'Luigi Trattoria', arrive: '18:15' }, { name: 'Main Street Theater', arrive: '19:15' }],
  });
  assert.deepEqual(t.reserve.map((x) => x.label), ['Reserve a table', 'Buy tickets']);
  assert.ok(t.reserve[0].text.includes('6:30pm') && !t.reserve[0].text.includes('18:30'));
  assert.equal(t.reserve[0].when.text, 'Reservation at 6:30pm · arrive by 6:15pm');
  assert.equal(t.reserve[1].when.text, 'Show at 7:30pm · arrive by 7:15pm');
  assert.deepEqual(t.prep, ['Gather two candles and a cloth for dinner at home']);
});

test('holidays are flagged on the right days', async () => {
  const { holidayOn } = await import('../lib/holidays.js');
  assert.equal(holidayOn('2026-11-26'), 'Thanksgiving');
  assert.equal(holidayOn('2027-03-28'), 'Easter');
  assert.equal(holidayOn('2027-02-14'), 'Valentine’s Day');
  assert.equal(holidayOn('2027-02-13'), null);
});


test('word search: every listed word is in the grid and the leftover letters spell the answer', async () => {
  const { wordSearch } = await import('../lib/puzzles.js');
  const DIRS = [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0], [-1, 1], [1, -1], [-1, -1]];
  for (const ans of ['POLAROID', 'PANCAKES', 'LANTERN', 'WHISK', 'JAZZ', 'MOONLIGHTWALK', 'OX']) {
    for (const seed of ['2026-12-21', '2027-01-08']) {
      const s = wordSearch(ans, seed);
      assert.ok(s, `${ans} built`);
      const n = s.size, g = s.grid, covered = new Set();
      for (const w of s.words) {
        const hits = [];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [dy, dx] of DIRS) {
          const cells = [...w].map((_, i) => [y + dy * i, x + dx * i]);
          if (cells.every(([a, b], i) => a >= 0 && b >= 0 && a < n && b < n && g[a][b] === w[i])) hits.push(cells);
        }
        assert.ok(hits.length >= 1, `${w} in grid for ${ans}`);
        hits[0].forEach(([a, b]) => covered.add(a * n + b));
      }
      const left = [...Array(n * n).keys()].filter((k) => !covered.has(k)).map((k) => g[Math.floor(k / n)][k % n]).join('');
      assert.equal(left, ans);
    }
  }
});

test('mini crossword: the shaded column spells the answer and no words are sent', async () => {
  const { miniCrossword, crosswordSolution } = await import('../lib/puzzles.js');
  const { wordCheck } = await import('../lib/puzzleCheck.js');
  for (const ans of ['POLAROID', 'WHISK', 'JAZZ', 'QUIXOTIC', 'ZIGZAG']) {
    const x = miniCrossword(ans, 'd1'); const words = crosswordSolution(ans, 'd1');
    assert.equal(x.rows.length, ans.length);
    x.rows.forEach((r, i) => { assert.equal(words[i][x.col - r.start], ans[i]); assert.equal(r.check, wordCheck('d1', words[i])); assert.equal(r.length, words[i].length); });
    assert.ok(!JSON.stringify(x).includes(words[0]), 'no solution words in what the couple gets');
  }
  assert.equal(miniCrossword('MOONLIGHTWALK', 'd1'), null);
});

test('tasks name the date they belong to, even after the date moved', async () => {
  const { planTasks, fixDates } = await import('../lib/tasks.js');
  assert.equal(fixDates('Buy 2 tickets for January 3 at 1:30pm', '2026-12-24'), 'Buy 2 tickets for December 24 at 1:30pm');
  assert.equal(fixDates('Table on Saturday, Jan 6th, 2027', '2026-12-27'), 'Table on Sunday, December 27');
  assert.equal(fixDates('Dinner at Mayfair 7', '2026-12-27'), 'Dinner at Mayfair 7');
  const t = planTasks({ bookingTasks: ['Reserve a table for 2 at 6pm on January 6 at Cafe Uno'], date: '2026-12-27' });
  assert.match(t.reserve[0].text, /December 27/);
});

test('guess-offs: groups reveal when all are in or closed early, closest wins, ties share', async () => {
  const { winners, guessView } = await import('../lib/guessoff.js');
  const ids = ['planner', 'a', 'b', 'c'];
  const g = { id: 'later', kind: 'later', q: 'q', unit: 'min' };
  assert.equal(guessView(g, { guesses: { a: 3, b: 9 } }, ids).guesses, null);
  assert.deepEqual(guessView(g, { guesses: { a: 3, b: 9 }, closed: true, actual: 8 }, ids).winners, ['b']);
  assert.deepEqual(winners({ guesses: { planner: 5, a: 5, b: 9, c: 1 }, actual: 5 }, 5, ids), ['planner', 'a']);
  assert.deepEqual(winners({ guesses: { planner: 4, partner: 6 } }, 6), ['partner']);
});

test('plans: usage prices the pilot month without charging, extras at $10', async () => {
  const { usageFor, PLANS } = await import('../lib/plans.js');
  const s = { draft: { dates: [{ date: 'a' }, { date: 'b' }, { date: 'c' }, { date: 'd' }] }, removed: ['d'], progress: { unlocked: { a: 'x' } } };
  assert.deepEqual(usageFor(s), { dates: 3, opened: 1, extra: 1, monthly: 49, oneMonthFits: false });
  assert.equal(usageFor({ draft: { dates: [{ date: 'a' }] }, progress: {} }).monthly, 39);
  assert.deepEqual(PLANS.map((p) => p.price), [10, 29, 69, 39, 390]);
});

test('gifts: wrapped until midnight on the day, in the season time zone', async () => {
  const { giftOpensAt, giftSealed } = await import('../lib/seasons.js');
  const s = { profile: { timezone: 'America/Chicago' }, gift: { opensOn: '2026-12-30' } };
  assert.equal(giftOpensAt(s).toISOString(), '2026-12-30T06:00:00.000Z');
  assert.equal(giftSealed(s, new Date('2026-12-30T05:59:00Z')), true);
  assert.equal(giftSealed(s, new Date('2026-12-30T06:00:00Z')), false);
  assert.equal(giftSealed({ profile: {}, gift: { opensOn: null } }), false);
});

test('feedback: the friend answer is quotable, the "to fix" note stays private', async () => {
  const { addFeedback } = await import('../lib/memories.js');
  const season = { id: 'fb-test-' + Date.now(), feedback: [] };
  const r = await addFeedback(season, 'couple', { rating: 5, text: 'Be ready at seven, that is all.', fix: 'The map was slow.', quote: { ok: true, name: 'Sam' } });
  assert.equal(r.ok, true);
  const f = season.feedback[0];
  assert.equal(f.text, 'Be ready at seven, that is all.');
  assert.equal(f.fix, 'The map was slow.');
  assert.equal(f.quote.approved, false, 'nothing shows until the developer approves it');
  assert.ok((await addFeedback({ id: 'fb2-' + Date.now(), feedback: [] }, 'couple', { fix: 'Only a fix note.' })).ok, 'a fix note alone is enough to send');
});

test('keep it to myself: the partner has no way in, and nothing they might see names Mallow', async () => {
  const { approve, updateSettings, byCoupleToken, calendarFor } = await import('../lib/seasons.js');
  const { dueReminders, plannerReminders } = await import('../lib/reminders.js');
  const { lockedReason } = await import('../lib/edits.js');
  const s = editable(); s.id = 'keep1'; s.plannerToken = 'pk'; s.coupleToken = 'ck'; s.profile.id = 'keep1';
  s.draft.dates[0].bookingTasks = ['Book Secret Bistro'];
  assert.equal(plannerView(s).canKeep, true);
  assert.equal((await updateSettings(s, { keep: true })).ok, true);
  await approve(s);
  const v = plannerView(s);
  assert.equal(v.kept, true); assert.equal(v.coupleToken, null); assert.equal(v.toast, null);
  assert.ok(!JSON.stringify(v).includes('"ck"'));
  assert.equal(await byCoupleToken('ck'), null);
  const day = [{ date: '2027-01-02', start: '18:00', end: '22:00' }];
  assert.equal(dueReminders(s, day, after).length, 0);
  assert.ok(plannerReminders(s, {}, new Date('2026-12-28T16:01:00Z')).some((r) => r.kind === 'book')); // the planner still gets theirs
  assert.equal(lockedReason(s, '2027-01-02', after), null); // no clue went out, so it can still change
  const ics = calendarFor(s, 'planner');
  assert.ok(ics.includes('Secret Bistro') && ics.includes('SUMMARY:Our date'));
  for (const w of [/mallow/i, /clue/i, /locked/i, /tease/i]) assert.ok(!w.test(ics), String(w));
  // Changing their mind turns the link on.
  assert.equal((await updateSettings(s, { keep: false })).ok, true);
  assert.equal(plannerView(s).coupleToken, 'ck');
  assert.equal((await byCoupleToken('ck')).id, 'keep1');
  assert.equal(dueReminders(s, day, after).length > 0, true);
});

test('keep it to myself: refused once they are part of it, for groups, gifts and shared surprises', async () => {
  const { updateSettings } = await import('../lib/seasons.js');
  const refused = async (change) => { const s = editable(); change(s); return (await updateSettings(s, { keep: true })).ok === false && !s.kept; };
  assert.ok(await refused((s) => { s.status = 'live'; s.progress.opened = true; }));
  assert.ok(await refused((s) => { s.profile.mode = 'B'; }));
  assert.ok(await refused((s) => { s.profile.party = { kind: 'group', size: 4 }; s.guests = [{ key: 'a', name: 'A' }]; }));
  assert.ok(await refused((s) => { s.gift = { to: 'Sam' }; }));
  const kept = editable(); await updateSettings(kept, { keep: true });
  assert.equal((await updateSettings(kept, { gift: { to: 'Sam' } })).ok, false);
});

test('family signup: one name is a pair, more get a link each, and it stays platonic', async () => {
  const { createSeason, guestLinks, updateSettings } = await import('../lib/seasons.js');
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => { assert.match(String(u?.url ?? u), /geocoding-api/); return new Response(JSON.stringify({ results: [{ name: 'Testburg', admin1: 'Texas', country_code: 'US', latitude: 30.1, longitude: -95.4, timezone: 'America/Chicago', population: 90000 }] }), { headers: { 'content-type': 'application/json' } }); };
  try {
    const input = { area: 'Testburg, TX', mode: 'A', budget: 'mid', travelMinutes: 25, dates: [{ date: '2099-05-02', start: '13:00', end: '17:30' }], family: { youngest: 'teens' }, plannerName: 'Dana', partnerName: 'Old name' };
    const pair = await createSeason({ ...input, guests: ['Max'], group: true });
    assert.equal(pair.names.partner, 'Max'); assert.equal(pair.guests, undefined); assert.equal(pair.profile.party, undefined);
    assert.deepEqual(pair.profile.family, { youngest: 'teens', size: 2 });
    const three = await createSeason({ ...input, guests: ['Max', 'Ivy'] });
    assert.deepEqual(three.profile.party, { kind: 'group', size: 3 }); assert.deepEqual(guestLinks(three).map((g) => g.name), ['Max', 'Ivy']);
    assert.equal(three.names.partner, '');
    await assert.rejects(createSeason({ ...input, guests: [] }), (e) => /at least one person/.test(e.problems[0]));
    await assert.rejects(createSeason({ ...input, family: {}, guests: ['Max'] }), (e) => /youngest/.test(e.problems.join()));
    await assert.rejects(createSeason({ ...input, family: undefined, group: true, guests: ['Max', 'Ivy'] }), (e) => /4 to 6/.test(e.problems[0]));
    assert.equal((await updateSettings(pair, { vibe: 'romantic' })).ok, false);
    assert.equal(pair.profile.vibe, 'friends');
  } finally { globalThis.fetch = real; }
});

test('family with kids: later edits keep the bedtime, and nothing goes public', async () => {
  const { editSeason } = await import('../lib/edits.js');
  const { setShare, addFeedback } = await import('../lib/memories.js');
  const s = season(); s.status = 'ready'; s.profile.vibe = 'friends'; s.profile.family = { youngest: 'kids', size: 2 };
  s.shortlist.dates[0].start = '16:00'; s.shortlist.dates[0].end = '20:00'; s.draft.dates[0].stops = [];
  const r = await editSeason(s, { kind: 'time', date: '2027-01-02', start: '18:00' }, { now: before });
  assert.equal(r.ok, false); assert.match(JSON.stringify(r), /too late for the youngest/);
  s.memories = [{ id: 'm1' }];
  assert.equal(await setShare(s, 'm1', true), false);
  await addFeedback(s, 'couple', { rating: 5, text: 'We loved it', quote: { ok: true, name: 'Max' } });
  assert.equal(s.feedback[0].quote, undefined);
});

test('family puzzles leave out kisses, dates and wine', async () => {
  const { wordSearch, crosswordSolution } = await import('../lib/puzzles.js');
  for (const ans of ['LANTERN', 'COMPASS', 'PEPPER', 'KITE', 'WIND', 'VIOLET']) for (const seed of ['a', 'b', 'c', 'd']) {
    const words = [...(wordSearch(ans, seed, true)?.words ?? []), ...(crosswordSolution(ans, seed, true) ?? [])];
    assert.ok(words.length);
    for (const w of ['KISS', 'DATE', 'LOVE', 'WINE', 'MOUTH']) assert.ok(!words.includes(w), w);
  }
});

// ---------- nobody gets stuck ----------
const { giveUp, isStalled } = await import('../lib/seasons.js');

test('the sealed letter can be revealed any time, for no points and without naming the place', async () => {
  const s = season(); await store.put(s);
  assert.equal(coupleView(s, { now: before }).opened, false);
  assert.equal((await giveUp(s, 'opener', before)).ok, true);
  const v = coupleView(s, { now: before });
  assert.equal(v.opened, true); assert.equal(v.points, 0);
  assert.ok(!JSON.stringify(v).includes('Secret Bistro'));
  const waiting = season(); waiting.status = 'ready';
  assert.equal((await giveUp(waiting, 'opener', before)).reason, 'not-live');
  const gift = season(); gift.gift = { opensOn: '2027-01-02' };
  assert.equal((await giveUp(gift, 'opener', new Date('2027-01-01T12:00:00Z'))).reason, 'gift-sealed');
  assert.equal(gift.progress.opened, false);
});

test('the sealed letter never opens by itself: a free clue on request, then reveal', async () => {
  const s = season(); await store.put(s);
  assert.equal(coupleView(s, { now: new Date('2027-01-03T00:30:00Z') }).opened, false, 'still sealed after the date starts');
  assert.equal(coupleView(s, { now: before }).opener.clue, null, 'no clue until they ask');
  assert.equal(await useHint(s, 'opener', before), true);
  const v = coupleView(s, { now: before });
  assert.equal(v.opener.clue, 'It has 7 letters, starts with M and ends with S.');
  assert.equal(v.opened, false); assert.equal(v.points, 0); assert.ok(!JSON.stringify(v).includes('MITTENS'));
  assert.equal((await giveUp(s, 'opener', before)).answer, 'MITTENS');
  const gift = season(); gift.gift = { opensOn: '2027-01-02' };
  assert.equal(await useHint(gift, 'opener', new Date('2027-01-01T12:00:00Z')), false);
});

test('a planning job cut off part-way can be started again, a running one cannot', () => {
  const t = Date.parse('2027-01-01T12:00:00Z');
  const s = { ...season(), status: 'drafting', createdAt: '2026-12-01T00:00:00Z', jobAt: new Date(t).toISOString() };
  assert.equal(isStalled(s, t + 5 * 6e4), false);
  assert.equal(isStalled(s, t + 6 * 6e4 + 1), true);
  assert.equal(plannerView(s).stalled, false, 'jobAt is in the future of the real clock');
  assert.equal(isStalled({ ...s, status: 'new', jobAt: undefined, createdAt: new Date(t).toISOString() }, t + 61e3), true, 'signed up, but planning never started');
  for (const status of ['ready', 'live', 'failed']) assert.equal(isStalled({ ...s, status }, t + 864e5), false);
});

test('once every date is over, the couple page offers the town for the next one, not before', () => {
  const s = season();
  assert.equal(coupleView(s, { now: after }).town, undefined);
  assert.equal(coupleView(s, { now: new Date('2027-01-03T06:00:00Z') }).town, 'Town');
});

test('the planner list says when the place really opens, and matches the couple page', async () => {
  const { releases } = await import('../lib/scheduleText.js');
  for (const s of [season(), seq()]) { // 6pm Chicago
    const r = releases(plannerView(s).dates[0]).find((x) => x.key === 'place');
    assert.equal(r.at, '2027-01-02T22:30:00.000Z', '4:30pm'); assert.equal(r.from, s.profile.clueStyle === 'sequence' ? '2027-01-02T21:00:00.000Z' : '2027-01-02T13:00:00.000Z', 'once they can solve it');
    const at = (iso, ms) => coupleView(s, { now: new Date(Date.parse(iso) + ms) }).dates[0];
    assert.equal(at(r.from, 1000).unlocked, false, 'not until solved');
    assert.equal(at(r.at, -1000).unlocked, false); assert.equal(at(r.at, 0).unlocked, true);
    s.progress.unlocked['2027-01-02'] = '2027-01-01T13:00:00Z';
    assert.equal(at(r.from, 0).unlocked, true);
  }
  // An 8am start: 90 minutes before is 6:30am, but nothing opens before 7am, so it says 7am.
  const early = scheduleFor('2027-01-02', '08:00', 'America/Chicago');
  assert.equal(early.auto.toISOString(), early.place.toISOString());
});

test('what to wear fits what the date involves, and never hints at where', async () => {
  const { dressText, dressNote } = await import('../lib/dress.js');
  const { wearFor } = await import('../lib/weather.js');
  const { reminderDates } = await import('../lib/seasons.js');
  const { TEMPLATES } = await import('@date-season/engine/templates');
  const at = (category, more = {}) => ({ category, ...more });
  assert.match(dressText([at('Hiking area', { outdoor: true }), at('Bakery')]), /Sturdy shoes/);
  assert.match(dressText([at('Bowling alley'), at('Pizza restaurant')]), /move in.*socks/);
  assert.match(dressText([at('Pottery classes')]), /messy/);
  assert.equal(dressText([at('Italian restaurant'), at('Jazz club')]), 'Dress up a little.');
  assert.match(dressText([at('Bowling alley'), at('Park'), at('Steak house')]), /nicer to change into/);
  assert.match(dressText([at('Park'), at('Steak house')]), /Dress up a little, in comfortable shoes/);
  assert.equal(dressText([at('Coffee shop'), at('Book store')]), null);

  // Every place any recipe can pick: no sentence names a place, an activity, or the outdoors.
  const spoilers = new RegExp(`outdoor|outside|walk|hik|trail|climb|${[...new Set(TEMPLATES.flatMap((t) => t.slots.flatMap((s) => (s.categories ?? []).flatMap((c) => c.split('_')))))].filter((w) => w.length > 3).join('|')}`, 'i');
  for (const t of TEMPLATES) {
    for (const s of t.slots) {
      for (const c of s.categories ?? [null]) {
        const text = dressText([{ category: c, home: !!s.home, role: s.role }]);
        if (text) assert.doesNotMatch(text, spoilers, `${t.id}: ${c}`);
      }
    }
  }

  // The partner's page and the evening-before nudge carry it in the last week only; a swapped stop changes it.
  const s = editable(); s.status = 'live'; s.progress.opened = true;
  const d = s.draft.dates[0]; const [first, second] = s.shortlist.dates[0].slots[0].candidates;
  first.category = 'Hiking area'; second.category = 'Pottery classes';
  const near = new Date(Date.parse(`${d.date}T12:00:00Z`) - 3 * 864e5); const far = new Date(near.getTime() - 20 * 864e5);
  assert.match(coupleView(s, { now: near }).dates[0].weather.dress, /Sturdy/);
  assert.equal(coupleView(s, { now: far }).dates[0].weather, undefined);
  assert.match(reminderDates(s, near)[0].wear, /Sturdy/);
  s.weatherCheck = { at: near.toISOString(), byDate: { [d.date]: { wet: true, highF: 60, lowF: 50 } } };
  assert.match(reminderDates(s, near)[0].wear, /umbrella.*Sturdy/);
  assert.equal(wearFor(s, d, near).kind, 'wet');
  assert.match(plannerView(s).dates[0].dress, /Sturdy/);
  d.stops[0].venueId = second.key;
  assert.match(dressNote(s, d), /messy/);
});

test('family with anyone under 13: no names kept, one link, two teams on one phone', async () => {
  const { createSeason, guestLinks, players } = await import('../lib/seasons.js');
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ results: [{ name: 'Testburg', admin1: 'Texas', country_code: 'US', latitude: 30.1, longitude: -95.4, timezone: 'America/Chicago', population: 90000 }] }), { headers: { 'content-type': 'application/json' } });
  try {
    const input = { area: 'Testburg, TX', mode: 'A', budget: 'mid', travelMinutes: 25, dates: [{ date: '2099-05-02', start: '13:00', end: '17:30' }], plannerName: 'Dana' };
    for (const youngest of ['kids', 'little']) {
      const s = await createSeason({ ...input, family: { youngest }, familySize: 4, group: true, guests: ['Maxine', 'Ivy'], partnerName: 'Maxine' });
      assert.ok(!/Maxine|Ivy/.test(JSON.stringify(s)), 'a name sent anyway is dropped');
      assert.deepEqual(guestLinks(s), []); assert.deepEqual(s.profile.family, { youngest, size: 4 });
      assert.deepEqual(players(s).map((p) => p.name), ['Grown-ups', 'Kids']);
      for (const familySize of [undefined, 1, 7, 2.5]) await assert.rejects(createSeason({ ...input, family: { youngest }, familySize, guests: ['Maxine'] }), (e) => /how many/.test(e.problems[0]));
    }
  } finally { globalThis.fetch = real; }
  const s = season(); s.profile.vibe = 'friends'; s.profile.family = { youngest: 'kids', size: 3 };
  const v = coupleView(s, { now: after });
  assert.equal(v.onePhone, 3); assert.deepEqual(v.names, { planner: 'Grown-ups', partner: 'Kids' });
});

// ---------- a day no places were found for ----------
function withEmptyDay() {
  const s = editable();
  s.profile.keepDates = 2;
  s.shortlist.dates.push({ date: '2027-01-09', start: '18:00', end: '22:00', template: null, error: 'No template could be filled with open, nearby, well-rated venues.' });
  s.profile.dates.push({ date: '2027-01-09', start: '18:00', end: '22:00' });
  return revalidate(s);
}
test('an unfilled day is in plain words, and hidden once the plan has all its dates', () => {
  const s = withEmptyDay();
  const d = plannerView(s).dates.find((x) => x.date === '2027-01-09');
  assert.equal(d.unplanned, true);
  assert.match(d.errors[0], /^Nothing good enough is open/);
  s.profile.keepDates = 1;
  assert.deepEqual(plannerView(s).dates.map((x) => x.date), ['2027-01-02']);
});
test('an unfilled day can be removed, put back and planned again, but has no text to edit', async () => {
  const s = withEmptyDay();
  assert.equal((await editSeason(s, { kind: 'text', date: '2027-01-09', field: 'clue', value: 'x' })).ok, false);
  assert.equal((await editSeason(s, { kind: 'remove', date: '2027-01-02' })).ok, false, 'the only planned date stays');
  assert.equal((await editSeason(s, { kind: 'remove', date: '2027-01-09' })).ok, true);
  assert.equal((await editSeason(s, { kind: 'restore', date: '2027-01-09' })).ok, true);
  // Both go on to look for places; with no clue writer here, that is where they stop.
  for (const e of [{ kind: 'move', newDate: '2027-01-09' }, { kind: 'time', start: '17:00' }]) {
    assert.match((await editSeason(s, { date: '2027-01-09', ...e })).errors[0], /clue writer is not connected/);
  }
});

test('calendar: a filled-in Google link for one date, with the surprise kept from the couple', async () => {
  const { googleCalendarFor } = await import('../lib/seasons.js');
  const s = season();
  const u = new URL(googleCalendarFor(s, 'couple', '2027-01-02'));
  assert.equal(u.host, 'calendar.google.com');
  assert.equal(u.searchParams.get('dates'), '20270103T000000Z/20270103T040000Z'); // 6pm to 10pm in Chicago
  assert.ok(!u.href.includes('Bistro'));
  assert.ok(googleCalendarFor(s, 'planner', '2027-01-02').includes('Secret+Bistro'));
  assert.ok(!googleCalendarFor({ ...s, profile: { ...s.profile, mode: 'B' } }, 'planner', '2027-01-02').includes('Bistro'), 'a surprised planner stays surprised');
  assert.equal(googleCalendarFor(s, 'couple', '2027-01-09'), null, 'a date that failed its checks is on no calendar');
});

test('turning reminders on sends a test, only to a real push service, and never claims one that failed', async () => {
  const { sendTest } = await import('../lib/push.js');
  const sub = (endpoint) => ({ endpoint, keys: { p256dh: 'a'.repeat(20), auth: 'b'.repeat(20) } });
  const got = []; const send = async (s, payload) => { got.push([s.endpoint, JSON.parse(payload).title]); };
  assert.equal(await sendTest(sub('https://web.push.apple.com/x'), { send }), true);
  assert.equal(await sendTest(sub('https://fcm.googleapis.com/fcm/send/x'), { send }), true);
  for (const bad of ['https://internal.example/x', 'https://evilfcm.googleapis.com.example/x', 'https://notfcm.googleapis.com/x']) assert.equal(await sendTest(sub(bad), { send }), false, bad);
  assert.equal(got.length, 2);
  assert.equal(await sendTest(sub('https://web.push.apple.com/x'), { send: async () => { throw Object.assign(new Error('gone'), { statusCode: 410 }); } }), false);
  assert.equal(await sendTest(sub('https://web.push.apple.com/x'), { send: null }), false);
});
