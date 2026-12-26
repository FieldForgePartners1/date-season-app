// Storage for "Pick a spot for us" links. Kept apart from seasons so nothing that walks seasons
// (crons, the team page, deletes) ever meets one. Vercel Blob in production, JSON files in dev.
import { mkdir, readFile, writeFile, readdir, rename } from 'node:fs/promises';
import path from 'node:path';

const DIR = path.join(process.cwd(), '.data', 'meets');
const TOKEN = /^[\w-]{10,64}$/;

const fileStore = {
  async put(m) {
    await mkdir(DIR, { recursive: true });
    // Written aside, then renamed, so a page loading mid-save never reads half a file.
    const tmp = path.join(path.dirname(DIR), `${m.id}.${Math.random().toString(36).slice(2)}.tmp`);
    await writeFile(tmp, JSON.stringify(m));
    await rename(tmp, path.join(DIR, `${m.id}.json`));
    return m;
  },
  async get(id) {
    try { return JSON.parse(await readFile(path.join(DIR, `${id}.json`), 'utf8')); } catch { return null; }
  },
  async byToken(token) {
    if (!TOKEN.test(token)) return null;
    for (const f of await readdir(DIR).catch(() => [])) {
      const m = JSON.parse(await readFile(path.join(DIR, f), 'utf8'));
      if (m.tokens.a === token || m.tokens.b === token) return m;
    }
    return null;
  },
};

function blobStore() {
  let lib;
  const blob = async () => (lib ??= await import('@vercel/blob'));
  const read = async (p) => {
    const { get } = await blob();
    try {
      const r = await get(p, { access: 'private', useCache: false });
      return r?.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
    } catch (e) {
      if (e?.name === 'BlobNotFoundError') return null;
      throw e;
    }
  };
  const write = async (p, data) => {
    const { put } = await blob();
    await put(p, JSON.stringify(data), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 });
  };
  return {
    async put(m) {
      await write(`meets/${m.id}.json`, m);
      for (const t of [m.tokens.a, m.tokens.b]) if (!(await read(`meet-tokens/${t}.json`))) await write(`meet-tokens/${t}.json`, { id: m.id });
      return m;
    },
    get: (id) => read(`meets/${id}.json`),
    async byToken(token) {
      if (!TOKEN.test(token)) return null;
      const ref = await read(`meet-tokens/${token}.json`);
      return ref ? read(`meets/${ref.id}.json`) : null;
    },
  };
}

export const meetStore = process.env.BLOB_READ_WRITE_TOKEN ? blobStore() : fileStore;
