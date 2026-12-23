// A homepage view or click (see lib/visits.js). Always answers 204: counting must never get in a visitor's way.
import { recordVisit } from '../../../lib/visits.js';
import { body } from '../../../lib/http.js';

const hits = new Map(); // light per-instance limit: 60 an hour per address

export async function POST(req) {
  const done = new Response(null, { status: 204 });
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return done; // previews don't count
  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const now = Date.now(); const h = (hits.get(ip) ?? []).filter((t) => now - t < 36e5);
  if (h.length >= 60) return done;
  hits.set(ip, [...h, now]);
  try { await recordVisit(await body(req, 300)); } catch (e) { console.error('visit not counted:', e.message); }
  return done;
}
