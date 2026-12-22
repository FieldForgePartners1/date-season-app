import { createSeason } from '../../../lib/seasons.js';
import { json, body } from '../../../lib/http.js';
import { autoClaim } from '../../../lib/auth.js';

export async function POST(req) {
  try {
    const season = await createSeason(await body(req));
    await autoClaim(season, 'planner');
    return json({ plannerToken: season.plannerToken });
  } catch (e) {
    return json({ error: e.problems ?? [e.message] }, e.problems ? 400 : 500);
  }
}
