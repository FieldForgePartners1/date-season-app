// Planner edits. Simple edits are instant; "move" re-plans a date (new places and a new clue), about a minute.
import { byPlannerToken, plannerView } from '../../../../../lib/seasons.js';
import { editSeason } from '../../../../../lib/edits.js';
import { completion } from '../../../../../lib/ai.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export const maxDuration = 300;

export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s) return notFound();
  const edit = await body(req, 8000);
  // Mode B: the planner is surprised too, so only edits that don't reveal places or answers.
  if (s.profile.mode === 'B' && !['time', 'move', 'remove', 'restore', 'override', 'unoverride'].includes(edit.kind)) return json({ ok: false, errors: ['In a both-surprised plan you can change times and days, not places or clues.'] }, 400);
  const r = await editSeason(s, edit, { complete: completion() });
  return json({ ...r, view: plannerView(s) }, r.ok ? 200 : 400);
}
