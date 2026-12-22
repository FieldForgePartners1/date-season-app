// Developer approves or pulls a pilot quote. Needs TEAM_KEY.
import { teamOk } from '../../../../lib/team.js';
import { setQuoteApproval } from '../../../../lib/quotes.js';

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  if (!teamOk(b.key)) return Response.json({ ok: false, error: 'Not allowed.' }, { status: 404 });
  if (typeof b.sid !== 'string' || typeof b.at !== 'string') return Response.json({ ok: false, error: 'Bad request.' }, { status: 400 });
  return Response.json(await setQuoteApproval(b.sid, b.at, !!b.approved));
}
