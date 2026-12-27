import { byCoupleToken, takeStep, coupleView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const { date, act, stop } = await body(req, 500);
  const r = await takeStep(s, String(date ?? ''), { act, stop });
  return json({ ...r, view: coupleView(s) });
}
