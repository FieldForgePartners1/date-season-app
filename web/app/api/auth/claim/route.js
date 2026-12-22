// Add a plan to the signed-in account. The private link's token proves the person may open it.
import { currentUser, claim } from '../../../../lib/auth.js';
import { byPlannerToken, byCoupleToken } from '../../../../lib/seasons.js';
import { json, body } from '../../../../lib/http.js';

export async function POST(req) {
  const user = await currentUser();
  if (!user) return json({ ok: false, error: 'Sign in first.' }, 401);
  const { items = [] } = await body(req, 5000);
  let added = 0;
  for (const it of items.slice(0, 12)) {
    const kind = it?.kind === 'planner' ? 'planner' : 'couple';
    const s = await (kind === 'planner' ? byPlannerToken : byCoupleToken)(String(it?.token ?? '')).catch(() => null);
    if (s) { await claim(user, s, kind); added++; }
  }
  return json({ ok: true, added });
}
