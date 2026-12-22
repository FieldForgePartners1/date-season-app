// A memory a couple chose to share with the team. Needs TEAM_KEY, and only shared items are served.
import { store } from '../../../../../../lib/store.js';
import { usingBlob, readLocal } from '../../../../../../lib/memories.js';
import { teamOk } from '../../../../../../lib/team.js';

export async function GET(req, { params }) {
  const { sid, id } = await params;
  if (!teamOk(new URL(req.url).searchParams.get('key'))) return new Response('Not found', { status: 404 });
  const s = await store.get(sid);
  const m = s?.memories?.find((x) => x.id === id && x.shareWithTeam);
  if (!m) return new Response('Not found', { status: 404 });
  const headers = { 'Content-Type': m.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  if (!usingBlob()) { const b = await readLocal(m.pathname); return b ? new Response(b, { headers }) : new Response('Not found', { status: 404 }); }
  const { get } = await import('@vercel/blob');
  const r = await get(m.pathname, { access: 'private' });
  return r?.stream ? new Response(r.stream, { headers }) : new Response('Not found', { status: 404 });
}
