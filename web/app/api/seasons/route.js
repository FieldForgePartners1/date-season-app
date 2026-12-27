import { createSeason } from '../../../lib/seasons.js';
import { json, body } from '../../../lib/http.js';
import { autoClaim } from '../../../lib/auth.js';
import { learnFrom } from '../../../lib/learn.js';
import { FAMILY_OPEN, FAMILY_SOON } from '../../../lib/family-open.js';

export async function POST(req) {
  try {
    const input = await body(req);
    if (input.family && !FAMILY_OPEN) return json({ error: [FAMILY_SOON] }, 400);
    // Nothing learned is better than no plan, so a failed lookup starts fresh.
    const learned = await learnFrom(input).catch(() => null);
    const season = await createSeason(input, { learned });
    await autoClaim(season, 'planner');
    return json({ plannerToken: season.plannerToken });
  } catch (e) {
    return json({ error: e.problems ?? [e.message] }, e.problems ? 400 : 500);
  }
}
