// Serves one memory to someone holding the couple's or the planner's link. Passes Range through so videos
// can seek (Safari needs it).
import { byCoupleToken, byPlannerToken } from '../../../../../lib/seasons.js';
import { usingBlob, readLocal } from '../../../../../lib/memories.js';

export async function GET(req, { params }) {
  const { token, id } = await params;
  const s = (await byCoupleToken(token)) ?? (await byPlannerToken(token));
  const m = s?.memories?.find((x) => x.id === id);
  if (!m) return new Response('Not found', { status: 404 });
  const base = { 'Content-Type': m.contentType, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' };
  if (!usingBlob()) {
    const buf = await readLocal(m.pathname);
    return buf ? new Response(buf, { headers: { ...base, 'Content-Length': String(buf.length) } }) : new Response('Not found', { status: 404 });
  }
  const { get } = await import('@vercel/blob');
  const range = req.headers.get('range');
  const r = await get(m.pathname, { access: 'private', ...(range ? { headers: { range } } : {}) });
  if (!r?.stream) return new Response('Not found', { status: 404 });
  const h = { ...base };
  for (const k of ['content-length', 'content-range', 'etag']) { const v = r.headers?.get(k); if (v) h[k] = v; }
  return new Response(r.stream, { status: h['content-range'] ? 206 : 200, headers: h });
}
