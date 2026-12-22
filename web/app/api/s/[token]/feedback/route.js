import { byCoupleToken } from '../../../../../lib/seasons.js';
import { addFeedback } from '../../../../../lib/memories.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const r = await addFeedback(s, 'couple', await body(req, 6000));
  return json(r, r.ok ? 200 : 400);
}
