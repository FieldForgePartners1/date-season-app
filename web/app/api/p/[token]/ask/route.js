// Ask Mallow. { text } -> a proposed plan (nothing changes). { apply: actions } -> applies the confirmed plan.
import { byPlannerToken, plannerView } from '../../../../../lib/seasons.js';
import { askMallow, applyActions } from '../../../../../lib/ask.js';
import { completion } from '../../../../../lib/ai.js';
import { aiRefused } from '../../../../../lib/plan-budget.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export const maxDuration = 300;

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  if (!['ready', 'live'].includes(s.status)) return json({ ok: false, error: 'I can help once your dates are planned.' }, 400);
  const input = await body(req, 20000);
  if (Array.isArray(input.apply)) {
    const results = await applyActions(s, input.apply, completion());
    return json({ ok: true, results, view: plannerView(s) });
  }
  const refused = aiRefused(s.id);
  if (refused) return json({ ok: false, error: refused }, 429);
  const r = await askMallow(plannerView(s), input.text, completion());
  return json(r, r.ok ? 200 : 400);
}
