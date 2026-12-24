import { geocode, needsState } from '@date-season/engine';
import { json } from '../../../lib/http.js';

export async function GET(req) {
  const q = new URL(req.url).searchParams.get('q')?.slice(0, 80);
  if (!q || q.length < 2) return json({ place: null });
  if (needsState(q)) return json({ place: null, needsState: true });
  try { return json({ place: await geocode(q) }); } catch (e) { return json({ place: null, error: e.message }, 502); }
}
