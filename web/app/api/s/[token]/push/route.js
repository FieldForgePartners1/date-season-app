// The couple's devices sign up for (or leave) reminders. The token is the only credential, as for every couple action.
import { byCoupleToken, subscribe, unsubscribe } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s || s.status !== 'live') return notFound();
  const { subscription } = await body(req, 4000);
  const ok = await subscribe(s, subscription);
  return ok ? json({ ok }) : json({ ok, error: 'That subscription does not look right.' }, 400);
}

export async function DELETE(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const { endpoint } = await body(req, 4000);
  await unsubscribe(s, endpoint);
  return json({ ok: true });
}
