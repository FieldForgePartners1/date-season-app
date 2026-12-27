import { byCoupleToken, takeStep, coupleView } from '../../../../../lib/seasons.js';
import { saveSafely } from '../../../../../lib/store.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const { token } = await params;
  const { date, act, stop } = await body(req, 500);
  return await saveSafely(() => byCoupleToken(token), async (s) => {
    const r = await takeStep(s, String(date ?? ''), { act, stop });
    return json({ ...r, view: coupleView(s) });
  }) ?? notFound();
}
