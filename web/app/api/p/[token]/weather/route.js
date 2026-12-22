// "Keep it as planned": hide a weather warning for a date until the forecast turns into a different problem.
import { byPlannerToken, plannerView } from '../../../../../lib/seasons.js';
import { dismissWeather } from '../../../../../lib/weather.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const { date, kind } = await body(req, 500);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !['wet', 'hot', 'cold'].includes(kind)) return json({ ok: false, error: 'Bad request.' }, 400);
  await dismissWeather(s, date, kind);
  return json({ ok: true, view: plannerView(s) });
}
