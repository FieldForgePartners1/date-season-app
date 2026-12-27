// Season storage. Vercel Blob when BLOB_READ_WRITE_TOKEN is set; Supabase when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set; otherwise JSON
// files in web/.data (development only: a serverless host forgets local files).
import { mkdir, readFile, writeFile, readdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';

const DIR = path.join(process.cwd(), '.data', 'seasons');
const FLAGS = path.join(process.cwd(), '.data', 'flags');

const fileStore = {
  async put(season) {
    await mkdir(DIR, { recursive: true });
    // Written aside, then renamed, so a page loading mid-save never reads half a file.
    const file = path.join(DIR, `${season.id}.json`), tmp = path.join(path.dirname(DIR), `${season.id}.${Math.random().toString(36).slice(2)}.tmp`);
    await writeFile(tmp, JSON.stringify(season));
    await rename(tmp, file);
    return season;
  },
  async get(id) {
    try { return JSON.parse(await readFile(path.join(DIR, `${id}.json`), 'utf8')); } catch { return null; }
  },
  async byToken(field, token) {
    let files = [];
    try { files = await readdir(DIR); } catch { return null; }
    for (const f of files) {
      const s = JSON.parse(await readFile(path.join(DIR, f), 'utf8'));
      if (s[field] === token) return s;
    }
    return null;
  },
  async ids() { return (await readdir(DIR).catch(() => [])).map((f) => f.replace(/\.json$/, '')); },
  // A small named index of season ids (e.g. 'push': seasons with reminder subscribers).
  async flag(name, id) {
    await mkdir(path.join(FLAGS, name), { recursive: true });
    await writeFile(path.join(FLAGS, name, id), '');
  },
  async flagged(name) {
    try { return await readdir(path.join(FLAGS, name)); } catch { return []; }
  },
  async unflag(name, id) { await rm(path.join(FLAGS, name, id), { force: true }); },
  // Delete a season for good: its record, its flags and any uploaded files.
  async remove(s) {
    await rm(path.join(DIR, `${s.id}.json`), { force: true });
    for (const name of await readdir(FLAGS).catch(() => [])) await rm(path.join(FLAGS, name, s.id), { force: true });
    await rm(path.join(process.cwd(), '.data', 'uploads', s.id), { recursive: true, force: true });
  },
};

function supabaseStore(url, key) {
  const base = `${url.replace(/\/$/, '')}/rest/v1/seasons`;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const one = async (query) => {
    const res = await fetch(`${base}?${query}&select=doc`, { headers, cache: 'no-store' });
    if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
    return (await res.json())[0]?.doc ?? null;
  };
  return {
    async put(s) {
      const res = await fetch(base, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ id: s.id, planner_token: s.plannerToken, couple_token: s.coupleToken, doc: s, updated_at: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error(`Supabase HTTP ${res.status}: ${await res.text()}`);
      return s;
    },
    get: (id) => one(`id=eq.${encodeURIComponent(id)}`),
    byToken: (field, token) => one(`${field === 'plannerToken' ? 'planner_token' : 'couple_token'}=eq.${encodeURIComponent(token)}`),
    async ids() {
      const ids = [];
      for (;;) {
        const res = await fetch(`${base}?select=id&order=id&limit=1000&offset=${ids.length}`, { headers, cache: 'no-store' });
        if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
        const page = await res.json();
        if (!page.length) return ids;
        ids.push(...page.map((r) => r.id));
      }
    },
    async flag() {}, // the doc itself is the index here
    async unflag() {},
    async remove(s) {
      const res = await fetch(`${base}?id=eq.${encodeURIComponent(s.id)}`, { method: 'DELETE', headers });
      if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
    },
    async flagged(name) {
      if (name !== 'push') return [];
      const res = await fetch(`${base}?doc->push->subs=not.is.null&select=id`, { headers, cache: 'no-store' });
      if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
      return (await res.json()).map((r) => r.id);
    },
  };
}

// Vercel Blob (private store): seasons/<id>.json, plus tokens/<kind>/<token>.json -> id.
// Fine for low volume; writes are last-write-wins, so two simultaneous saves of one season can race.
function blobStore() {
  let lib;
  const blob = async () => (lib ??= await import('@vercel/blob'));
  const read = async (pathname) => {
    const { get } = await blob();
    try {
      const r = await get(pathname, { access: 'private', useCache: false });
      return r?.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
    } catch (e) {
      if (e?.name === 'BlobNotFoundError') return null;
      throw e;
    }
  };
  const write = async (pathname, data) => {
    const { put } = await blob();
    await put(pathname, JSON.stringify(data), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 });
  };
  const kind = (field) => (field === 'plannerToken' ? 'planner' : 'couple');
  // The <name> of every <prefix><name>.json
  const names = async (prefix) => {
    const { list } = await blob();
    const found = []; let cursor;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const b of page.blobs) found.push(b.pathname.split('/').pop().replace(/\.json$/, ''));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return found;
  };
  return {
    async put(s) {
      await write(`seasons/${s.id}.json`, s);
      for (const field of ['plannerToken', 'coupleToken']) {
        const p = `tokens/${kind(field)}/${s[field]}.json`;
        if (!(await read(p))) await write(p, { id: s.id });
      }
      return s;
    },
    get: (id) => read(`seasons/${id}.json`),
    async byToken(field, token) {
      if (!/^[\w-]{10,64}$/.test(token)) return null;
      const ref = await read(`tokens/${kind(field)}/${token}.json`);
      return ref ? read(`seasons/${ref.id}.json`) : null;
    },
    async flag(name, id) { await write(`flags/${name}/${id}.json`, { id }); },
    async unflag(name, id) { const { del } = await blob(); await del([`flags/${name}/${id}.json`]).catch(() => {}); },
    flagged: (name) => names(`flags/${name}/`),
    ids: () => names('seasons/'),
    async remove(s) {
      const { list, del } = await blob();
      const paths = [`seasons/${s.id}.json`, `tokens/planner/${s.plannerToken}.json`, `tokens/couple/${s.coupleToken}.json`, `flags/push/${s.id}.json`, `flags/feedback/${s.id}.json`, `flags/signups/${s.id}.json`, `flags/plans/${s.id}.json`,
        ...(s.emailLinks ?? []).map((e) => `flags/email-${e.hash}/${s.id}.json`)];
      let cursor;
      do {
        const page = await list({ prefix: `memories/${s.id}/`, cursor, limit: 1000 });
        paths.push(...page.blobs.map((b) => b.url));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      await del(paths);
    },
  };
}

export const store = process.env.BLOB_READ_WRITE_TOKEN ? blobStore()
  : process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? supabaseStore(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  : fileStore;
