import { byPlannerToken, previewGuess } from '../../../../../lib/seasons.js';
import { json, body, notFound } from '../../../../../lib/http.js';

// Preview only: check a guess (or reveal anyway) without saving anything. `revealed` carries the
// dates already opened in this preview, so earlier reveals stay open.
export async function POST(req, { params }) {
  const s = await byPlannerToken((await params).token);
  if (!s || !['ready', 'live'].includes(s.status)) return notFound();
  const { date, guess, reveal, revealed, steps, step } = await body(req, 4000);
  return json(previewGuess(s, String(date ?? ''), String(guess ?? '').slice(0, 60), { reveal: !!reveal, revealed: Array.isArray(revealed) ? revealed.map(String).slice(0, 40) : [], steps, step }));
}
