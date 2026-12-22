import { byPlannerToken, plannerView } from '../../../../lib/seasons.js';
import { json, notFound } from '../../../../lib/http.js';

export async function GET(_req, { params }) {
  const s = await byPlannerToken((await params).token);
  return s ? json(plannerView(s)) : notFound();
}
