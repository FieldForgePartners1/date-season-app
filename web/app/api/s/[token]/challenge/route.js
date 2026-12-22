import { byCoupleToken, toggleChallenge, coupleView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const { date, index } = await body(req, 500);
  const ok = await toggleChallenge(s, String(date ?? ''), Number(index));
  return json({ ok, view: coupleView(s) });
}
