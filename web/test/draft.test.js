// What /start keeps on the phone, and when it says "welcome back".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { worthKeeping, readDraft, readAnswers, nextDateHref } from '../lib/draft.js';

const now = Date.parse('2027-01-02T12:00:00Z');
const blank = { area: '', dates: [], guests: [], planCount: 1 };

test('draft: only looking at /start is not a draft; a first answer is', () => {
  assert.equal(worthKeeping({ f: blank, step: 0 }), false);
  assert.equal(worthKeeping({ f: { ...blank, area: 'Spring' }, step: 0 }), true);
  assert.equal(worthKeeping({ f: { ...blank, guests: ['Jo'] }, step: 0 }), true);
  assert.equal(worthKeeping({ f: blank, step: 1 }), true);
  assert.equal(readDraft(JSON.stringify({ f: blank, step: 0, at: now }), now), null, 'empty ones saved before this rule are ignored too');
});

test('draft: old, broken or missing drafts are ignored', () => {
  const f = { ...blank, area: 'Spring' };
  assert.equal(readDraft(JSON.stringify({ f, step: 0, at: now }), now).f.area, 'Spring');
  assert.equal(readDraft(JSON.stringify({ f, step: 0, at: now - 31 * 864e5 }), now), null);
  assert.equal(readDraft('{oops', now), null);
  assert.equal(readDraft(null, now), null);
});

test('answers: only the plan they were sent for can offer to change them', () => {
  const raw = JSON.stringify({ token: 'p1', f: blank, at: now });
  assert.equal(readAnswers(raw, 'p1', now).token, 'p1');
  assert.equal(readAnswers(raw, 'p2', now), null);
  assert.equal(readAnswers(raw, undefined, now).token, 'p1');
});

test('next date: one date, with the town when it is known', () => {
  assert.equal(nextDateHref('The Woodlands, TX'), '/start?dates=1&area=The%20Woodlands%2C%20TX');
  assert.equal(nextDateHref(null), '/start?dates=1');
  assert.equal(nextDateHref('X', true), '/start?dates=1&area=X&for=family');
  assert.equal(nextDateHref('X', false, { kind: 'planner', token: 'tok' }), '/start?dates=1&area=X#with=p.tok');
  assert.equal(nextDateHref('X', false, { kind: 'planner', token: 'tok' }, 'snow'), '/start?dates=1&area=X&theme=snow#with=p.tok');
});
