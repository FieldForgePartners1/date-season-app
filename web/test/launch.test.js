// What must stay true for the site to be found, and for private pages not to be.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import robots from '../app/robots.js';
import sitemap from '../app/sitemap.js';
import config from '../next.config.mjs';
import { INDEXED, publicPage, siteGraph, crumbs } from '../lib/seo.js';
import { pepper } from '../lib/session.js';
import { planRefused, HOURLY_PER_VISITOR } from '../lib/plan-budget.js';
import { FAMILY_OPEN, withoutFamily } from '../lib/family-open.js';

const src = (p) => readFile(new URL(`../app${p === '/' ? '' : p}/page.js`, import.meta.url), 'utf8');

test('robots.txt blocks no page, public or private (a blocked page can’t show its noindex)', () => {
  const [rule] = robots().rules;
  const blocked = [rule.disallow].flat();
  for (const p of [...INDEXED, '/me', '/start', '/login', '/p/x', '/s/x', '/m/x']) assert.ok(!blocked.some((d) => p.startsWith(d)), p);
});

test('every page in the sitemap opts in to search under its own address, with its own title', async () => {
  assert.equal(sitemap().length, INDEXED.length);
  const titles = new Set();
  for (const p of INDEXED) {
    const s = await src(p);
    assert.match(s, /export const metadata = publicPage\(/, p);
    assert.match(s, new RegExp(`path: '${p}'`), `${p} names its own canonical address`);
    titles.add(s.match(/publicPage\(\{[\s\S]*?title: '([^']+)'/)[1]);
  }
  assert.equal(titles.size, INDEXED.length);
  const m = publicPage({ path: '/meet', title: 't', description: 'd' });
  assert.deepEqual([m.robots.index, m.alternates.canonical, m.openGraph.url], [true, '/meet', '/meet']);
});

test('structured data claims no ratings or prices', () => {
  const all = JSON.stringify([siteGraph(), crumbs('/pricing', 'Pricing')]);
  assert.doesNotMatch(all, /rating|review|offer|price"/i);
  assert.equal(crumbs('/pricing', 'Pricing').itemListElement.length, 2);
});

test('every page gets the security headers, and private links stay noindex with no referrer', async () => {
  const rules = await config.headers();
  assert.equal(rules[0].source, '/:path*');
  const all = Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]));
  assert.match(all['Content-Security-Policy'], /frame-ancestors 'none'/);
  assert.equal(all['X-Content-Type-Options'], 'nosniff');
  for (const p of ['/p/:path*', '/s/:path*', '/m/:path*', '/me', '/auth/:path*', '/cal/:path*']) {
    const h = Object.fromEntries(rules.find((r) => r.source === p).headers.map((x) => [x.key, x.value]));
    assert.deepEqual([h['X-Robots-Tag'], h['Referrer-Policy']], ['noindex, nofollow', 'no-referrer'], p);
  }
});

test('the live site refuses to run on the public fallback key', () => {
  assert.throws(() => pepper({ VERCEL_ENV: 'production' }));
  assert.equal(pepper({ VERCEL_ENV: 'production', EMAIL_PEPPER: 'x' }), 'x');
  assert.equal(pepper({}), 'mallow-local');
});

test('planning stops at the daily total and at the hourly one per visitor', async () => {
  const m = new Map();
  const db = { flag: async (n, id) => { m.set(n, (m.get(n) ?? new Set()).add(id)); }, flagged: async (n) => [...(m.get(n) ?? [])] };
  const at = (min, day = 27) => new Date(Date.UTC(2026, 11, day, 12, min));
  assert.equal(await planRefused('a', 'v1', { db, max: 2, now: at(0) }), null);
  assert.equal(await planRefused('b', 'v2', { db, max: 2, now: at(1) }), null);
  assert.match(await planRefused('c', 'v3', { db, max: 2, now: at(2) }), /tomorrow/);
  assert.equal(await planRefused('c', 'v3', { db, max: 2, now: at(0, 28) }), null);
  for (let i = 0; i < HOURLY_PER_VISITOR; i++) assert.equal(await planRefused('d', 'busy', { db, max: 999, now: at(i) }), null);
  assert.match(await planRefused('d', 'busy', { db, max: 999, now: at(30) }), /an hour/);
  const broken = { flag: async () => { throw new Error('x'); }, flagged: async () => { throw new Error('x'); } };
  assert.equal(await planRefused('e', 'v9', { db: broken }), null, 'a storage hiccup never blocks a plan');
});

test('white text never sits on the raw accent, which is too pale to read', async () => {
  for (const f of (await readdir(new URL('../app/', import.meta.url))).filter((x) => x.endsWith('.css'))) {
    const css = await readFile(new URL(`../app/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(css, /background: var\(--accent[^-][^;]*;\s*color: #fff/, f);
  }
});

test('family plans are paused: the server refuses them, and old answers fall back to a platonic pair', async () => {
  assert.equal(FAMILY_OPEN, false);
  const route = await readFile(new URL('../app/api/seasons/route.js', import.meta.url), 'utf8');
  assert.match(route, /input\.family && !FAMILY_OPEN\) return json\(\{ error: \[FAMILY_SOON\] \}, 400\)/);
  const f = withoutFamily({ family: true, buyer: 'family', youngest: 'kids', familySize: 4, guests: ['Ann'], vibe: 'friends', area: 'Austin' });
  assert.deepEqual([f.family, f.buyer, f.youngest, f.guests, f.vibe, f.area], [false, '', '', [], 'friends', 'Austin']);
  const couple = { family: false, buyer: 'together', vibe: 'romantic' };
  assert.equal(withoutFamily(couple), couple);
});

test('a label on a plain element comes with a role, or screen readers ignore it', async () => {
  const dir = new URL('../components/', import.meta.url);
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.js'))) {
    for (const tag of (await readFile(new URL(f, dir), 'utf8')).match(/<(?:div|span|p)\s[^>]*\baria-label(?:ledby)?=/g) ?? []) assert.match(tag, /\brole=/, `${f}: ${tag}`);
  }
});

test('/meet is built once and served for days, so it never bakes in a date', async () => {
  const s = await readFile(new URL('../app/meet/MeetStart.js', import.meta.url), 'utf8');
  assert.match(s, /usePrefs\(\{ date: '',/);
  assert.match(s, /useEffect\(\(\) => \{ setToday\(/);
});

test('"Save my place" sends people somewhere "Find my dates" really is, with sign-in email on or off', async () => {
  const { emailLink } = await import('../lib/links.js');
  const { SITE_URL } = await import('../lib/site.js');
  const r = await emailLink({ id: 'where-to', plannerToken: 'p', coupleToken: 'c' }, 'planner', 'where@example.com', '4821', 'http://x');
  assert.ok(r.message.includes(`${new URL(SITE_URL).host}/login`));
  const form = await readFile(new URL('../app/login/LoginForm.js', import.meta.url), 'utf8');
  assert.equal(form.match(/<EmailLink api="\/api\/links" find [^>]*title="Find my dates"/g).length, 2);
  assert.match(form, /catch \{ setState\('Could not reach the server/);
});

test('an outage sends one email an hour, never a private link, even when the store is down', async () => {
  const { alertOnce, alertServerError } = await import('../lib/alerts.js');
  const flags = new Map(); const mail = [];
  const db = { flag: async (n, id) => flags.set(n, [id]), flagged: async (n) => flags.get(n) ?? [] };
  const opts = (h, d = db) => ({ db: d, now: new Date(Date.UTC(2031, 0, 5, h)), notify: async (...m) => mail.push(m) });
  const err = Object.assign(new TypeError('bad /p/SECRETTOKEN'), { digest: 'd1' });
  for (let i = 0; i < 3; i++) await alertServerError(err, { path: '/p/SECRETTOKEN?x=1', method: 'GET' }, {}, opts(1));
  assert.equal(mail.length, 1);
  assert.doesNotMatch(mail.flat().join(' '), /SECRETTOKEN/);
  await alertServerError(err, { path: '/p/SECRETTOKEN' }, { routePath: '/p/[token]' }, opts(2));
  assert.equal(mail.length, 2);
  flags.set('alert-x-2031-01-05T03', ['sent']); // another server already sent it
  assert.equal(await alertOnce('x', 'y', opts(3)), false);
  const broken = { flag: async () => { throw new Error('down'); }, flagged: async () => { throw new Error('down'); } };
  assert.equal(await alertOnce('store down', 'y', opts(3, broken)), true);
  const plans = { flag: async (n, id) => flags.set(n, [...(flags.get(n) ?? []), id]), flagged: async (n) => flags.get(n) ?? [] };
  for (let i = 0; i < 6; i++) await planRefused(`p${i}`, `visitor${i}`, { db: plans, max: 5, now: new Date(Date.UTC(2031, 1, 1, 1, i)) });
  assert.deepEqual([...flags.keys()].filter((k) => k.includes('2031-02-01') && k.startsWith('alert')).sort(), ['alert-most-of-the-daily-plan-limit-is-used-2031-02-01', 'alert-the-daily-plan-limit-is-used-up-2031-02-01']);
});
