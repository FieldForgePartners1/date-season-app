import { byCoupleToken, guessOff, coupleView } from '../../../../../lib/seasons.js';
import { saveSafely } from '../../../../../lib/store.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const { token } = await params;
  const b = await body(req, 500);
  return await saveSafely(() => byCoupleToken(token), async (s) => {
    const r = await guessOff(s, String(b.date ?? ''), String(b.id ?? ''), b);
    return json({ ...r, view: coupleView(s) });
  }) ?? notFound();
}
