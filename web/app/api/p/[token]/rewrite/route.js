// From the preview: rewrite one clue, or every clue that can still change, with optional direction
// ("easier", "funnier", "mention our dog Max"). Returns the preview of the partner's view.
import { byPlannerToken, coupleView, liveDates } from '../../../../../lib/seasons.js';
import { editSeason, lockedReason } from '../../../../../lib/edits.js';
import { completion } from '../../../../../lib/ai.js';
import { aiRefused } from '../../../../../lib/plan-budget.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export const maxDuration = 300;

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  if (s.profile.mode === 'B') return json({ ok: false, errors: ['In a both-surprised plan the clues stay a secret from you too.'] }, 400);
  const complete = completion();
  if (!complete) return json({ ok: false, errors: ['The clue writer is not connected on this server.'] }, 503);
  const refused = aiRefused(s.id);
  if (refused) return json({ ok: false, errors: [refused] }, 429);
  const { date, all, guidance = '', keepAnswer = false } = await body(req, 4000);
  const dates = all ? liveDates(s).map((d) => d.date).filter((x) => !(s.removed ?? []).includes(x)).filter((x) => !lockedReason(s, x)) : [String(date ?? '')];
  if (!dates.length) return json({ ok: false, errors: ['Every clue is already out, so none can change now.'] }, 400);
  const done = []; const failed = [];
  for (const d of dates) {
    const r = await editSeason(s, { kind: 'rewrite', date: d, guidance, keepAnswer }, { complete });
    (r.ok ? done : failed).push({ date: d, errors: r.errors });
  }
  const view = coupleView(s, { preview: true });
  if (!done.length) return json({ ok: false, errors: failed[0]?.errors ?? ['Nothing changed.'], view }, 400);
  return json({ ok: true, rewritten: done.map((x) => x.date), failed: failed.map((x) => x.date), view });
}
