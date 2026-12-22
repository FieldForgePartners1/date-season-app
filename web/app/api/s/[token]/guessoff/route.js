import { byCoupleToken, guessOff, coupleView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const b = await body(req, 500);
  const r = await guessOff(s, String(b.date ?? ''), String(b.id ?? ''), b);
  return json({ ...r, view: coupleView(s) });
}
