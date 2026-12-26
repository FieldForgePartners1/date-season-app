import test from 'node:test';
import assert from 'node:assert/strict';
import { recordVisit, visitStats } from '../lib/visits.js';
import { moveRedirects } from '../lib/site.js';

const memory = () => {
  const m = new Map();
  return { flag: async (n, id) => { m.set(n, (m.get(n) ?? new Set()).add(id)); }, flagged: async (n) => [...(m.get(n) ?? [])], size: () => m.size };
};
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = new Date('2026-12-23T12:00:00Z');

test('only known events and well-formed ids are stored', async () => {
  const db = memory();
  for (const bad of [{ event: 'nope', visit: id(1) }, { event: 'view', visit: '../../seasons/x' }, { event: 'view' }, { event: 'view', visit: ['x'] }, undefined]) assert.equal(await recordVisit(bad, now, db), false);
  assert.equal(db.size(), 0);
});

test('visits count once each, and finishing is credited to the route that visit clicked', async () => {
  const db = memory();
  const hit = (event, n, at = now) => recordVisit({ event, visit: id(n) }, at, db);
  for (const n of [1, 2, 3]) await hit('view', n);
  await hit('card-friends', 1); await hit('card-friends', 1); await hit('card-friends', 2);
  await hit('hero', 2); await hit('planned', 1);
  await hit('view', 9, new Date('2026-10-01T12:00:00Z')); // too old
  const s = await visitStats(30, now, db);
  assert.deepEqual([s.views, s.clicked, s.finished], [3, 2, 1]);
  const r = Object.fromEntries(s.routes.map((x) => [x.id, [x.clicks, x.finished]]));
  assert.deepEqual(r['card-friends'], [2, 1]);
  assert.deepEqual(r.hero, [1, 0]);
});

// Moving to a new address (docs/DOMAIN-MOVE.md)
test('nothing forwards while the site is still on its first address', () => {
  assert.deepEqual(moveRedirects('https://mallowdates.com'), []);
});

test('after a move, public pages forward and private links never do', () => {
  const r = moveRedirects('https://example.com');
  assert.equal(r.find((x) => x.source === '/pricing').destination, 'https://example.com/pricing');
  for (const x of r) {
    assert.equal(x.has[0].value, 'mallowdates\\.com', 'only the old address forwards, so the new one cannot loop');
    assert.doesNotMatch(x.source, /^\/(p|s|m|me|auth|cal|api|login)(\/|$)|:path|\*/);
  }
});
