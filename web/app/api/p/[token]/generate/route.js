import { after } from 'next/server';
import { byPlannerToken, generate, isStalled } from '../../../../../lib/seasons.js';
import { store } from '../../../../../lib/store.js';
import { planRefused } from '../../../../../lib/plan-budget.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export const maxDuration = 300; // shortlist + AI draft can take a few minutes

const BUSY = new Set(['shortlisting', 'drafting']);
// A finished plan is only thrown away when the body says {"confirm": "start-over"}. First runs and retries need nothing.
export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  if (BUSY.has(s.status) && !isStalled(s)) return json({ status: s.status });
  if (s.status === 'live') return json({ error: 'These dates are already shared.' }, 409);
  if (s.status === 'ready' && (await body(req, 200))?.confirm !== 'start-over') return json({ error: 'This replaces your whole plan. Confirm with "start-over".' }, 400);
  const refused = await planRefused(s.id, (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim());
  if (refused) {
    // A finished plan stays as it is. Otherwise the plan page shows why, with "Try again".
    if (s.status !== 'ready') { s.status = 'failed'; s.error = refused; await store.put(s); }
    return json({ error: refused, status: s.status }, 429);
  }
  if (isStalled(s)) s.restarted = true; // the page restarts a cut-off job by itself, but only once
  s.status = 'shortlisting'; s.error = null; s.jobAt = new Date().toISOString();
  await store.put(s);
  after(() => generate(s.id)); // runs after the response is sent; the page polls for progress
  return json({ status: 'shortlisting' });
}
