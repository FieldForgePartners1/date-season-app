import { byCoupleToken, useHint, coupleView } from '../../../../../lib/seasons.js';
import { saveSafely } from '../../../../../lib/store.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const { token } = await params;
  const { date } = await body(req, 500);
  return await saveSafely(() => byCoupleToken(token), async (s) => {
    const ok = await useHint(s, String(date ?? ''));
    return json({ ok, view: coupleView(s) });
  }) ?? notFound();
}
