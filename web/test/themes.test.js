import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.chdir(mkdtempSync(join(tmpdir(), 'themes-'))); // the file store writes under the current folder
const { THEMES, themeBrief } = await import('@date-season/engine/themes');
const { validateSeason } = await import('@date-season/engine');
const { SYSTEM } = await import('@date-season/engine/prompt');
const { THEME_CODES, themeCipher, cipherFor } = await import('../lib/cipher.js');
const { SNOWED, GUESTS } = await import('../lib/codeWords.js');
const { GAMES, ARTICLES, SPARE, DROP_NAMES } = await import('../lib/themeData.js');
const { addTheme, themesToTry, themedSeen } = await import('../lib/themed.js');
const { themeFacts, sound, soundDrop } = await import('../lib/localFacts.js');
const { coupleView, plannerView, maxPoints, takeStep } = await import('../lib/seasons.js');
const { shiftDays } = await import('../lib/schedule.js');
const { learnFrom } = await import('../lib/learn.js');
const { store } = await import('../lib/store.js');
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const IDS = Object.keys(THEMES);

test('every theme has all its parts', () => {
  for (const id of IDS) {
    for (const k of ['pitch', 'clues', 'play', 'voice']) assert.ok(THEMES[id][k], `${id} ${k}`);
    assert.ok(THEMES[id].pitch.length <= 60, id);
    assert.ok(THEME_CODES[id] && DROP_NAMES[id] && ARTICLES[id].length >= 8 && GAMES[id].length === 6);
    assert.equal(SPARE[id].asks.length, 5); assert.equal(SPARE[id].drops.length, 5);
    assert.ok(themeBrief(id).clueStyle);
    // A fact on the page must not answer one of the theme's own questions.
    for (const a of SPARE[id].asks) for (const d of SPARE[id].drops) assert.ok(!new RegExp(`\\b${a.answer}\\b`).test(d.text), `${d.text} answers ${a.q}`);
    for (const a of SPARE[id].asks) assert.ok(a.q.endsWith('?') && !a.q.includes(String(a.answer)) && Number.isInteger(a.answer) && a.url.startsWith('https://en.wikipedia.org/wiki/'), a.q);
  }
  assert.match(SYSTEM, /clueStyle/);
});

test('theme codes: each solves from its text alone, and never shows the answer', () => {
  const body = (t) => t.split('\n').slice(1);
  const snow = Object.entries(SNOWED).flatMap(([l, list]) => list.map((x) => { assert.ok(x.includes(`[${l}]`), x); return [x.replace(/\[.\]/, '❄\uFE0E'), l]; }));
  assert.equal(new Set(snow.map(([x]) => x)).size, snow.length, 'no two letters share a snowed-in word');
  const solve = {
    valentines: (t) => body(t).map((l) => { const [c, a] = l.split(' '); return AZ[(AZ.indexOf(c) + (a[0] === '→' ? 1 : -1) * a.length + 26) % 26]; }).join(''),
    snow: (t) => body(t).map((l) => new Map(snow).get(l)).join(''),
    leprechaun: (t) => body(t).map((l) => AZ[l.split(' ').reduce((n, x, i) => n + (x === '●' ? [16, 8, 4, 2, 1][i] : 0), 0) - 1]).join(''),
    jester: (t) => body(t).map((l) => { const hit = new Set([...l].flatMap((c, i) => (GUESTS.includes(l.slice(0, i) + l.slice(i + 1)) ? [c] : []))); assert.equal(hit.size, 1, l); return [...hit][0]; }).join(''),
  };
  for (const id of IDS) for (const w of [AZ, 'PIZZA', 'LANTERN', 'MOON', 'BANANA', 'ZZ', 'SNOW', 'ARROW', 'PARADE', 'GOLD', 'WORD']) for (let i = 0; i < 9; i++) {
    const c = themeCipher(w, shiftDays('2027-01-02', i), id);
    assert.ok(!c.text.toUpperCase().replace(/[^A-Z]/g, '').includes(w), `${id} shows ${w}`);
    if (c.kind === id) assert.equal(solve[id](c.text), w, `${id} ${w}`);
    else assert.deepEqual(c, cipherFor(w, shiftDays('2027-01-02', i), 2));
  }
  assert.equal(themeCipher('LANTERN', '2027-01-02', 'snow').kind, 'snow');
});

const cand = (key, name) => ({ key, name, venueId: key, category: 'Cafe' });
function season(theme = 'snow', { themed = true, ...rest } = {}) {
  const dates = ['2027-01-02', '2027-01-09'];
  return {
    id: 'abc123', plannerToken: 'p1', coupleToken: 'c1', status: 'live', createdAt: '2026-12-28T00:00:00Z', codes: 2, ...(themed ? { themed: 1 } : {}),
    names: { planner: 'A', partner: 'B' },
    profile: { mode: 'A', vibe: 'romantic', theme, timezone: 'America/Chicago', label: 'Town', clueStyle: 'sequence', dates: dates.map((date) => ({ date })), home: {}, travel: { minutes: 25 } },
    shortlist: { dates: dates.map((date) => ({ date, start: '18:00', end: '22:00', template: 't', templateName: 'Dinner', slots: [{ candidates: [cand('v1', 'Secret Bistro')] }, { candidates: [cand('v2', 'Hidden Arcade')] }] })) },
    draft: { title: 'T', opener: { teaser: 'x', keyword: 'MITTENS' }, finale: { text: 'end' }, dates: dates.map((date, i) => ({ date, teaser: 'tease', clue: 'clue', hint: 'hint', keyword: ['POLAROID', 'LANTERN'][i], stops: [], challenges: [{ text: 'one', points: 5, stop: 1 }, { text: 'two', points: 5, stop: 2 }] })) },
    results: dates.map((date) => ({ date, ok: true, errors: [], warnings: [], stops: [{ venueId: 'v1', name: 'Secret Bistro', arrive: '18:00', leave: '19:30' }, { venueId: 'v2', name: 'Hidden Arcade', arrive: '19:45', leave: '21:30' }] })),
    log: [], progress: { opened: true, unlocked: {}, hints: {}, challenges: {}, guesses: [] }, ...rest,
  };
}

test('a new plan gets a game, a question, a fact per date and one themed code; running it again changes nothing', () => {
  for (const id of IDS) {
    const s = addTheme(season(id));
    const [a, b] = s.draft.dates;
    assert.equal(a.challenges.length, 3); assert.ok(a.challenges[2].game && a.challenges[2].game !== b.challenges[2].game);
    assert.ok(a.themed.ask.q !== b.themed.ask.q && a.themed.drop.text !== b.themed.drop.text);
    assert.deepEqual([!!a.themed.code, !!b.themed.code], [true, false]);
    const was = structuredClone(s);
    assert.deepEqual(addTheme(s), was);
  }
});

test('plans made before this stay exactly as they were', () => {
  const s = season('snow', { themed: false }), was = structuredClone(s);
  assert.deepEqual(addTheme(s), was);
  const v = coupleView(s, { now: new Date('2027-01-01T13:00:00Z') });
  assert.equal(v.dates[0].drop, undefined);
  assert.equal(v.dates[0].cipher.text, cipherFor('POLAROID', '2027-01-02', 2).text);
  s.progress.unlocked['2027-01-02'] = 'x';
  assert.deepEqual(coupleView(s, { now: new Date('2027-01-03T13:00:00Z') }).dates[0].guessOffs.map((g) => g.id), ['g1', 'g2']);
});

test('on the page: code and fact with the first clue, game from the first stop, the question at the last', async () => {
  const s = addTheme(season('snow')); await store.put(s);
  assert.equal(coupleView(s, { now: new Date('2026-12-30T12:00:00Z') }).dates[0].drop, undefined);
  const open = coupleView(s, { now: new Date('2026-12-31T14:00:00Z') }).dates[0];
  assert.match(open.cipher.text, /snowed in/); assert.ok(open.drop.text && open.drop.source.url);
  assert.ok(!JSON.stringify(open).includes(s.draft.dates[0].themed.ask.q));
  s.progress.unlocked['2027-01-02'] = 'x'; s.progress.steps = { '2027-01-02': { open: 0, at: {}, here: {}, skipped: [] } };
  const now = new Date('2027-01-03T00:30:00Z'); // 6:30pm
  const at = () => coupleView(s, { now }).dates[0];
  assert.deepEqual(at().challenges.map((c) => !!c.game), [false, true]);
  assert.deepEqual(at().guessOffs.map((g) => g.id), ['g1', 'g2']);
  await takeStep(s, '2027-01-02', { act: 'next', stop: 0 }, now);
  await takeStep(s, '2027-01-02', { act: 'here', stop: 1 }, now);
  const g = at().guessOffs.at(-1);
  assert.equal(g.id, 'g3'); assert.equal(g.theme, 'First Snow'); assert.equal(g.answer, null);
  assert.ok(!JSON.stringify(at()).includes(`"answer":${s.draft.dates[0].themed.ask.answer}`));
  assert.ok(maxPoints(s) > maxPoints(season('snow', { themed: false })));
});

test('a fact that holds the answer, or names a stop, is not shown', () => {
  const s = addTheme(season('snow'));
  const d = s.draft.dates[0], now = new Date('2026-12-31T14:00:00Z');
  d.themed.drop = { text: 'Somebody once drew a lantern in the snow and it stayed.', source: 'x', url: 'https://x' };
  assert.ok(coupleView(s, { now }).dates[0].drop);
  d.keyword = 'LANTERN'; assert.equal(coupleView(s, { now }).dates[0].drop, undefined);
  d.keyword = 'X'; d.themed.drop.text = 'The Secret Bistro opened in winter.'; assert.equal(coupleView(s, { now }).dates[0].drop, undefined);
});

test('a fact about the kind of place they are going to is never picked', () => {
  const rink = (category) => { const s = season('snow'); s.themeFacts = { asks: [], drops: [{ text: 'Ice skates were once made of bone.', source: 'Ice skating', url: 'https://en.wikipedia.org/wiki/Ice_skating' }] }; for (const d of s.shortlist.dates) d.slots[1].candidates = [{ ...cand('v2', 'Hidden Arcade'), category }]; return addTheme(s).draft.dates.map((d) => d.themed.drop?.text); };
  assert.ok(rink('Cafe').some((t) => /skates/.test(t)));
  const near = rink('Ice skating rink');
  assert.ok(near.every((t) => t && !/skat/i.test(t)), near.join());
});

test('the checker lets every game through, for friends and for families with kids, and keeps its 2 to 4 rule', () => {
  for (const id of IDS) for (const [name, text] of GAMES[id]) for (const extra of [{ vibe: 'friends' }, { vibe: 'friends', family: { youngest: 'little', size: 3 } }]) {
    const s = season(id);
    Object.assign(s.profile, extra);
    const run = (d) => validateSeason(s.profile, s.shortlist, { ...s.draft, dates: [d] })[0].errors;
    const base = s.draft.dates[0];
    assert.deepEqual(run({ ...base, challenges: [...base.challenges, { text, points: 6, stop: 1, game: name }] }), run(base), name);
  }
  // Two bonus spots and the game is a normal date. Counting the game as a third bonus blocked every swap and edit.
  const s = season('snow');
  const bonus = (n) => Array.from({ length: n }, (_, i) => ({ text: 'photo', points: 6, bonusKey: `b${i}` }));
  const tooMany = (n) => { const d = s.draft.dates[0]; return validateSeason(s.profile, s.shortlist, { ...s.draft, dates: [{ ...d, challenges: [...d.challenges, ...bonus(n), { text: 'game', points: 6, stop: 1, game: 'G' }] }] })[0].errors.includes('more than 2 bonus challenges'); };
  assert.equal(tooMany(2), false); assert.equal(tooMany(3), true);
});

test('sizes in questions and facts are in US units', () => {
  const lines = ['The largest snowflake on record was 15 inches wide, or 38 cm, and fell in Montana.', 'A racing pigeon once flew 1800 km to get home to its loft.'];
  const q = (unit, answer, quote, text) => sound({ q: text, unit, answer, quote }, lines, { kind: 'theme' });
  assert.ok(q('inches', 15, 'largest snowflake on record was 15 inches wide', 'How many inches wide was the largest snowflake on record?'));
  assert.equal(q('cm', 38, 'was 15 inches wide, or 38 cm', 'How wide was the largest snowflake on record?'), null);
  assert.equal(q('kilometers', 1800, 'A racing pigeon once flew 1800 km', 'How far did a racing pigeon fly to get home?'), null);
  assert.equal(soundDrop({ text: 'A racing pigeon once flew 1800 km to get home to its loft.', quote: 'A racing pigeon once flew 1800 km' }, lines, {}), null);
});

test('the next plan: other games and facts in the same theme, and the themes they have not had', async () => {
  const one = addTheme(season('jester')); await store.put(one);
  const had = themedSeen(one);
  const two = addTheme({ ...season('jester'), themedHad: had });
  for (const d of two.draft.dates) for (const x of [d.themed.ask.q, d.themed.drop.text, d.challenges[2].game]) assert.ok(!had.includes(x), x);
  assert.deepEqual(themesToTry(one).map((t) => t.id), ['valentines', 'snow', 'leprechaun']);
  const after = new Date('2027-02-01T00:00:00Z');
  const learned = await learnFrom({ plannerName: 'A', partnerName: 'B', vibe: 'romantic', again: { kind: 'planner', token: 'p1' } }, after);
  assert.deepEqual(learned?.themes, ['jester']);
  const next = season('snow', { learned });
  assert.deepEqual(themesToTry(next).map((t) => t.id), ['valentines', 'leprechaun']);
  assert.equal(coupleView(next, { now: new Date('2027-01-01T00:00:00Z') }).themesToTry, undefined, 'only once every date is over');
  assert.equal(coupleView(next, { now: after }).themesToTry.length, 2);
  assert.equal(plannerView(next).themesToTry.length, 2);
  assert.equal(themesToTry(season('snow', { learned: { themes: IDS } })).length, 3, 'had them all: any but this one');
});

test('questions and facts for the theme are quoted, checked twice, and never stop a plan', async () => {
  const text = 'The snowwoman built in Bethel in 2008 stood 122 feet in height and was named Olympia.\nMagono and Lee sorted fresh snow crystals into 80 distinct shapes in their work.';
  const read = async () => ({ title: 'Snowman', url: 'https://w/Snowman', text });
  const written = { asks: [{ q: 'How many feet tall was the snowwoman built in Bethel?', unit: 'feet', answer: 122, quote: 'stood 122 feet in height and was named Olympia' }, { q: 'How many people built it?', unit: 'people', answer: 60, quote: 'made up by the writer entirely' }],
    drops: [{ text: 'A pair of scientists sorted snow crystals into 80 distinct shapes.', quote: 'sorted fresh snow crystals into 80 distinct shapes' }, { text: 'The giant snowwoman in Bethel stood 122 feet tall and had a name.', quote: 'stood 122 feet in height and was named Olympia' }, { text: 'There are 90 distinct shapes of snow crystal, they say.', quote: 'sorted fresh snow crystals into 80 distinct shapes' }] };
  const complete = async (sys) => JSON.stringify(sys.startsWith('You write') ? written : sys.startsWith('You check trivia') ? [{ n: 122 }] : [{ ok: true }, { ok: true }]);
  const ask = { theme: 'First Snow', titles: ['Snowman'], count: 2 };
  const got = await themeFacts(ask, { complete, read });
  assert.deepEqual(got.asks.map((x) => x.answer), [122]);
  assert.deepEqual(got.drops.map((x) => x.text), [written.drops[0].text], 'not the one that answers a question, nor the wrong number');
  assert.equal((await themeFacts(ask, { read, complete: async (sys) => JSON.stringify(sys.startsWith('You write') ? written : [{ n: 5 }, { ok: false }]) })).asks.length, 0);
  assert.deepEqual(await themeFacts(ask, { read, complete: async () => { throw new Error('busy'); } }), { asks: [], drops: [] });
  assert.equal(soundDrop({ text: 'A place called Hidden Arcade has 80 distinct shapes.', quote: 'into 80 distinct shapes' }, text.split('\n'), { names: ['Hidden Arcade'] }), null);
  // What was made for the plan is used first.
  const s = addTheme(season('snow', { themeFacts: got }));
  assert.equal(s.draft.dates[0].themed.ask.answer, 122); assert.equal(s.draft.dates[0].themed.drop.source, 'Snowman');
});
