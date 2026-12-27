// One stop at a time. Solving the clue opens the first stop only. At each stop Mallow gives one thing to do:
// it opens when they tap "We're here", or by itself around the planned arrival. The next stop opens only when
// they ask for it, never by the clock, because dates run late and a mistimed reveal can't be taken back.
//
// season.progress.steps[date] = { open: index of the latest stop shown, at: { i: when it opened },
//   here: { i: when they said they'd arrived }, skipped: [i], all: they asked for the whole plan, done: last one skipped }
// Made when the clue is solved. A date solved before this existed has no record and keeps showing the whole plan.
import { localAt } from './schedule.js';
import { t12 } from './scheduleText.js';

const MIN = 6e4;
export const PROMPT_LEAD_MIN = 7; // reminders go out every 15 minutes, so aim just before the arrival
export const HERE_FROM_MIN = 60; // "We're here" works from an hour before the start, so nobody taps through at breakfast
const SETTLE_MIN = 20; // never suggest moving on sooner than this after they arrive
const NUDGE_GRACE_MS = 40 * MIN;

const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const newSteps = (now = new Date()) => ({ open: 0, at: { 0: now.toISOString() }, here: {}, skipped: [] });

// Where they are. `solved` and `over` come from the caller; `free` (a preview) drops the clock.
export function stepState(rec, stops, { date, tz, solved = false, over = false, now = new Date(), free = false }) {
  const whole = !stops.length || over || !!rec?.all || !!rec?.done || (solved && !rec);
  const r = rec ?? { open: 0, at: {}, here: {}, skipped: [] };
  const i = Math.max(0, Math.min(r.open ?? 0, stops.length - 1));
  const at = (t) => localAt(date, t, tz).getTime();
  const promptAt = (n) => {
    const planned = at(stops[n].arrive) - PROMPT_LEAD_MIN * MIN;
    // Running late: allow the planned travel time from the moment this stop opened.
    return n === 0 || !r.at?.[n] ? planned : Math.max(planned, Date.parse(r.at[n]) + Math.max(0, mins(stops[n].arrive) - mins(stops[n - 1].leave)) * MIN);
  };
  if (whole) return { whole: true, i, last: true, here: true, promptAt, at };
  const here = !!r.here?.[i] || (!free && now.getTime() >= promptAt(i));
  const leaveAt = Math.max(at(stops[i].leave), r.here?.[i] ? Date.parse(r.here[i]) + SETTLE_MIN * MIN : 0);
  return { whole: false, i, last: i === stops.length - 1, here, promptAt, at, leaveAt, hereFrom: free || i > 0 ? null : at(stops[0].arrive) - HERE_FROM_MIN * MIN };
}

// One tap. `stop` is the stop the page was showing, so a double tap, or two phones at once, moves on only once.
export function stepAction(rec, stops, { act, stop }, ctx) {
  const s = stepState(rec, stops, ctx);
  const now = ctx.now ?? new Date();
  if (!['here', 'next', 'skip', 'all'].includes(act) || !Number.isInteger(stop)) return { ok: false, reason: 'unknown' };
  if (s.whole || stop < s.i) return { ok: true, rec };
  if (stop > s.i) return { ok: false, reason: 'not-yet' };
  const r = structuredClone(rec ?? newSteps(now));
  if (act === 'all') return { ok: true, rec: { ...r, all: true } };
  if (act === 'here') {
    if (s.hereFrom && now.getTime() < s.hereFrom) return { ok: false, reason: 'too-early' };
    r.here[s.i] ??= now.toISOString();
    return { ok: true, rec: r };
  }
  if (act === 'next' && (!s.here || s.last)) return { ok: false, reason: 'not-yet' };
  if (act === 'skip') r.skipped = [...new Set([...(r.skipped ?? []), s.i])];
  if (s.last) return { ok: true, rec: { ...r, done: true } };
  r.open = s.i + 1; r.at[r.open] = now.toISOString();
  return { ok: true, rec: r };
}

// ---------- keeping later stops secret ----------
const words = (t) => String(t ?? '').toLowerCase().replace(/_/g, ' ').match(/[a-z]{4,}/g) ?? [];
const COMMON = new Set(['photo', 'video', 'take', 'film', 'your', 'each', 'other', 'with', 'that', 'this', 'then', 'from', 'into', 'stop', 'place', 'shop', 'store', 'restaurant', 'together', 'both', 'pick', 'make', 'second', 'seconds', 'best', 'find', 'first', 'last', 'more', 'most', 'them', 'they', 'have', 'without', 'before', 'after', 'something', 'thing', 'woodlands', 'texas']);
const core = (name) => String(name ?? '').toLowerCase().split(/[-–|(]/)[0].trim();
const names = (text, stop) => { const c = core(stop.name); return c.length >= 5 && c !== 'your place' && String(text ?? '').toLowerCase().includes(c); };

export const ANY_STOP = 'Find one thing here that everyone else would walk past.';
// The stop's one thing to do, without any sentence that names a stop they haven't reached.
export function promptFor(stops, i) {
  const text = String(stops[i].whatToDo ?? '').trim() || ANY_STOP;
  const later = stops.slice(i + 1).filter((s) => core(s.name) !== core(stops[i].name));
  if (!later.some((s) => names(text, s))) return text;
  return (text.match(/[^.!?]+[.!?]*\s*/g) ?? []).filter((x) => !later.some((s) => names(x, s))).join('').trim() || ANY_STOP;
}

// Which stop each challenge belongs to. New plans say (challenge.stop, from 1). Older ones are matched by their
// words to the place, its kind and its note; with nothing to go on, by their order in the list.
export function challengeStops(challenges, stops, kinds = []) {
  const said = stops.map((s, i) => new Set(words(`${core(s.name)} ${kinds[i] ?? ''} ${s.slot ?? ''} ${s.whatToDo ?? ''}`).filter((w) => !COMMON.has(w))));
  return (challenges ?? []).map((c, n) => {
    const named = stops.findLastIndex((s) => names(c.text, s));
    if (named >= 0) return named;
    if (Number.isInteger(c.stop) && c.stop >= 1 && c.stop <= stops.length) return c.stop - 1;
    const w = [...new Set(words(c.text))];
    const score = said.map((set) => w.filter((x) => set.has(x)).length);
    const best = Math.max(0, ...score);
    // A tie goes to the later stop: shown late is a missed challenge, shown early is a spoiler.
    return best ? score.lastIndexOf(best) : Math.min(stops.length - 1, Math.floor((n * stops.length) / challenges.length));
  });
}
export const namesLater = (text, stops, reached) => stops.slice(reached + 1).some((s) => names(text, s));

// ---------- what the page gets ----------
const place = (s) => ({ slot: s.slot, name: s.name, address: s.address, arrive: s.arrive, leave: s.leave, optionalSpend: !!s.optionalSpend, mapsUrl: s.mapsUrl ?? null });
// Not a lock, only a wrapper: it lets the next tap work with no signal, and it holds one step, never the rest.
const seal = (o) => Buffer.from(JSON.stringify(o)).toString('base64');

// cands: the chosen place for each stop, for its kind and the drive from the one before.
export function stepsView(rec, stops, cands, ctx) {
  const s = stepState(rec, stops, ctx);
  if (s.whole) return { reached: stops.length - 1, stops: stops.map((x, i) => ({ ...place(x), whatToDo: x.whatToDo, ...(rec?.skipped?.includes(i) ? { skipped: true } : {}) })), step: null };
  const shown = stops.slice(0, s.i + 1).map((x, i) => ({ ...place(x), whatToDo: i < s.i || s.here ? promptFor(stops, i) : null, ...(rec?.skipped?.includes(i) ? { skipped: true } : {}) }));
  const legs = stops.slice(1).map((x, i) => cands[i + 1]?.minutesFromPrev?.[cands[i]?.key]).filter((m) => m != null);
  const c = cands[s.i];
  const iso = (t) => new Date(t).toISOString();
  return {
    reached: s.here ? s.i : s.i - 1, // challenges and games open with the prompt, not with the address
    stops: shown,
    step: {
      i: s.i, total: stops.length, here: s.here, last: s.last,
      promptAt: iso(s.promptAt(s.i)), hereFrom: s.hereFrom ? iso(s.hereFrom) : null, leaveAt: iso(s.leaveAt),
      endsAt: stops.at(-1).leave, longestHop: legs.length ? Math.max(...legs) : null, home: !!c?.home,
      nearby: c?.home || !c?.category ? null : { kind: c.category.toLowerCase(), url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.category} near ${stops[s.i].address ?? stops[s.i].name}`)}` },
      ahead: !s.here ? seal({ act: 'here', whatToDo: promptFor(stops, s.i) }) : s.last ? null : seal({ act: 'next', stop: place(stops[s.i + 1]) }),
    },
  };
}

// ---------- reminders ----------
// 'do': the one thing, around the time they get there. 'go': time to think about moving on, naming nothing.
export function stopNudges(rec, stops, ctx) {
  const s = stepState(rec, stops, ctx);
  if (ctx.over || rec?.done) return [];
  const make = (i, kind, at, title, body) => ({ kind: `${kind}${i}`, at: new Date(at), until: new Date(at + NUDGE_GRACE_MS), title, body });
  const does = (i) => make(i, 'do', s.promptAt(i), 'Your one thing to do here', s.whole ? stops[i].whatToDo : promptFor(stops, i));
  if (s.whole) return stops.map((_, i) => does(i)); // they can already see it all
  const out = [];
  if (!rec?.here?.[s.i]) out.push(does(s.i));
  if (!s.last) out.push(make(s.i, 'go', s.leaveAt, 'Ready for the next stop?', `No rush. When you are, open Mallow and tap “What’s next?” The plan was to leave around ${t12(stops[s.i].leave)}.`));
  return out;
}
