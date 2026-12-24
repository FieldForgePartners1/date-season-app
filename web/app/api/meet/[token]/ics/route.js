import { meetByToken, roleOf, meetIcs, stage } from '../../../../../lib/meet.js';
import { notFound } from '../../../../../lib/http.js';

export async function GET(req, { params }) {
  const { token } = await params;
  const m = await meetByToken(token);
  if (!m || !['confirmed', 'after'].includes(stage(m))) return notFound();
  const origin = new URL(req.url).origin;
  return new Response(meetIcs(m, roleOf(m, token), origin), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${m.solo ? 'meet' : 'mallow-meet'}.ics"`, 'Cache-Control': 'no-store' },
  });
}
