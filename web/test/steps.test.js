// One stop at a time: what the couple's page and phone get at each point of the date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.chdir(mkdtempSync(path.join(tmpdir(), 'steps-test-')));
const { coupleView, tryUnlock, giveUp, takeStep, previewGuess, reminderDates, plannerView } = await import('../lib/seasons.js');
const { dueReminders } = await import('../lib/reminders.js');
const { challengeStops, promptFor, ANY_STOP } = await import('../lib/steps.js');

const DAY = '2027-01-02';
const at = (hm) => new Date(`${DAY}T${hm}:00-06:00`);
const STOPS = [
  { slot: 'competition', venueId: 'a', name: 'Pin Palace', address: '1 Main', arrive: '18:00', leave: '19:15', whatToDo: 'Loser picks the next song. Then head to Taco Temple.' },
  { slot: 'dinner', venueId: 'b', name: 'Taco Temple', address: '2 Main', arrive: '19:30', leave: '20:30', whatToDo: 'Order for each other.' },
  { slot: 'sweet stop', venueId: 'c', name: 'Cocoa Corner', address: '3 Main', arrive: '20:45', leave: '21:30', whatToDo: 'Share one cup.' },
];
const cand = (key, category, prev) => ({ key, venueId: key, category, votes: 90, name: STOPS.find((s) => s.venueId === key).name, ...(prev ? { minutesFromPrev: { [prev]: 9 } } : {}) });
const season = (more = {}) => ({
  id: 'st', plannerToken: 'p', coupleToken: 'c', status: 'live', names: {}, log: [],
  profile: { mode: 'A', theme: 'snow', timezone: 'America/Chicago', label: 'Town' },
  shortlist: { version: 'x', dates: [{ date: DAY, start: '18:00', end: '22:00', templateName: 'T', slots: [{ candidates: [cand('a', 'Bowling alley')] }, { candidates: [cand('b', 'Mexican restaurant', 'a')] }, { candidates: [cand('c', 'Dessert shop', 'b')] }] }] },
  draft: { title: 'S', opener: { teaser: 'o', keyword: 'MITTENS' }, finale: { text: 'end' },
    dates: [{ date: DAY, teaser: 't', clue: 'c', hint: 'h', keyword: 'ARROW', stops: STOPS, bookingTasks: [],
      challenges: [{ text: 'Photo: your silliest bowling pose', points: 5, capture: 'photo' }, { text: 'Rate the salsa', points: 3, stop: 2 }, { text: 'Film the Cocoa Corner sign', points: 5, stop: 1 }] }] },
  results: [{ date: DAY, ok: true, errors: [], warnings: [], stops: STOPS }],
  progress: { opened: true, unlocked: {}, hints: {}, challenges: {}, guesses: [] }, ...more,
});
const view = (s, now) => coupleView(s, { now }).dates[0];
const solve = async (s, now = at('10:00')) => { assert.equal((await tryUnlock(s, DAY, 'arrow', now)).ok, true); return s; };

test('solving opens the first stop only, and nothing sent to the page names a later one', async () => {
  const s = await solve(season());
  const d = view(s, at('10:01')), text = JSON.stringify(coupleView(s, { now: at('10:01') }));
  assert.deepEqual(d.stops.map((x) => x.name), ['Pin Palace']);
  assert.equal(d.stops[0].whatToDo, null, 'the one thing to do waits until they arrive');
  assert.deepEqual([d.step.i, d.step.total, d.step.longestHop, d.step.endsAt], [0, 3, 9, '21:30']);
  for (const secret of ['Taco', 'Cocoa', 'salsa', 'Loser']) assert.ok(!text.includes(secret), secret);
  assert.deepEqual([d.challenges.length, d.guessOffs.length], [0, 0]);
});

test('"We’re here" gives one thing to do; "What’s next?" opens one more stop', async () => {
  const s = await solve(season());
  assert.equal((await takeStep(s, DAY, { act: 'here', stop: 0 }, at('10:01'))).reason, 'too-early');
  assert.equal((await takeStep(s, DAY, { act: 'next', stop: 0 }, at('17:40'))).reason, 'not-yet', 'not before arriving');
  assert.equal((await takeStep(s, DAY, { act: 'here', stop: 0 }, at('17:40'))).ok, true);
  let d = view(s, at('17:41'));
  assert.equal(d.stops[0].whatToDo, 'Loser picks the next song.', 'the sentence naming a later stop is left out');
  assert.deepEqual(d.challenges.map((c) => c.index), [0], 'only this stop’s challenge');
  await takeStep(s, DAY, { act: 'next', stop: 0 }, at('19:20'));
  await takeStep(s, DAY, { act: 'next', stop: 0 }, at('19:20')); // a double tap, or the other phone
  d = view(s, at('19:21'));
  assert.deepEqual(d.stops.map((x) => x.name), ['Pin Palace', 'Taco Temple']);
  assert.ok(!JSON.stringify(d).includes('Cocoa'));
});

test('the prompt opens by itself around arrival, later when they run late; the next place never does', async () => {
  const s = await solve(season());
  assert.equal(view(s, at('17:52')).step.here, false);
  assert.equal(view(s, at('17:53')).step.here, true);
  assert.equal(view(s, at('21:50')).stops.length, 1, 'still on the first stop: no clock opens the second');
  await takeStep(s, DAY, { act: 'next', stop: 0 }, at('20:00')); // 45 minutes late, 15 minutes of travel planned
  assert.equal(view(s, at('20:14')).step.here, false);
  assert.equal(view(s, at('20:15')).stops[1].whatToDo, 'Order for each other.');
});

test('skip a closed stop, see the whole plan, and everything opens once the date is over', async () => {
  const s = await solve(season());
  await takeStep(s, DAY, { act: 'skip', stop: 0 }, at('17:30'));
  let d = view(s, at('17:31'));
  assert.deepEqual([d.step.i, d.stops[0].skipped], [1, true]);
  await takeStep(s, DAY, { act: 'all', stop: 1 }, at('17:32'));
  d = view(s, at('17:33'));
  assert.deepEqual([d.step, d.stops.length, d.challenges.length], [null, 3, 3]);
  const t = await solve(season());
  assert.equal(view(t, at('22:01')).stops.length, 3);
});

test('unsolved and given-up dates go one stop at a time too; dates solved before this keep the whole plan', async () => {
  const s = season();
  assert.equal(view(s, at('16:31')).stops.length, 1); // opened by itself
  assert.equal((await takeStep(s, DAY, { act: 'here', stop: 0 }, at('17:30'))).ok, true);
  const g = season(); await giveUp(g, DAY, at('15:30'));
  assert.equal(view(g, at('15:31')).step.total, 3);
  const old = season(); old.progress.unlocked[DAY] = at('10:00').toISOString();
  assert.deepEqual([view(old, at('17:00')).step, view(old, at('17:00')).stops.length], [null, 3]);
  assert.equal((await takeStep(season(), DAY, { act: 'here', stop: 0 }, at('15:00'))).reason, 'not-open');
});

test('phones get the one thing to do around arrival, then a nudge that names nothing', async () => {
  const s = await solve(season());
  const due = (now) => dueReminders(s, reminderDates(s, now), now).filter((r) => /^(do|go)/.test(r.kind));
  assert.equal(due(at('17:45')).length, 0);
  assert.deepEqual(due(at('18:00')).map((r) => [r.kind, r.body]), [['do0', 'Loser picks the next song.']]);
  s.push = { subs: [], sent: { [`${DAY}:do0`]: 'x' } };
  assert.equal(due(at('18:15')).length, 0, 'once');
  assert.deepEqual(due(at('19:15')).map((r) => r.kind), ['go0']);
  assert.ok(!/Taco|Cocoa/.test(JSON.stringify(due(at('19:15')))));
  await takeStep(s, DAY, { act: 'next', stop: 0 }, at('19:16'));
  assert.equal(due(at('19:20')).length, 0);
  assert.equal(due(at('19:31'))[0].body, 'Order for each other.');
  await takeStep(s, DAY, { act: 'here', stop: 1 }, at('19:32'));
  assert.equal(due(at('19:33')).length, 0, 'already on their screen');
});

test('challenges find their stop, and a prompt is never left empty', () => {
  const order = [{ text: 'High five' }, { text: 'Thumb war' }, { text: 'Trade socks' }];
  assert.deepEqual(challengeStops(order, STOPS), [0, 1, 2]);
  assert.deepEqual(challengeStops([{ text: 'Meet at Taco Temple', stop: 1 }], STOPS), [1], 'a named place beats the number');
  assert.equal(promptFor([{ name: 'Pin Palace', whatToDo: 'Then Taco Temple.' }, STOPS[1]], 0), ANY_STOP);
});

test('a preview walks the stops without saving; the planner still sees them all', () => {
  const s = season();
  let r = previewGuess(s, DAY, 'arrow');
  assert.equal(r.view.dates[0].stops.length, 1);
  for (const [act, stop] of [['here', 0], ['next', 0]]) r = previewGuess(s, DAY, '', { revealed: r.revealed, steps: r.steps, step: { act, stop } });
  assert.deepEqual([r.view.dates[0].stops.length, r.view.dates[0].step.i], [2, 1]);
  assert.equal(s.progress.steps, undefined);
  assert.doesNotThrow(() => previewGuess(s, DAY, '', { revealed: [DAY], steps: { [DAY]: { open: 99, here: 'x', skipped: 'y' } }, step: { act: 'zz' } }));
  assert.equal(plannerView(s).dates[0].stops.length, 3);
});
