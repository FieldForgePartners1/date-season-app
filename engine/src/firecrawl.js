// Firecrawl's catalogue ("Alexandria"): one helper with a disk cache.
// Here the key is injected by the proxy; in production set FIRECRAWL_API_KEY.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const ENDPOINT = 'https://api.firecrawl.dev/v2/scrape';
import { cacheDir } from './cache.js';
const CACHE_DIR = cacheDir('firecrawl');
let credits = 0;
export const firecrawlCredits = () => credits;

export async function alexandria(provider, capability, options, { cache = true } = {}) {
  const key = createHash('sha1').update(JSON.stringify([provider, capability, options])).digest('hex').slice(0, 16);
  const file = new URL(`${provider}-${key}.json`, CACHE_DIR);
  if (cache && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY ?? 'fc-proxy-injected'}` },
    body: JSON.stringify({ alexandria: { provider, capability, options } }),
  });
  if (!res.ok) throw new Error(`Firecrawl HTTP ${res.status} (${provider})`);
  const r = (await res.json()).data?.alexandria?.[0];
  if (!r || r.error) throw new Error(`Firecrawl ${provider}: ${r?.error?.message ?? 'no result'}`);
  credits += r.creditsCost ?? 0;
  if (cache) { mkdirSync(CACHE_DIR, { recursive: true }); writeFileSync(file, JSON.stringify(r.data)); }
  return r.data;
}
