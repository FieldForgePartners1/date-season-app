import { pastPlans } from '../../../lib/learn.js';
import { currentUser, myPlans } from '../../../lib/auth.js';
import { json, body } from '../../../lib/http.js';

// Signup asks "Same people as last time?" with the plans this phone remembers, plus the signed-in account's.
export async function POST(req) {
  const { items } = await body(req, 5000).catch(() => ({}));
  const mine = (Array.isArray(items) ? items : []).slice(0, 12);
  const user = await currentUser().catch(() => null);
  const saved = user ? (await myPlans(user).catch(() => [])).slice(0, 12).map((p) => ({ kind: p.kind, token: p.path.split('/').pop() })) : [];
  return json({ plans: mine.length || saved.length ? await pastPlans([...mine, ...saved.filter((x) => !mine.some((y) => y?.token === x.token))]) : [] });
}
