import { byPlannerToken, plannerView, deleteSeason } from '../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../lib/http.js';
import { refreshWeather } from '../../../../lib/weather.js';

export async function GET(_req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  await refreshWeather(s);
  return json(plannerView(s));
}

// Delete the season for good. The body must say {"confirm": "delete"} so a stray request can't do it.
export async function DELETE(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const { confirm } = await body(req, 200);
  if (confirm !== 'delete') return json({ ok: false, error: 'Confirm with "delete".' }, 400);
  return json(await deleteSeason(s));
}
