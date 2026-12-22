// Season storage. Supabase when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set; otherwise JSON
// files in web/.data (development only: a serverless host forgets local files).
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const DIR = path.join(process.cwd(), '.data', 'seasons');

const fileStore = {
  async put(season) {
    await mkdir(DIR, { recursive: true });
    await writeFile(path.join(DIR, `${season.id}.json`), JSON.stringify(season));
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
  };
}

export const store = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? supabaseStore(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  : fileStore;
