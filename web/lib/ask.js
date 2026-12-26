// Ask Mallow: the planner says what they want in plain words; the AI turns it into a short list of the same
// edits the planner page offers. Nothing changes until the planner confirms, and every edit then goes through
// editSeason (re-checked by the validator) or updateSettings, exactly as if it had been made by hand.
import { editSeason } from './edits.js';
import { RULES } from './scheduleText.js';
import { updateSettings, AGE_RANGES } from './seasons.js';

const KINDS = ['time', 'move', 'swap', 'text', 'rewrite', 'remove', 'restore', 'settings'];
const B_KINDS = ['time', 'move', 'remove', 'restore', 'settings'];
const MAX_ACTIONS = 6;

const SYSTEM = `You are Mallow, the mascot and name of a date-planning app. You help the planner change their month of dates.
Reply with ONLY a JSON object: {"reply": string, "actions": [action], "teamNote": {"kind": "bug"|"idea"|"confusing"|"praise"|"other", "text": string} | null}.
"reply" is one or two short, warm sentences in plain words: what you will change (or the answer to their question). Never invent places.
Each action is one of:
{"kind":"time","date":"YYYY-MM-DD","start":"HH:MM"}  - shift the whole date to a new start time, same length
{"kind":"move","date":"YYYY-MM-DD","newDate":"YYYY-MM-DD"}  - move to another day and re-plan it (new places, new clue). Use newDate = date to re-plan the same day.
{"kind":"swap","date":"YYYY-MM-DD","stop":number,"venueId":string}  - swap a stop (0-based) for one of ITS listed alternatives that "fits": true
{"kind":"text","date":"YYYY-MM-DD","field":"teaser"|"clue"|"hint"|"keyword"|"whatToDo"|"bookingTasks","value":string|[string],"stop":number}  - reword (stop only for whatToDo)
{"kind":"rewrite","date":"YYYY-MM-DD"}  - write a fresh puzzle for that date
{"kind":"remove","date":"YYYY-MM-DD"} / {"kind":"restore","date":"YYYY-MM-DD"}
{"kind":"settings","clueStyle":"single"|"sequence"} / {"kind":"settings","vibe":"friends"|"playful"|"romantic"} / {"kind":"settings","ages":{"planner":range|null,"partner":range|null}}
If the planner is talking about the app itself (something broke, an idea, something confusing, praise) rather than their dates, return no actions, put a one-line summary in their words in teamNote, and in reply thank them and offer to pass it to the Mallow team. Otherwise teamNote is null.
Clue timing (local time): with clueStyle "single": ${RULES.single} With "sequence": ${RULES.sequence} The place itself opens 90 minutes before the start, or as soon as the clue is solved (from 7am on the day). With three clues nobody can answer until the easy clue is out. Answer timing questions from this.
Rules: only touch dates that are not locked. Use only venueIds from the alternatives that fit. At most ${MAX_ACTIONS} actions. If the request is unclear, impossible, or only a question, return no actions and say so in reply. "Easier clue" means a rewrite or a new hint; "earlier"/"later" means a time action. Keep answers as one uppercase word.`;

// What Mallow is told about the season: enough to act, nothing it doesn't need.
export function seasonBrief(view) {
  return {
    today: new Date().toISOString().slice(0, 10),
    settings: { clueStyle: view.profile.clueStyle ?? 'single', vibe: view.profile.vibe ?? 'romantic', ages: view.profile.ages ?? null, ...(view.profile.family ? { family: view.profile.family } : {}), ageRanges: AGE_RANGES, mode: view.profile.mode },
    names: view.names,
    dates: view.dates.map((d) => ({
      date: d.date, start: d.start, end: d.end, type: d.template, locked: !!d.locked, ok: d.ok,
      ...(d.teaser !== undefined ? {
        teaser: d.teaser, clue: d.clue, hint: d.hint, keyword: d.keyword, bookingTasks: d.bookingTasks,
        stops: d.stops.map((s, i) => ({ stop: i, name: s.name, arrive: s.arrive, leave: s.leave, alternatives: s.alternatives.filter((a) => a.fits).map((a) => ({ venueId: a.key, name: a.name, category: a.category, rating: a.rating })) })),
      } : {}),
    })),
    removed: view.removed,
  };
}

export async function askMallow(view, text, complete) {
  const q = String(text ?? '').trim().slice(0, 1000);
  if (!q) return { ok: false, error: 'Ask me something!' };
  if (!complete) return { ok: false, error: 'My thinking cap is off on this server.' };
  let j;
  try {
    const raw = await complete(SYSTEM, [{ role: 'user', content: `Season:\n${JSON.stringify(seasonBrief(view))}\n\nPlanner says: ${q}` }]);
    j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  } catch { return { ok: false, error: 'I got my scarf in a tangle. Try asking another way?' }; }
  const allowed = view.surprised ? B_KINDS : KINDS;
  const dates = new Set([...view.dates.map((d) => d.date), ...(view.removed ?? []).map((d) => d.date)]);
  const actions = (Array.isArray(j.actions) ? j.actions : [])
    .filter((a) => a && allowed.includes(a.kind) && (a.kind === 'settings' || dates.has(a.date)))
    .slice(0, MAX_ACTIONS);
  const tn = j.teamNote && typeof j.teamNote.text === 'string' && j.teamNote.text.trim() ? { kind: ['bug', 'idea', 'confusing', 'praise', 'other'].includes(j.teamNote.kind) ? j.teamNote.kind : 'other', text: j.teamNote.text.trim().slice(0, 600) } : null;
  return { ok: true, teamNote: tn, reply: String(j.reply ?? '').slice(0, 400) || (actions.length ? 'Here’s what I’d change.' : 'Hmm, I’m not sure what to change.'), actions: actions.map((a) => ({ ...a, label: describe(a, view) })) };
}

const day = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const t12 = (h) => { const [a, b] = h.split(':').map(Number); return `${((a + 11) % 12) + 1}${b ? `:${String(b).padStart(2, '0')}` : ''}${a < 12 ? 'am' : 'pm'}`; };
export function describe(a, view) {
  const d = view.dates.find((x) => x.date === a.date);
  switch (a.kind) {
    case 'time': return `${day(a.date)}: start at ${t12(a.start ?? '00:00')}`;
    case 'move': return a.newDate === a.date ? `${day(a.date)}: re-plan with new places and a new clue` : `Move ${day(a.date)} to ${day(a.newDate)} and re-plan it`;
    case 'swap': { const s = d?.stops?.[a.stop]; const alt = s?.alternatives?.find((x) => x.key === a.venueId); return `${day(a.date)}: swap ${s?.name ?? 'a stop'} for ${alt?.name ?? 'another place'}`; }
    case 'text': return `${day(a.date)}: new ${a.field === 'whatToDo' ? 'stop note' : a.field === 'bookingTasks' ? 'booking list' : a.field === 'keyword' ? 'answer' : a.field}${a.field === 'keyword' ? ` (${String(a.value).toUpperCase()})` : ''}`;
    case 'rewrite': return `${day(a.date)}: write a fresh puzzle`;
    case 'remove': return `Remove ${day(a.date)}`;
    case 'restore': return `Put back ${day(a.date)}`;
    case 'settings': return a.clueStyle ? `Clues: ${a.clueStyle === 'sequence' ? 'code → cryptic → easy' : 'one clue on the morning'}` : a.vibe ? `Vibe: ${a.vibe}` : 'Update your ages';
    default: return a.kind;
  }
}

// Apply confirmed actions one by one. Each result says what happened, in plain words.
export async function applyActions(season, actions, complete) {
  const allowed = season.profile.mode === 'B' ? B_KINDS : KINDS;
  const results = [];
  for (const a of (actions ?? []).slice(0, MAX_ACTIONS)) {
    if (!allowed.includes(a?.kind)) { results.push({ label: a?.label ?? '?', ok: false, error: 'Not something I can change.' }); continue; }
    let r;
    if (a.kind === 'settings') {
      const { kind, label, ...rest } = a;
      r = await updateSettings(season, rest);
      results.push({ label, ok: r.ok, error: r.error });
    } else {
      const { label, ...edit } = a;
      r = await editSeason(season, edit, { complete });
      results.push({ label, ok: r.ok, error: r.ok ? null : r.errors.join(' ') });
    }
  }
  return results;
}
