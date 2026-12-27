import { byCoupleToken, favor, coupleView } from '../../../../../lib/seasons.js';
import { saveSafely } from '../../../../../lib/store.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const { token } = await params;
  const b = await body(req, 1000);
  return await saveSafely(() => byCoupleToken(token), async (s) => {
    const r = await favor(s, b);
    return json({ ...r, view: coupleView(s) });
  }) ?? notFound();
}
