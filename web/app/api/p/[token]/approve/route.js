import { byPlannerToken, approve, plannerView } from '../../../../../lib/seasons.js';
import { json, notFound } from '../../../../../lib/http.js';

export async function POST(_req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  try { return json(plannerView(await approve(s))); } catch (e) { return json({ error: e.message }, 409); }
}
