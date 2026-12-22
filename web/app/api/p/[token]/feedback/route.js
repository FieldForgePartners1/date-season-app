import { byPlannerToken } from '../../../../../lib/seasons.js';
import { addFeedback } from '../../../../../lib/memories.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const r = await addFeedback(s, 'planner', await body(req, 6000));
  return json(r, r.ok ? 200 : 400);
}
