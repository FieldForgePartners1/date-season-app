// Two phones saving at the same moment. Runs against the live site's kind of storage (Vercel Blob) with the store itself
// faked, then against local files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.chdir(mkdtempSync(path.join(tmpdir(), 'save-test-')));

// A stand-in for the Blob service: keeps files with an ETag, and refuses a write whose x-if-match is stale.
const files = new Map(); let version = 0, refused = 0, alwaysRefuse = false;
const wait = () => new Promise((r) => setTimeout(r, 5));
globalThis.fetch = async (url, o = {}) => {
  await wait();
  const u = new URL(url), h = new Headers(o.headers);
  if (o.method === 'PUT') {
    const name = u.searchParams.get('pathname'), want = h.get('x-if-match');
    if (want && (alwaysRefuse || want !== files.get(name)?.etag)) { refused++; return Response.json({ error: { code: 'precondition_failed', message: 'stale' } }, { status: 412 }); }
    files.set(name, { text: await new Response(o.body).text(), etag: `"v${++version}"` });
    return Response.json({ url: `https://x.private.blob.vercel-storage.com/${name}`, downloadUrl: '', pathname: name, contentType: 'application/json', contentDisposition: '', etag: files.get(name).etag });
  }
  const f = files.get(decodeURIComponent(u.pathname.slice(1)));
  return f ? new Response(f.text, { headers: { etag: `W/${f.etag}`, 'content-type': 'application/json' } }) : new Response('', { status: 404 });
};
const local = await import('../lib/store.js'); // which store is chosen on import, from the token
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_secret';
const blob = await import('../lib/store.js?blob');

for (const [name, { store, saveSafely }] of [['blob', blob], ['files', local]]) {
  const season = (id) => ({ id, plannerToken: `planner-${id}`, coupleToken: `couple-token-${id}`, guesses: {} });
  const lockIn = (id, who) => async (s) => { if (s.guesses[who] != null) return 'already in'; s.guesses[who] = 7; await wait(); await store.put(s); return 'saved'; };

  test(`${name}: a plain save loses one of two guesses made together (why this exists)`, async () => {
    await store.put(season('plain'));
    await Promise.all(['planner', 'partner'].map(async (who) => lockIn('plain', who)(await store.get('plain'))));
    assert.equal(Object.keys((await store.get('plain')).guesses).length, 1);
  });

  test(`${name}: saveSafely keeps every guess, and each phone hears that its own was saved`, async () => {
    await store.put(season('safe'));
    const who = ['planner', 'partner', 'ann', 'bo'];
    assert.deepEqual(await Promise.all(who.map((w) => saveSafely(() => store.byToken('coupleToken', 'couple-token-safe'), lockIn('safe', w)))), who.map(() => 'saved'));
    const s = await store.get('safe');
    assert.deepEqual(Object.keys(s.guesses).sort(), [...who].sort());
    assert.deepEqual(Object.keys(s).sort(), ['coupleToken', 'guesses', 'id', 'plannerToken'], 'nothing extra is saved');
  });

  test(`${name}: no season gives null, other errors pass through, and one act may save twice`, async () => {
    assert.equal(await saveSafely(() => store.get('nope'), () => assert.fail()), null);
    await assert.rejects(saveSafely(() => store.get('safe'), () => { throw new Error('boom'); }), /boom/);
    await saveSafely(() => store.get('safe'), async (s) => { s.a = 1; await store.put(s); s.b = 2; await store.put(s); });
    assert.equal((await store.get('safe')).b, 2);
  });
}

test('blob: if the store keeps refusing, the tap is still saved', async () => {
  assert.ok(refused > 0, 'the fake store really did refuse stale saves');
  await blob.store.put({ id: 'stuck', plannerToken: 'planner-stuck', coupleToken: 'couple-token-stuck' });
  alwaysRefuse = true;
  await blob.saveSafely(() => blob.store.get('stuck'), async (s) => { s.x = 1; await blob.store.put(s); });
  alwaysRefuse = false;
  assert.equal((await blob.store.get('stuck')).x, 1);
});

test('a forecast that arrives late doesn’t undo a guess made meanwhile', async () => {
  const { refreshWeather } = await import('../lib/weather.js');
  const { store } = local;
  await store.put({ id: 'w', plannerToken: 'planner-w', coupleToken: 'couple-token-w', guesses: {}, profile: { home: { lat: 30, lng: -95 }, timezone: 'America/Chicago' }, draft: { dates: [{ date: '2027-01-02' }] } });
  const page = await store.get('w');
  await refreshWeather(page, { now: new Date('2027-01-01T18:00:00Z'), fetchForecast: async () => { const s = await store.get('w'); s.guesses.planner = 7; await store.put(s); return { '2027-01-02': { lowF: 40 } }; } });
  const s = await store.get('w');
  assert.equal(s.guesses.planner, 7); assert.equal(s.weatherCheck.byDate['2027-01-02'].lowF, 40); assert.ok(page.weatherCheck);
});
