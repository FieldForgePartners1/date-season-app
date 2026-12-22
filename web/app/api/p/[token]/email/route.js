import { byPlannerToken } from '../../../../../lib/seasons.js';
import { emailLink } from '../../../../../lib/links.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const { email, code } = await body(req, 1000);
  const r = await emailLink(s, 'planner', email, code, new URL(req.url).origin);
  return json(r, r.ok ? 200 : 400);
}
