// Step 2 of sign-in: the emailed link lands here, sets the session cookie, and goes to My dates.
import { NextResponse } from 'next/server';
import { sessionFromLink, COOKIE } from '../../lib/auth.js';

export async function GET(req) {
  const url = new URL(req.url);
  const s = sessionFromLink(url.searchParams.get('t'));
  const res = NextResponse.redirect(new URL(s ? '/me?welcome=1' : '/login?expired=1', url.origin));
  if (s) res.cookies.set(COOKIE, s, { httpOnly: true, secure: url.protocol === 'https:', sameSite: 'lax', path: '/', maxAge: 60 * 86400 });
  return res;
}
