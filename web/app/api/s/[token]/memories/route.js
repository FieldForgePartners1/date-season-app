import { byCoupleToken } from '../../../../../lib/seasons.js';
import { addMemory, removeMemory, setShare, memoriesView, saveLocal, usingBlob, uploadRules, prefixFor, MAX_IMAGE, kindOf } from '../../../../../lib/memories.js';
import { saveSafely } from '../../../../../lib/store.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export const maxDuration = 60;
const season = async (params) => byCoupleToken((await params).token);

export async function GET(_req, { params }) {
  const { token } = await params;
  const s = await byCoupleToken(token);
  if (!s) return notFound();
  return json({ memories: memoriesView(s, token), canUpload: uploadRules(s).ok, prefix: prefixFor(s), direct: usingBlob() });
}

// After a direct upload: { pathname, date, challenge, caption, shareWithTeam }. Locally: multipart with the file.
export async function POST(req, { params }) {
  const { token } = await params;
  const s = await byCoupleToken(token);
  if (!s) return notFound();
  let info; let meta;
  if ((req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    if (usingBlob()) return json({ ok: false, error: 'Use the direct upload.' }, 400);
    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') return json({ ok: false, error: 'No file.' }, 400);
    if (!kindOf(file.type)) return json({ ok: false, error: 'Photos and videos only.' }, 400);
    if (!uploadRules(s).ok) return json(uploadRules(s), 400);
    info = await saveLocal(s, file);
    meta = JSON.parse(String(form.get('meta') ?? '{}'));
  } else {
    meta = await body(req, 4000);
    if (!usingBlob()) return json({ ok: false, error: 'No store.' }, 400);
    if (!String(meta.pathname ?? '').startsWith(prefixFor(s))) return json({ ok: false, error: 'That file does not belong to this season.' }, 400);
    const { head } = await import('@vercel/blob');
    try {
      const h = await head(meta.pathname);
      info = { pathname: h.pathname, contentType: h.contentType, size: h.size };
    } catch { return json({ ok: false, error: 'Upload not found. Try again.' }, 400); }
  }
  return await saveSafely(() => byCoupleToken(token), async (cur) => {
    const r = await addMemory(cur, info, { date: meta.date, challenge: meta.challenge, caption: meta.caption, shareWithTeam: meta.shareWithTeam });
    return json({ ...r, memories: memoriesView(cur, token) }, r.ok ? 200 : 400);
  }) ?? notFound();
}

export async function PATCH(req, { params }) {
  const { token } = await params;
  const s = await byCoupleToken(token);
  if (!s) return notFound();
  const { id, shareWithTeam } = await body(req, 500);
  const ok = await setShare(s, String(id), shareWithTeam);
  return json({ ok, memories: memoriesView(s, token) }, ok ? 200 : 404);
}

export async function DELETE(req, { params }) {
  const { token } = await params;
  const s = await byCoupleToken(token);
  if (!s) return notFound();
  const { id } = await body(req, 500);
  const ok = await removeMemory(s, String(id));
  return json({ ok, memories: memoriesView(s, token) }, ok ? 200 : 404);
}
