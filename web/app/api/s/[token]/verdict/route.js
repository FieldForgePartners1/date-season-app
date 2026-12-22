import { byCoupleToken, setVerdict, coupleView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const { date, verdict } = await body(req, 500);
  const ok = await setVerdict(s, String(date), verdict ?? null);
  return json({ ok, view: coupleView(s) }, ok ? 200 : 400);
}
