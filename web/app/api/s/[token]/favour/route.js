import { byCoupleToken, favour, coupleView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const r = await favour(s, await body(req, 1000));
  return json({ ...r, view: coupleView(s) });
}
