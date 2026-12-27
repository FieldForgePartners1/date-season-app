// Calendar file. The planner's token gives the planner version (venues, booking tasks);
// the couple's token gives the secret version ("Somewhere secret"). A plan kept to the planner never says Mallow.
import { byPlannerToken, byCoupleToken, calendarFor, googleCalendarFor } from '../../../lib/seasons.js';

export async function GET(req, { params }) {
  const t = (await params).token.replace(/\.ics$/, '');
  let s = await byPlannerToken(t);
  let version = 'planner';
  if (!s) { s = await byCoupleToken(t); version = 'couple'; }
  if (!s || !['ready', 'live'].includes(s.status)) return new Response('Not found', { status: 404 });
  if (version === 'couple' && s.status !== 'live') return new Response('Not found', { status: 404 });
  const day = new URL(req.url).searchParams.get('google'); // ?google=2027-01-09: that date, filled in on Google Calendar
  if (day) {
    const url = googleCalendarFor(s, version, day);
    return url ? new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store' } }) : new Response('Not found', { status: 404 });
  }
  return new Response(calendarFor(s, version), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${s.kept ? 'our-dates' : `mallow-${version}`}.ics"`, 'Cache-Control': 'no-store' },
  });
}
