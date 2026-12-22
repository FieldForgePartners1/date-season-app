// Run from a temp folder so the file store writes there, not into the real .data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.chdir(mkdtempSync(path.join(tmpdir(), 'season-test-')));
const { coupleView, plannerView, tryUnlock, useHint, toggleChallenge, points } = await import('../lib/seasons.js');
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
const before = new Date('2027-01-02T14:59:00Z'); // 8:59am Chicago
const after = new Date('2027-01-02T15:01:00Z');  // 9:01am Chicago

test('the couple never receives answers, venues or booking tasks before unlocking', () => {
  const s = season(); s.progress.opened = true;
  const text = JSON.stringify(coupleView(s, { now: after }));
  for (const secret of ['POLAROID', 'MITTENS', 'Secret Bistro', 'Book Secret']) assert.ok(!text.includes(secret), secret);
  assert.ok(text.includes('DIAL POOR')); // clue is open after 9am
  assert.ok(!JSON.stringify(coupleView(s, { now: before })).includes('DIAL POOR')); // not before
});

test('failed dates are never shown to the couple', () => {
  const s = season(); s.progress.opened = true;
  assert.deepEqual(coupleView(s, { now: after }).dates.map((d) => d.date), ['2027-01-02']);
});

test('a date cannot be unlocked before 9am on the day, even with the right word', async () => {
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

test('nothing is visible or unlockable until the planner approves', async () => {
  const s = season(); s.status = 'ready'; await store.put(s);
  assert.deepEqual(coupleView(s, { now: after }).dates, []);
  assert.equal((await tryUnlock(s, 'opener', 'MITTENS', after)).reason, 'not-live');
});
