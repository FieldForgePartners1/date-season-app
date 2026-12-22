import { meetByToken, roleOf, meetView, meetAction } from '../../../../lib/meet.js';
import { json, body, notFound } from '../../../../lib/http.js';

export async function GET(_req, { params }) {
  const { token } = await params;
  const m = await meetByToken(token);
  return m ? json(meetView(m, roleOf(m, token))) : notFound();
}

export async function POST(req, { params }) {
  const { token } = await params;
  const m = await meetByToken(token);
  if (!m) return notFound();
  const role = roleOf(m, token);
  let input;
  try { input = await body(req, 5000); } catch { return json({ error: 'That didn’t come through. Try again?' }, 400); }
  let res;
  try { res = await meetAction(m, role, input); } catch (e) {
    console.error('meet action failed', e);
    return json({ error: 'Mallow couldn’t reach the places list just now. Try again in a minute.', view: meetView(m, role) }, 502);
  }
  return json({ ...res, view: meetView(m, role) }, res.error ? 400 : 200);
}
