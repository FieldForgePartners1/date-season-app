import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.chdir(mkdtempSync(path.join(tmpdir(), 'backup-test-')));
const { backUpPlans, restorePlan, memoryStore, alertIfWrong, backupStatus } = await import('../lib/backup.js');
const { deleteSeason } = await import('../lib/seasons.js');
const { store } = await import('../lib/store.js');

function memoryVault() {
  const m = new Map();
  return {
    m,
    async put(id, day, doc) { m.set(`${id}/${day}`, JSON.stringify(doc)); },
    async get(id, day) { return m.has(`${id}/${day}`) ? JSON.parse(m.get(`${id}/${day}`)) : null; },
    async copies() { const all = new Map(); for (const k of [...m.keys()].sort()) { const [id, day] = k.split('/'); all.set(id, [...(all.get(id) ?? []), { day, at: `${day}T09:20:00.000Z` }]); } return all; },
    async remove(id) { for (const k of m.keys()) if (k.startsWith(`${id}/`)) m.delete(k); },
  };
}
const plan = (id) => ({
  id, plannerToken: `planner-${id}-000`, coupleToken: `couple-${id}-0000`, status: 'live', draft: { title: `Plan ${id}` },
  push: { subs: [{ endpoint: 'x' }] }, emailLinks: [{ hash: 'eh', kind: 'planner', code: 'c' }], accounts: [{ hash: 'ah', kind: 'planner' }],
  feedback: [{ at: '1', text: 'hi' }], planPick: { plan: 'month' },
  memories: [{ id: 'm1', pathname: `memories/${id}/a.jpg`, kind: 'photo', caption: 'private words', shareWithTeam: true }, { id: 'm2', pathname: `memories/${id}/b.jpg`, kind: 'photo', caption: '', shareWithTeam: false }],
});
const day1 = new Date('2027-01-05T09:20:00Z'), day2 = new Date('2027-01-06T09:20:00Z');

test('a lost plan comes back with its links, sign-in and reminders', async () => {
  const db = memoryStore(), v = memoryVault();
  await db.put(plan('a')); await db.put(plan('b'));
  assert.deepEqual(await backUpPlans({ now: day1, db, v }), { plans: 2, copied: 2, restored: 2, errors: 0, missing: 0 });

  const fresh = memoryStore(); // the live store is gone
  await restorePlan(await v.get('a', '2027-01-05'), fresh, new Set(['memories/a/a.jpg'])); // b.jpg was deleted since
  const back = await fresh.byToken('coupleToken', 'couple-a-0000');
  assert.equal(back.draft.title, 'Plan a');
  for (const f of ['signups', 'push', 'plans', 'feedback', 'email-eh', 'acct-ah']) assert.deepEqual(await fresh.flagged(f), ['a'], f);
  assert.deepEqual(back.memories.map((m) => m.id), ['m1'], 'a deleted photo stays deleted');
});

test('captions and team sharing never reach a copy, and the live plan keeps them', async () => {
  const db = memoryStore(), v = memoryVault();
  await db.put(plan('a')); await backUpPlans({ now: day1, db, v });
  const copy = v.m.get('a/2027-01-05');
  assert.ok(!copy.includes('private words') && !copy.includes('"shareWithTeam":true'));
  assert.equal((await db.get('a')).memories[0].caption, 'private words');
});

test('deleting a plan deletes every copy, and a failure to do so keeps the plan', async () => {
  const v = memoryVault(); const s = plan('gone');
  await store.put(s);
  await backUpPlans({ now: day1, v }); await backUpPlans({ now: day2, v });
  assert.equal(v.m.size, 2);
  await assert.rejects(deleteSeason(s, { ...v, remove: async () => { throw new Error('down'); } }));
  assert.ok(await store.get('gone'));
  await deleteSeason(s, v);
  assert.equal(v.m.size, 0);
  assert.equal(await store.get('gone'), null);
  assert.equal((await backUpPlans({ now: day2, v })).missing, 0);
});

test('a plan deleted while it is being copied leaves no copy', async () => {
  const db = memoryStore(), v = memoryVault(); await db.put(plan('a'));
  const get = db.get; let reads = 0;
  db.get = async (id) => (reads++ ? null : get(id));
  const r = await backUpPlans({ now: day1, db, v });
  assert.deepEqual([v.m.size, r.copied, r.errors, r.missing], [0, 0, 0, 0]);
});

test('a plan that vanished without being deleted is reported, and so is a bad copy', async () => {
  const db = memoryStore(), v = memoryVault(); await db.put(plan('a')); await db.put(plan('b'));
  await backUpPlans({ now: day1, db, v });
  const after = memoryStore(); await after.put(plan('b'));
  const lost = await backUpPlans({ now: day2, db: after, v });
  assert.equal(lost.missing, 1);
  const corrupt = await backUpPlans({ now: day2, db: after, v: { ...v, get: async () => ({ ...plan('b'), status: 'x' }) } });
  assert.deepEqual([corrupt.restored, corrupt.errors], [0, 1]);
  const mail = [];
  assert.equal(await alertIfWrong(lost, async (...m) => mail.push(m)), true);
  assert.equal(await alertIfWrong({ plans: 1, copied: 1, restored: 1, errors: 0, missing: 0 }, async (...m) => mail.push(m)), false);
  assert.equal(mail.length, 1);
  assert.ok(!JSON.stringify(mail).includes('planner-'));
});

test('the team page can say when plans were last copied', async () => {
  const db = memoryStore(), v = memoryVault(); await db.put(plan('a'));
  await backUpPlans({ now: day1, db, v }); await backUpPlans({ now: day2, db, v });
  assert.deepEqual(await backupStatus(v), { on: true, plans: 1, last: '2027-01-06T09:20:00.000Z' });
  assert.deepEqual(await backupStatus(null), { on: false });
});
