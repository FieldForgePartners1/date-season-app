import { createSeason } from '../../../lib/seasons.js';
import { json, body } from '../../../lib/http.js';

export async function POST(req) {
  try {
    const season = await createSeason(await body(req));
    return json({ plannerToken: season.plannerToken });
  } catch (e) {
    return json({ error: e.problems ?? [e.message] }, e.problems ? 400 : 500);
  }
}
