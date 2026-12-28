// "Find my dates" from the sign-in page: email + 4-digit code -> their links, shown on screen.
import { recoverLinks } from '../../../lib/links.js';
import { json, body } from '../../../lib/http.js';

export async function POST(req) {
  const { email, code } = await body(req, 1000);
  const visitor = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const r = await recoverLinks(email, code, visitor);
  return json(r, r.ok ? 200 : 400);
}
