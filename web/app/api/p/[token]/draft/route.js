// Development only: paste a draft when no AI key is configured.
import { byPlannerToken, acceptDraft, plannerView } from '../../../../../lib/seasons.js';
import { json, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  if (process.env.AI_GATEWAY_API_KEY || process.env.ANTHROPIC_API_KEY) return json({ error: 'Drafts are written automatically on this server.' }, 403);
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  if (s.status !== 'awaiting-draft' && s.status !== 'ready' && s.status !== 'failed') return json({ error: `Season is ${s.status}` }, 409);
  try {
    const out = await acceptDraft(s, await req.text());
    return json(plannerView(out));
  } catch (e) {
    return json({ error: `Could not read that draft: ${e.message}` }, 400);
  }
}
