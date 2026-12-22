import { byCoupleToken, useHint, coupleView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const { date } = await body(req, 500);
  const ok = await useHint(s, String(date ?? ''));
  return json({ ok, view: coupleView(s) });
}
