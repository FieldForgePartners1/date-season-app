import { byCoupleToken, tryUnlock, coupleView } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const { which, guess } = await body(req, 2000);
  const r = await tryUnlock(s, String(which ?? ''), String(guess ?? '').slice(0, 60));
  return json({ ...r, view: coupleView(s) });
}
