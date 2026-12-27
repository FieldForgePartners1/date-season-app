import { byCoupleToken, tryUnlock, giveUp, coupleView } from '../../../../../lib/seasons.js';
import { saveSafely } from '../../../../../lib/store.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const { token } = await params;
  const { which, guess, stuck } = await body(req, 2000);
  return await saveSafely(() => byCoupleToken(token), async (s) => {
    const r = stuck ? await giveUp(s, String(which ?? '')) : await tryUnlock(s, String(which ?? ''), String(guess ?? '').slice(0, 60));
    return json({ ...r, view: coupleView(s) });
  }) ?? notFound();
}
