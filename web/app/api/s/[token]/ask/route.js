// Mallow answers the couple's questions using only what their page already shows them, so it can't spoil
// anything: answers, places and booking details for locked dates are never in what it is given.
import { byCoupleToken, coupleView } from '../../../../../lib/seasons.js';
import { completion } from '../../../../../lib/ai.js';
import { json, body, notFound } from '../../../../../lib/http.js';

export async function POST(req, { params }) {
  const s = await byCoupleToken((await params).token);
  if (!s) return notFound();
  const { text } = await body(req, 4000);
  const q = String(text ?? '').trim().slice(0, 600);
  if (!q) return json({ ok: false, error: 'Ask me something!' }, 400);
  const complete = completion();
  if (!complete) return json({ ok: false, error: 'My thinking cap is off on this server.' }, 503);
  const v = coupleView(s);
  const safe = { title: v.title, today: new Date().toISOString(), timezone: v.timezone, points: v.points, sequence: v.sequence,
    dates: v.dates.map(({ date, start, end, stage, open, solved, unlocked, teaser, clue, hint, cipher, times, stops, step, challenges }) => ({ date, start, end, stage, open, solved, unlocked, teaser, clue, hint, cipher: cipher ? { name: cipher.name, key: cipher.key } : undefined, times, stops, stopsStillSecret: step ? step.total - 1 - step.i : 0, challenges: challenges?.map(({ text, points, done }) => ({ text, points, done })) })) };
  try {
    const raw = await complete(`You are Mallow, the mascot who hides this couple's dates behind clues. Answer their question in one to three short, playful sentences, in plain words.
Use ONLY the season data given. Never guess or reveal a puzzle answer, a place, or anything not in the data; if they ask for a spoiler, tease them and point them at the hint or the next clue time. If something isn't in the data, say you can't tell them yet. Times are in the season's timezone.
On the date, stops open one at a time: if stopsStillSecret is over 0 and they ask what comes next, tell them to tap “What’s next?” when they’re ready to leave. A stop with whatToDo null shows its one thing to do once they tap “We’re here”.
If they are giving feedback about the app itself, thank them and suggest the "Tell the developer" tab.
Reply with ONLY JSON: {"reply": string, "teamNote": {"kind": "bug"|"idea"|"confusing"|"praise"|"other", "text": string} | null}.`,
      [{ role: 'user', content: `Season: ${JSON.stringify(safe)}\n\nThey ask: ${q}` }]);
    const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const tn = j.teamNote?.text ? { kind: ['bug', 'idea', 'confusing', 'praise', 'other'].includes(j.teamNote.kind) ? j.teamNote.kind : 'other', text: String(j.teamNote.text).slice(0, 600) } : null;
    return json({ ok: true, reply: String(j.reply ?? '').slice(0, 500), teamNote: tn });
  } catch { return json({ ok: false, error: 'I got tangled in my scarf. Ask again?' }, 502); }
}
