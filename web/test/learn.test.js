// What a new plan takes from an earlier one, and what it must not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.chdir(mkdtempSync(path.join(tmpdir(), 'learn-test-')));
const { learnFrom, tasteOf, pastPlans } = await import('../lib/learn.js');
const { setVerdict, plannerView, coupleView, updateSettings, deleteSeason } = await import('../lib/seasons.js');
const { circleOf, samePeople, againHash, readAgain } = await import('../lib/again.js');
const { store } = await import('../lib/store.js');

const NOW = new Date('2027-02-01T12:00:00Z');
let n = 0;
// Two dates: one behind them (Jan 2), one still ahead (Mar 6).
async function plan({ names = { planner: 'Wes', partner: 'Heathyr' }, vibe = 'romantic', mode = 'A', learned, ...rest } = {}) {
  const id = `s${++n}`;
  const win = (date, templateName, v) => ({ date, start: '18:00', end: '22:00', templateName, slots: [{ role: 'x', candidates: [{ key: 'v1', venueId: v, name: v }] }] });
  const d = (date, keyword) => ({ date, teaser: 't', clue: 'c', hint: 'h', keyword, stops: [{ venueId: 'v1', arrive: '18:00', leave: '19:00', whatToDo: 'x' }] });
  const s = {
    id, plannerToken: `planner-token-${id}`, coupleToken: `couple-token-${id}`, createdAt: `2027-01-01T00:00:${String(n).padStart(2, '0')}Z`, status: 'live', names, log: [],
    profile: { mode, vibe, theme: 'snow', timezone: 'America/Chicago', label: 'Town', ...(learned ? { moreOf: learned.moreOf, lessOf: learned.lessOf, did: learned.did, been: learned.been } : {}) },
    ...(learned ? { learned } : {}),
    shortlist: { version: 'x', dates: [win('2027-01-02', 'Game night out', 'bowl'), win('2027-03-06', 'Three-stop food crawl', 'SECRET-TACOS')] },
    draft: { title: 'Two Nights', opener: { teaser: 'o', keyword: 'O' }, dates: [d('2027-01-02', 'A'), d('2027-03-06', 'B')], finale: {} },
    results: ['2027-01-02', '2027-03-06'].map((date) => ({ date, ok: true, errors: [], warnings: [], stops: [] })),
    progress: { opened: true, unlocked: {}, hints: {}, challenges: {}, guesses: [] }, ...rest,
  };
  return store.put(s);
}
const from = (s, kind = 'planner') => ({ kind, token: kind === 'planner' ? s.plannerToken : s.coupleToken });
const couple = { vibe: 'romantic', partnerName: 'Heathyr' };

test('a new plan for the same two takes what they rated and where they went', async () => {
  const s = await plan(); await setVerdict(s, '2027-01-02', 'more', NOW);
  const l = await learnFrom({ ...couple, again: from(s) }, NOW);
  assert.deepEqual(l, { from: s.id, moreOf: ['Game night out'], lessOf: [], did: ['Game night out'], been: ['bowl'], themes: ['snow'], answers: ['O', 'A', 'B'], lastKinds: ['Game night out', 'Three-stop food crawl'] });
  assert.equal(await learnFrom(couple, NOW), null, 'not asked for, not carried');
  assert.equal(await learnFrom({ ...couple, again: { kind: 'planner', token: 'made-up-token-1' } }, NOW), null);
});

test('a date still ahead never leaks its place through a new plan', async () => {
  const s = await plan({ mode: 'B' });
  for (const kind of ['planner', 'couple']) {
    assert.ok(!JSON.stringify(await learnFrom({ ...couple, again: from(s, kind) }, NOW)).includes('SECRET-TACOS'));
    assert.ok(!/SECRET-TACOS|food crawl/.test(JSON.stringify(await pastPlans([from(s, kind)], NOW))));
  }
});

test('the next plan knows every answer they have had, and nobody can read them there', async () => {
  const one = await plan();
  const two = await plan({ learned: await learnFrom({ ...couple, again: from(one) }, NOW) });
  two.draft.dates[0].keyword = 'LANTERN'; two.draft.dates[1].keyword = 'A';
  assert.deepEqual((await tasteOf(two, NOW)).answers, ['B', 'O', 'LANTERN', 'A'], 'all plans in the chain, dates ahead included');
  for (const mode of ['A', 'B']) {
    const s = await plan({ mode, learned: { from: 'gone', moreOf: [], lessOf: [], did: [], been: ['x'], themes: [], answers: ['SHADOWPUPPET'], lastKinds: ['Pick a story for each other, then a treat'] } });
    Object.assign(s.profile, { hadAnswers: ['SHADOWPUPPET'], lastKinds: ['Pick a story for each other, then a treat'] });
    assert.ok(!/SHADOWPUPPET|Pick a story/.test(JSON.stringify([plannerView(s), coupleView(s, { now: NOW }), await pastPlans([from(s)], NOW)])), mode);
  }
});

test('a plan is offered next time even before its first date', async () => {
  const s = await plan();
  assert.equal((await pastPlans([from(s)], new Date('2026-12-30T12:00:00Z'))).length, 1);
});

test('tastes stay inside one relationship', async () => {
  const s = await plan(); await setVerdict(s, '2027-01-02', 'more', NOW);
  const again = from(s);
  assert.equal(await learnFrom({ vibe: 'friends', partnerName: 'Heathyr', again }, NOW), null);
  assert.equal(await learnFrom({ vibe: 'friends', group: true, guests: ['Heathyr', 'Jo', 'Al'], again }, NOW), null);
  assert.equal(await learnFrom({ vibe: 'friends', family: { youngest: 'adults' }, guests: ['Heathyr'], again }, NOW), null);
  assert.equal(await learnFrom({ vibe: 'romantic', partnerName: 'Dana', again }, NOW), null, 'someone new');
  assert.ok(await learnFrom({ vibe: 'playful', partnerName: ' heathyr ', again }, NOW));
  assert.ok(await learnFrom({ vibe: 'romantic', partnerName: 'Wes', again: from(s, 'couple') }, NOW), 'the partner can plan the next one');
});

test('a kept plan, a wrapped gift and an unshared plan give a link holder nothing', async () => {
  const kept = await plan({ kept: true });
  assert.equal(await learnFrom({ ...couple, again: from(kept, 'couple') }, NOW), null);
  assert.ok(await learnFrom({ ...couple, again: from(kept) }, NOW));
  const gift = await plan({ gift: { opensOn: '2027-02-14' } });
  assert.equal(await learnFrom({ ...couple, again: from(gift, 'couple') }, NOW), null);
  assert.deepEqual(await pastPlans([from(kept, 'couple'), from(gift, 'couple'), from(await plan({ status: 'ready' }))], NOW), []);
});

test('learning adds up month after month, late ratings count, and the newest word wins', async () => {
  const one = await plan();
  const two = await plan({ learned: await learnFrom({ ...couple, again: from(one) }, NOW) });
  await setVerdict(one, '2027-01-02', 'more', NOW); // rated after the next plan was made
  assert.deepEqual((await tasteOf(two, NOW)).moreOf, ['Game night out']);
  await setVerdict(two, '2027-01-02', 'less', NOW);
  const t = await tasteOf(two, NOW);
  assert.deepEqual([t.moreOf, t.lessOf], [[], ['Game night out']]);
  // Offered once, through the latest plan, whichever link they came from.
  const offered = await pastPlans([from(one, 'couple'), from(two), from(two, 'couple')], NOW);
  assert.equal(offered.length, 1);
  assert.equal(offered[0].token, two.plannerToken);
  assert.ok(offered[0].tokens.includes(one.coupleToken));
  assert.equal(offered[0].who, 'Heathyr');
});

test('deleting an earlier plan keeps only the copy the later plan took', async () => {
  const one = await plan(); await setVerdict(one, '2027-01-02', 'more', NOW);
  const two = await plan({ learned: await learnFrom({ ...couple, again: from(one) }, NOW) });
  await deleteSeason(one);
  assert.deepEqual((await tasteOf(two, NOW)).moreOf, ['Game night out']);
});

test('the planner sees what carried over; a surprised planner and the partner do not', async () => {
  const learned = { from: 'x', moreOf: ['Game night out'], lessOf: [], did: [], been: ['bowl-id'] };
  const a = plannerView(await plan({ learned }));
  assert.deepEqual(a.learned, { moreOf: ['Game night out'], lessOf: [], been: true, hidden: false });
  assert.ok(!JSON.stringify(a).includes('bowl-id'));
  const b = await plan({ learned, mode: 'B' });
  b.shortlist.dates = b.shortlist.dates.map((d) => ({ ...d, templateName: 'Other' }));
  assert.equal(plannerView(b).learned.hidden, true);
  assert.ok(!JSON.stringify(plannerView(b)).includes('Game night out'));
  assert.ok(!/Game night out|bowl-id/.test(JSON.stringify(coupleView(b, { now: NOW }))));
});

test('turning a couple plan into a friends plan drops what the couple taught it', async () => {
  const s = await plan({ learned: { from: 'x', moreOf: ['Candlelit dinner at home'], lessOf: [], did: [], been: ['a'], answers: ['ROSE'], lastKinds: ['Game night out'] } });
  Object.assign(s.profile, { hadAnswers: ['ROSE'], lastKinds: ['Game night out'] });
  await updateSettings(s, { vibe: 'playful' });
  assert.ok(s.learned);
  await updateSettings(s, { vibe: 'friends' });
  assert.equal(s.learned, undefined);
  assert.deepEqual([s.profile.moreOf, s.profile.been, s.profile.hadAnswers, s.profile.lastKinds], [[], [], [], []]);
});

test('groups: names come back without the person asking, and a mostly new crowd starts fresh', async () => {
  const guests = [{ key: 'aaa', name: 'Ana' }, { key: 'bbb', name: 'Jo' }, { key: 'ccc', name: 'Al' }];
  const s = await plan({ vibe: 'friends', names: { planner: 'Wes', partner: '' }, guests, profile: { mode: 'A', vibe: 'friends', party: { kind: 'group', size: 4 }, timezone: 'America/Chicago', theme: 'snow' } });
  const [mine] = await pastPlans([from(s)], NOW);
  assert.deepEqual(mine.guests, ['Ana', 'Jo', 'Al']);
  assert.deepEqual((await pastPlans([{ kind: 'couple', token: `${s.coupleToken}~bbb` }], NOW))[0].guests, ['Wes', 'Ana', 'Al']);
  const g = (names) => learnFrom({ group: true, vibe: 'friends', guests: names, again: from(s) }, NOW);
  assert.ok(await g(['Ana', 'Jo', 'Kim']));
  assert.equal(await g(['Kim', 'Lee', 'Max']), null);
});

test('rules shared with the signup screen', () => {
  assert.equal(circleOf({ vibe: 'playful' }), 'couple');
  assert.equal(circleOf({ family: { youngest: 'kids' }, group: true }), 'family');
  assert.equal(samePeople(['Wes', ''], ['Dana']), true, 'can’t tell, so trust them');
  assert.deepEqual(readAgain(againHash('couple', 'abcdefghij_-~xyz')), { kind: 'couple', token: 'abcdefghij_-~xyz' });
  assert.equal(readAgain('#with=p.<script>'), null);
});
