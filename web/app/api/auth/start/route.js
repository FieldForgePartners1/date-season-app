// Step 1 of sign-in: email a one-time link.
import { startLogin } from '../../../../lib/auth.js';
import { json, body } from '../../../../lib/http.js';

export async function POST(req) {
  const { email } = await body(req, 1000);
  const visitor = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const origin = process.env.SITE_URL || new URL(req.url).origin;
  try {
    const r = await startLogin(email, origin, visitor);
    return json(r, r.ok ? 200 : 400);
  } catch (e) { console.error('login email:', e.message); return json({ ok: false, error: 'We couldn’t send the email. Try again in a minute.' }, 502); }
}
