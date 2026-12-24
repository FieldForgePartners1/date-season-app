import { createMeet, meetView } from '../../../lib/meet.js';
import { json, body } from '../../../lib/http.js';

export const maxDuration = 60; // a solo pick searches for places before answering

export async function POST(req) {
  let input;
  try { input = await body(req, 5000); } catch { return json({ error: 'That didn’t come through. Try again?' }, 400); }
  const res = await createMeet(input);
  if (res.error) return json({ error: res.error }, 400);
  return json({ token: res.meet.tokens.a, view: meetView(res.meet, 'a') });
}
