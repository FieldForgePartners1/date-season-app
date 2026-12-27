import { createSeason } from '../../../lib/seasons.js';
import { json, body } from '../../../lib/http.js';
import { autoClaim } from '../../../lib/auth.js';
import { learnFrom } from '../../../lib/learn.js';

export async function POST(req) {
  try {
    const input = await body(req);
    // Nothing learned is better than no plan, so a failed lookup starts fresh.
    const learned = await learnFrom(input).catch(() => null);
    const season = await createSeason(input, { learned });
    await autoClaim(season, 'planner');
    return json({ plannerToken: season.plannerToken });
  } catch (e) {
    return json({ error: e.problems ?? [e.message] }, e.problems ? 400 : 500);
  }
}
