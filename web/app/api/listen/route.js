// "Speak your answer" in signup: turn what someone said about the two of them into interests, words that
// matter to them, things to avoid, and a short note for the clue writer. Nothing is saved here; the person
// confirms what we heard before it goes into their form.
import { completion } from '../../../lib/ai.js';
import { json, body } from '../../../lib/http.js';

const INTERESTS = ['food', 'outdoors', 'walking', 'live music', 'arts', 'theater', 'comedy', 'movies', 'games', 'active', 'puzzles', 'learning', 'shopping', 'romance'];
const hits = new Map(); // light per-instance limit: 20 an hour per address

export async function POST(req) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const now = Date.now(); const h = (hits.get(ip) ?? []).filter((t) => now - t < 36e5);
  if (h.length >= 20) return json({ ok: false, error: 'That’s plenty for now. Type the rest?' }, 429);
  hits.set(ip, [...h, now]);
  const { text } = await body(req, 8000);
  const said = String(text ?? '').trim().slice(0, 3000);
  if (said.length < 8) return json({ ok: false, error: 'Say a little more about what you two like.' }, 400);
  const complete = completion();
  if (!complete) return json({ ok: false, error: 'Listening is off on this server. Type instead?' }, 503);
  try {
    const raw = await complete('You turn what someone said about themselves and the person they are going on dates with into form answers. Reply with ONLY JSON.', [{ role: 'user', content:
`They said: """${said}"""

Return {"interests": [...], "keywords": [...], "limits": [...], "about": string, "followUps": [...]}.
interests: only from this list, the ones clearly implied: ${JSON.stringify(INTERESTS)}.
keywords: up to 5 short words or phrases that are personal to them (pet names, inside jokes, places, foods, songs they mention), as they said them.
limits: things to avoid (dislikes, allergies, fears, accessibility needs), short.
about: one or two plain sentences for a date planner, in third person, with any useful detail not captured above. No names unless they gave them.
followUps: up to 2 short, friendly questions (under 90 characters each) that would make the dates better, about the most promising or vague things they said. Ask for specifics a planner can use: a genre, a favourite place, how strict a limit is. Examples: "You love live music: which kind, jazz, indie, country?", "No heights: are rooftop bars OK?". Don't ask about something they already answered (they may have answered earlier questions below). [] if nothing useful to ask.` }]);
    const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const words = (a, n, len = 30) => (Array.isArray(a) ? a : []).map((x) => String(x).trim().slice(0, len)).filter(Boolean).slice(0, n);
    return json({ ok: true, interests: words(j.interests, 8).filter((i) => INTERESTS.includes(i)), keywords: words(j.keywords, 5), limits: words(j.limits, 6, 60), about: String(j.about ?? '').slice(0, 500), followUps: words(j.followUps, 2, 120) });
  } catch { return json({ ok: false, error: 'I didn’t quite get that. Try again, or type.' }, 502); }
}
