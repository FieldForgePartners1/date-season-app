// The planner's devices sign up for (or leave) planner reminders: things to book, weather problems.
import { byPlannerToken, subscribe, unsubscribe } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  if (s.status !== 'live') return json({ ok: false, error: 'Share the dates first, then turn on reminders.' }, 400);
  const { subscription } = await body(req, 4000);
  const ok = await subscribe(s, subscription, 'plannerSubs');
  return ok ? json({ ok }) : json({ ok, error: 'That subscription does not look right.' }, 400);
}

export async function DELETE(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const { endpoint } = await body(req, 4000);
  await unsubscribe(s, endpoint, 'plannerSubs');
  return json({ ok: true });
}
