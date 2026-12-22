// Direct-to-Blob uploads: the browser asks here for a short-lived token, then sends the file straight to the
// private store (no size limit from this server). The token only allows this season's folder, photo and video
// types, and the size cap.
import { handleUpload } from '@vercel/blob/client';
import { byCoupleToken } from '../../../../../lib/seasons.js';
import { uploadRules, prefixFor, usingBlob } from '../../../../../lib/memories.js';
import { json, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  if (!usingBlob()) return json({ error: 'local' }, 501);
  try {
    const result = await handleUpload({
      request: req,
      body: await req.json(),
      onBeforeGenerateToken: async (pathname) => {
        const rules = uploadRules(s);
        if (!rules.ok) throw new Error(rules.error);
        if (!pathname.startsWith(prefixFor(s)) || pathname.includes('..')) throw new Error('Wrong folder.');
        return { allowedContentTypes: rules.allowedContentTypes, maximumSizeInBytes: rules.maximumSizeInBytes, addRandomSuffix: true, validUntil: Date.now() + 15 * 60e3 };
      },
      onUploadCompleted: async () => {}, // recorded by the memories route once the browser confirms
    });
    return json(result);
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
