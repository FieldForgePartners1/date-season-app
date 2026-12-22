import { after } from 'next/server';
import { byPlannerToken, generate } from '../../../../../lib/seasons.js';
import { store } from '../../../../../lib/store.js';
import { json, notFound } from '../../../../../lib/http.js';

export const maxDuration = 300; // shortlist + AI draft can take a few minutes

const BUSY = new Set(['shortlisting', 'drafting']);
export async function POST(_req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  if (BUSY.has(s.status)) return json({ status: s.status });
  if (s.status === 'live') return json({ error: 'These dates are already shared.' }, 409);
  s.status = 'shortlisting'; s.error = null;
  await store.put(s);
  after(() => generate(s.id)); // runs after the response is sent; the page polls for progress
  return json({ status: 'shortlisting' });
}
