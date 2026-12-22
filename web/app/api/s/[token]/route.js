import { byCoupleToken, coupleView } from '../../../../lib/seasons.js';
import { json, notFound } from '../../../../lib/http.js';

export async function GET(_req, { params }) {
  const s = await byCoupleToken((await params).token);
  return s ? json(coupleView(s)) : notFound();
}
