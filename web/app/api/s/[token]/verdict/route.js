import { byCoupleToken, setVerdict, coupleView } from '../../../../../lib/seasons.js';
import { saveSafely } from '../../../../../lib/store.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const { token } = await params;
  const { date, verdict } = await body(req, 500);
  return await saveSafely(() => byCoupleToken(token), async (s) => {
    const ok = await setVerdict(s, String(date), verdict ?? null);
    return json({ ok, view: coupleView(s) }, ok ? 200 : 400);
  }) ?? notFound();
}
