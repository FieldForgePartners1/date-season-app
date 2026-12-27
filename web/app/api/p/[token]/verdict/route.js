import { byPlannerToken, setVerdict, plannerView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

// "How was it?" for a plan the planner kept to themselves. Shared plans answer it on the couple's page.
export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s?.kept) return notFound();
  const { date, verdict } = await body(req, 500);
  const ok = await setVerdict(s, String(date), verdict ?? null);
  return json({ ok, view: plannerView(s) }, ok ? 200 : 400);
}
