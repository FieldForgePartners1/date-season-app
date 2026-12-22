import { byPlannerToken, updateSettings, plannerView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const r = await updateSettings(s, await body(req, 2000));
  return json({ ...r, view: plannerView(s) }, r.ok ? 200 : 400);
}
